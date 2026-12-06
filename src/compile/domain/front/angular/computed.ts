// What a part a component's code keeps (`stand.queried`) computes from that component, which it
// injects: each member its class computes in one expression (`x = computed(() => …)`) that reads
// only the inputs of that component, the part's own inputs and the index the component's code sets
// on it, as an IR expression the copy works out on each kept part. Read from the source only.

import { type IrExpr, KEPT_ITEM } from '../../ir.ts';
import { newReading, parsed, type Tools, toExpr, type Use } from './names.ts';
import type { Declared } from './read-package.ts';
import { readSheets } from './sheets.ts';

/** A member computed in one expression, as the source's build writes it, debug name or not. */
const COMPUTED = /^ {2}([\w$]+) = computed\(\(\) => ([^{\n].*?)(?:, \.\.\.\(ngDevMode\b.*|\);)$/gm;
/** A field that holds what the class injects, not as optional. */
const INJECTED = /^ {2}([\w$]+) = inject\(([\w$.]+)\);$/gm;

/** The kept part, as a computed member reads its own members of it. */
const ITEM: IrExpr = { kind: 'read', from: 'local', name: KEPT_ITEM };

/** How a part reads the component that keeps it. */
type Keeper = {
  /** The part's field that holds the component. */
  field: string;
  /** The component's inputs by member; true for a signal one, read by a call with no argument. */
  inputs: ReadonlyMap<string, boolean>;
  /** The part's member the component's code sets to its place among the parts. */
  index: string | null;
};

/** The component's member `expr` reads through the part's field; null when it reads none. */
const keeperMember = (expr: IrExpr, keeper: Keeper): string | null =>
  expr.kind === 'member' &&
  expr.object.kind === 'read' &&
  expr.object.from === 'local' &&
  expr.object.name === keeper.field
    ? expr.name
    : null;

/**
 * `expr` as the copy reads it on a kept part: the component's input as its prop, the part's own
 * input and its index as members of the kept part. Null when it reads anything else.
 */
function onItem(expr: IrExpr, keeper: Keeper): IrExpr | null {
  const again = (inner: IrExpr): IrExpr | null => onItem(inner, keeper);
  if (expr.kind === 'literal') return expr;
  if (expr.kind === 'read')
    return expr.from === 'prop' ? { kind: 'member', object: ITEM, name: expr.name } : null;
  if (expr.kind === 'member') {
    const name = keeperMember(expr, keeper);
    return name !== null && keeper.inputs.get(name) === false
      ? { kind: 'read', from: 'prop', name }
      : null;
  }
  if (expr.kind === 'call') {
    const { callee, args } = expr;
    if (args.length > 0) return null;
    const name = keeperMember(callee, keeper);
    if (name !== null)
      return keeper.inputs.get(name) === true ? { kind: 'read', from: 'prop', name } : null;
    const indexed =
      callee.kind === 'read' && callee.from === 'open' && callee.name === keeper.index;
    return indexed
      ? { kind: 'call', callee: { kind: 'member', object: ITEM, name: callee.name }, args }
      : null;
  }
  if (expr.kind === 'unary') {
    const arg = again(expr.arg);
    return arg === null ? null : { ...expr, arg };
  }
  if (expr.kind === 'binary') {
    const left = again(expr.left);
    const right = again(expr.right);
    return left === null || right === null ? null : { ...expr, left, right };
  }
  if (expr.kind === 'conditional') {
    const test = again(expr.test);
    const yes = again(expr.yes);
    const no = again(expr.no);
    return test === null || yes === null || no === null ? null : { ...expr, test, yes, no };
  }
  return null;
}

/**
 * Each member `part`'s class (its own, then its bases') computes in one expression that the copy
 * can work out on a kept part (`onItem`), by name: the first definition of a name counts. `parent`
 * keeps the parts; the part reaches it through a field that injects it, its class or a token it
 * gives. {} when the part injects none of them.
 */
export function computedOf(
  part: Declared,
  parent: Declared,
  index: string | null,
  tools: Tools,
): Record<string, IrExpr> {
  const body = part.bodies.join('\n');
  const tokens = new Set([parent.className, parent.base ?? '', ...parent.provides]);
  const field = [...body.matchAll(INJECTED)].find(([, , token = '']) =>
    tokens.has(token.split('.').at(-1) ?? token),
  )?.[1];
  if (field === undefined) return {};
  const keeper: Keeper = {
    field,
    inputs: new Map(parent.inputs.map((input) => [input.name, input.signal] as const)),
    index,
  };
  // The part's own inputs only: any other member of it is open, and the kept part lacks it.
  const reading = newReading(
    tools,
    {
      props: new Map(part.inputs.map((input) => [input.name, input.signal] as const)),
      events: new Set(),
      constants: new Map(),
      states: new Map(),
      templates: new Map(),
      returns: new Map(),
      holds: new Map(),
    },
    readSheets([]),
  );
  // The field is a value of its own: what is read through it stays a member of it.
  const use: Use = { where: 'computed', readBy: 'property', locals: new Map([[field, null]]) };
  const found: Record<string, IrExpr> = {};
  const seen = new Set<string>();
  for (const [, name = '', text = ''] of body.matchAll(COMPUTED)) {
    if (seen.has(name)) continue;
    seen.add(name);
    const ast = parsed(text, tools.parser);
    const expr = ast === null ? null : onItem(toExpr(ast, text, reading, use), keeper);
    if (expr !== null) found[name] = expr;
  }
  return found;
}
