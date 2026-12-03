// An IR expression as the script of a copy's view (`view.ts`): what it reads, by the names the
// view gives the component's props, events and open members.

import type { IrBinding, IrComponent, IrExpr, IrListener, IrNode } from '../ir.ts';
import type { Measured } from './measured.ts';
import type { Catalog } from './names.ts';
import { IDENTIFIER } from './names.ts';

/** An element the view draws: the host, or a node of the template. */
export type Bound = {
  tag: string;
  attributes: Record<string, string>;
  bound: IrBinding[];
  listeners: IrListener[];
};

export type Emit = {
  component: IrComponent;
  props: Map<string, string>;
  events: Map<string, string>;
  open: Map<string, { called: boolean }>;
  catalog: Catalog;
  /** Names of the components the view draws. */
  draws: Set<string>;
  /** What the package's own render held on an element beyond the source: the root, or a node. */
  fact: (item: Bound) => Measured['nodes'][number] | undefined;
  /** What it held there beyond that once open: drawn only while the open state holds. */
  opened: (item: Bound) => Measured['nodes'][number] | undefined;
  /**
   * The part drawn in place of the host when the component is open (`stand.trigger`): it takes
   * what the host is given. Null for any other drawing.
   */
  host: IrNode | null;
};

export const quote = (value: string): string => JSON.stringify(value);
export const key = (name: string): string => (IDENTIFIER.test(name) ? name : quote(name));
export const aside = (text: string): string =>
  text.replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 80);

/** An expression as a test: a literal is cast so the checker does not call the branch dead. */
export const test = (emit: Emit, expr: IrExpr): string =>
  expr.kind === 'literal' ? `(${js(emit, expr)} as unknown)` : js(emit, expr);

function read(emit: Emit, expr: Extract<IrExpr, { kind: 'read' }>): string {
  if (expr.from === 'prop') return emit.props.get(expr.name) ?? 'undefined';
  if (expr.from === 'event') return emit.events.get(expr.name) ?? 'undefined';
  if (expr.from === 'local') return expr.name;
  if (expr.from === 'tag') {
    const tags = emit.component.host.tags;
    return tags.length === 1 ? quote(tags[0] ?? 'div') : 'tag';
  }
  return emit.open.has(expr.name)
    ? `self.${expr.name}`
    : `undefined /* open: ${aside(expr.name)} */`;
}

function call(emit: Emit, expr: Extract<IrExpr, { kind: 'call' }>): string {
  const args = expr.args.map((arg) => js(emit, arg));
  const callee = expr.callee;
  // `changed.emit(value)` calls the callback prop.
  if (
    callee.kind === 'member' &&
    callee.name === 'emit' &&
    callee.object.kind === 'read' &&
    callee.object.from === 'event'
  )
    return `${js(emit, callee.object)}?.(${args.join(', ')})`;
  if (callee.kind === 'read' && callee.from === 'open' && emit.open.has(callee.name))
    return `self.${callee.name}(${args.join(', ')})`;
  // A method keeps its receiver: `position.indexOf('below')` is called on `position`.
  if (callee.kind === 'member')
    return `send(${[js(emit, callee.object), quote(callee.name), ...args].join(', ')})`;
  return `call(${[js(emit, callee), ...args].join(', ')})`;
}

export function js(emit: Emit, expr: IrExpr): string {
  if (expr.kind === 'literal') return JSON.stringify(expr.value);
  if (expr.kind === 'read') return read(emit, expr);
  if (expr.kind === 'member') return `get(${js(emit, expr.object)}, ${quote(expr.name)})`;
  if (expr.kind === 'call') return call(emit, expr);
  if (expr.kind === 'unary') {
    if (expr.op === '!') return `!${test(emit, expr.arg)}`;
    // `-x` is `0 - x`; `+x` is `1 * x`, a number as `Number(x)` is.
    return expr.op === '-'
      ? `math('-', 0, ${js(emit, expr.arg)})`
      : `math('*', 1, ${js(emit, expr.arg)})`;
  }
  if (expr.kind === 'binary') {
    const left = js(emit, expr.left);
    const right = js(emit, expr.right);
    if (expr.op === '&&' || expr.op === '||' || expr.op === '??')
      return `((${left} as unknown) ${expr.op} ${right})`;
    if (expr.op === '===' || expr.op === '!==')
      return `((${left} as unknown) ${expr.op} (${right} as unknown))`;
    if (expr.op === '==') return `loose(${left}, ${right})`;
    if (expr.op === '!=') return `!loose(${left}, ${right})`;
    if (expr.op === '+') return `add(${left}, ${right})`;
    return `math(${quote(expr.op)}, ${left}, ${right})`;
  }
  if (expr.kind === 'conditional')
    return `(${test(emit, expr.test)} ? ${js(emit, expr.yes)} : ${js(emit, expr.no)})`;
  return `undefined /* not read: ${aside(expr.source)} */`;
}
