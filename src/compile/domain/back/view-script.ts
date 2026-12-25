// An IR expression as the script of a copy's view (`view.ts`): what it reads, by the names the
// view gives the component's props, events and open members.

import type { IrBinding, IrComponent, IrExpr, IrListener, IrMotion, IrNode } from '../ir.ts';
import { KEPT_ITEM, OPEN_PROP } from '../ir.ts';
import { fragmentNamed } from '../ir-walk.ts';
import { MADE, makesClass } from './carried/carried.ts';
import type { Measured } from './measured.ts';
import type { Catalog } from './names.ts';
import { IDENTIFIER, propNames, slotProp } from './names.ts';

/** An element the view draws: the host, or a node of the template. */
export type Bound = {
  tag: string;
  attributes: Record<string, string>;
  bound: IrBinding[];
  listeners: IrListener[];
  ref?: string;
  reads?: Record<string, string>;
  directives?: Record<string, Record<string, IrExpr>>;
  /** Only on the host: the directives each of its several tags brings (`host.onTag`). */
  onTag?: Record<string, string[]>;
  motion?: IrMotion;
};

export type Emit = {
  component: IrComponent;
  props: Map<string, string>;
  events: Map<string, string>;
  open: Map<string, { called: boolean }>;
  catalog: Catalog;
  /** Names of the components the view draws. */
  draws: Set<string>;
  /** Whether what is written stands in the content of a part of the view (`inPart`). */
  inPart: boolean;
  /**
   * What the package's own render held on an element beyond the source: the root, or a node; and
   * what only its elements at one index of a loop held.
   */
  fact: (item: Bound) => Measured['nodes'];
  /** What it held there beyond that once open: drawn only while the open state holds. */
  opened: (item: Bound) => Measured['nodes'];
  /**
   * What the package's own render held on an element of this component where a parent drew it,
   * with that parent's name: drawn only while that parent names itself (`PARENT`).
   */
  parents: (item: Bound) => { parent: string; fact: Measured['nodes'][number] }[];
  /** The components this one draws that it names itself to (`PARENT`). */
  hands: Set<string>;
  /**
   * The node the package's code moves once open, and the element node it then stands in as the
   * last child; null when it moves none.
   */
  moved: { node: IrNode; into: IrNode } | null;
  /**
   * The part drawn in place of the host when the component is open (`stand.trigger`): it takes
   * what the host is given. Null for any other drawing.
   */
  host: IrNode | null;
  /**
   * What the package's own render held the same in every example, by name: an input given a
   * component this one draws is there under `inputKey` when the run read it (`nestedReads`).
   */
  held: Measured['members'];
  /**
   * The names the loop under way gives its own elements, each with the script that reads it at that
   * turn of the loop: a read of such a name inside the loop is the element of the same turn. In the
   * classes a directive's host binds, each member read and not called, with what reads its value.
   */
  looped: ReadonlyMap<string, string>;
};

/** The prop a parent names itself to a part it draws by, so the part draws what it measured. */
export const PARENT = 'kvParent';

/** The view's name of the parts an element in the content of one is written in (`inPart`). */
export const AROUND = '$around';

/** The view's name of the open state (`OPEN_PROP`). */
export const opens = (emit: Emit): string => emit.props.get(OPEN_PROP) ?? OPEN_PROP;

export const quote = (value: string): string => JSON.stringify(value);
export const key = (name: string): string => (IDENTIFIER.test(name) ? name : quote(name));
export const aside = (text: string): string =>
  text.replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 80);

/** The view's local that holds the parts its component's code finds (`keptOf`). */
const KEPT = '$kept';

/**
 * The line that reads the member the component's code fills with the parts its content query finds
 * (`stand.queried`) from the children of the part's type it is given: each by the part's members,
 * the part's default where a child leaves one, its own template of its content as the children it
 * is given, its index as its place among them, and each other member every part held alike in the
 * package's own render. Then each member the part computes from the component, worked out on the
 * part (`KEPT_ITEM`) with the component's own props. Where the copy makes its class (`made`, the
 * local of its instance; null when it makes none), each item reads the part's instance its class
 * keeps under that member (`keptBy`). Null for any other component.
 */
export function keptOf(emit: Emit, made: string | null): string | null {
  const { queried } = emit.component.stand;
  const part = emit.catalog.component(queried?.part ?? '');
  if (queried === undefined || part === undefined) return null;
  emit.draws.add(part.name);
  const names = propNames(part);
  const given = part.props.map(({ name, initial }) => {
    const local = names.get(name) ?? name;
    return initial === null ? local : `${local} = ${initial}`;
  });
  const read = part.props.map(({ name }) => `${key(name)}: ${names.get(name) ?? name}`);
  const { content, index, computed = {}, held = {} } = queried;
  const takes = content === null ? given : [...given, 'children'];
  // A member the part gives of its own wins over what the package's parts held.
  const own = new Set([...names.keys(), content, index]);
  const more = [
    ...(content === null ? [] : [`${key(content)}: children`]),
    ...(index === null ? [] : [`${key(index)}: () => $index`]),
    ...Object.entries(held).flatMap(([name, text]) =>
      own.has(name) ? [] : [`${key(name)}: () => ${text}`],
    ),
  ];
  const at = index === null ? '' : ', $index';
  const each = `({ ${takes.join(', ')} }${at}) => ({ ${[...read, ...more].join(', ')} })`;
  const worked = Object.entries(computed).map(
    ([name, expr]) => `${key(name)}: () => ${js(emit, expr)}`,
  );
  const then =
    worked.length === 0
      ? ''
      : `.map((${KEPT_ITEM}) => ({ ...${KEPT_ITEM}, ${worked.join(', ')} }))`;
  const items = `partsIn(children, ${part.name}).map(${each})${then}`;
  const kept = made === null ? items : `keptBy(${made}, ${quote(queried.member)}, ${items})`;
  return `  const ${KEPT} = ${kept};`;
}

/**
 * What a member holds is the node the class builds, drawn as it is; when the class is carried, an
 * object it builds that names a part's class (`carried.parts`) draws that part's copy, and one that
 * holds a template (a part that stands on one too) draws that template (`templateOf`). A template
 * the component's user gives as a function is called with the `context` its outlet gives, and
 * what it returns is drawn; one given as a node is drawn as it is.
 */
export function heldOf(emit: Emit, expr: IrExpr, context: IrExpr | undefined): string {
  const made = makesClass(emit.component);
  const parts = made ? (emit.component.carried?.parts ?? []) : [];
  const copies = parts.flatMap((part, at) => {
    if (emit.catalog.component(part) === undefined) return [];
    emit.draws.add(part);
    return [`[$carried.parts[${at}], ${part}]`];
  });
  const read = js(emit, expr);
  const given = context === undefined ? read : `(call(${read}, ${js(emit, context)}) ?? ${read})`;
  const value = made ? `templateOf(${given})` : given;
  return copies.length === 0 ? `held(${value})` : `held(${value}, [${copies.join(', ')}])`;
}

/** An expression as a test: a literal is cast so the checker does not call the branch dead. */
export const test = (emit: Emit, expr: IrExpr): string =>
  expr.kind === 'literal' ? `(${js(emit, expr)} as unknown)` : js(emit, expr);

/** The instance of the class the copy makes; null when it makes none. */
export const madeOf = (emit: Emit): string => (makesClass(emit.component) ? MADE : 'null');

/**
 * The pipe the copy makes inside it for each place of its view that names one, as the framework
 * does: a place is what the pipe is given there (`given`), so one that keeps what it was given last
 * is never handed another place's, and a value read twice is one place.
 */
const pipeAt = (emit: Emit, name: string, given: string): string =>
  emit.component.carried === undefined
    ? 'undefined'
    : `piped($carried, ${madeOf(emit)}, ${quote(name)}, ${quote(given)})`;

/** A member the class answers, read and not called: from what stands for it (`looped`), or `self`. */
const member = (emit: Emit, name: string): string => emit.looped.get(name) ?? `self.${name}`;

function read(emit: Emit, expr: Extract<IrExpr, { kind: 'read' }>): string {
  if (expr.from === 'prop') {
    const local = emit.props.get(expr.name);
    if (local === undefined) return 'undefined';
    // An input the carried class answers (`carriedMembers`), never the open state a method may share
    // its name with.
    const { gives } = emit.component.stand;
    return emit.open.has(expr.name) && Object.hasOwn(gives, expr.name)
      ? member(emit, expr.name)
      : local;
  }
  if (expr.from === 'event') return emit.events.get(expr.name) ?? 'undefined';
  if (expr.from === 'local') return expr.name;
  if (expr.from === 'slot') return slotProp(expr.name);
  if (expr.from === 'tag') {
    const tags = emit.component.host.tags;
    return tags.length === 1 ? quote(tags[0] ?? 'div') : 'tag';
  }
  if (expr.from === 'this') return madeOf(emit);
  // The template's own `<ng-template #name>` given on as a value: what it draws, a node also while
  // it draws nothing. One that stands in a part the front end could not read draws nothing.
  if (expr.from === 'template')
    return fragmentNamed(emit.component.template, expr.name) === undefined
      ? 'undefined'
      : `frag(null, $${expr.name}())`;
  if (expr.name === emit.component.stand.queried?.member) return KEPT;
  const turn = emit.looped.get(expr.name);
  if (turn !== undefined) return turn;
  const held = emit.open.get(expr.name);
  if (held === undefined) return `undefined /* open: ${aside(expr.name)} */`;
  // A member the view calls anywhere is a function in the behaviour: read bare, it is called.
  return held.called ? `self.${expr.name}()` : `self.${expr.name}`;
}

function call(emit: Emit, expr: Extract<IrExpr, { kind: 'call' }>): string {
  const args = expr.args.map((arg) => js(emit, arg));
  const callee = expr.callee;
  // `changed.emit(value)` calls the callback prop; where the copy makes its class, the class's own
  // output sends it, to all that hear it: the callback prop is one of them.
  if (
    callee.kind === 'member' &&
    callee.name === 'emit' &&
    callee.object.kind === 'read' &&
    callee.object.from === 'event'
  ) {
    const heard = js(emit, callee.object);
    if (!makesClass(emit.component)) return `${heard}?.(${args.join(', ')})`;
    return `emits(${[MADE, quote(callee.object.name), heard, ...args].join(', ')})`;
  }
  if (callee.kind === 'read' && callee.from === 'open' && emit.open.has(callee.name))
    return `self.${callee.name}(${args.join(', ')})`;
  // A method keeps its receiver: `position.indexOf('below')` is called on `position`.
  if (callee.kind === 'member') {
    const on = callee.object;
    const receiver =
      on.kind === 'read' && on.from === 'pipe'
        ? pipeAt(emit, on.name, args.join(', '))
        : js(emit, on);
    return `send(${[receiver, quote(callee.name), ...args].join(', ')})`;
  }
  return `call(${[js(emit, callee), ...args].join(', ')})`;
}

export function js(emit: Emit, expr: IrExpr): string {
  // The null of a member the copy's carried class answers is read from its instance.
  if (expr.kind === 'literal')
    return expr.member !== undefined && emit.open.has(expr.member)
      ? member(emit, expr.member)
      : JSON.stringify(expr.value);
  if (expr.kind === 'read') return read(emit, expr);
  if (expr.kind === 'member') return `get(${js(emit, expr.object)}, ${quote(expr.name)})`;
  if (expr.kind === 'index') return `get(${js(emit, expr.object)}, ${js(emit, expr.key)})`;
  if (expr.kind === 'math') {
    const args = expr.args.map((arg) => `Number(${js(emit, arg)})`);
    return `Math.${expr.member}(${args.join(', ')})`;
  }
  if (expr.kind === 'sequence') {
    const steps = expr.steps.map((step) => js(emit, step));
    return `(${steps.join(', ')})`;
  }
  if (expr.kind === 'call') return call(emit, expr);
  if (expr.kind === 'unary') {
    if (expr.op === '!') return `!${test(emit, expr.arg)}`;
    if (expr.op === 'typeof') return `typeof ${test(emit, expr.arg)}`;
    // `-x` is `0 - x`; `+x` is `1 * x`, a number as `Number(x)` is.
    return expr.op === '-'
      ? `math('-', 0, ${js(emit, expr.arg)})`
      : `math('*', 1, ${js(emit, expr.arg)})`;
  }
  if (expr.kind === 'binary') {
    const right = js(emit, expr.right);
    // A write to a member of the class the copy makes is set on its instance, by the member's own
    // name: its setter runs where it has one, and the copies draw again. One to a place of a value
    // (`list[at] = x`, `item.name = x`) is set on that value the same way.
    if (expr.op === '=' && makesClass(emit.component)) {
      const to = expr.left;
      if (expr.member !== undefined) return `write(${MADE}, ${quote(expr.member)}, ${right})`;
      if (to.kind === 'member') return `write(${js(emit, to.object)}, ${quote(to.name)}, ${right})`;
      if (to.kind === 'index')
        return `write(${js(emit, to.object)}, ${js(emit, to.key)}, ${right})`;
    }
    const left = js(emit, expr.left);
    // The null of a member no class answers in this copy: what stands in for it is the value.
    if (expr.op === '??' && left === 'null') return right;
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
  // An object or a list the template writes is marked as one (`written`).
  if (expr.kind === 'object') {
    const entries = [
      ...(expr.spreads ?? []).map((one) => `...(${js(emit, one)} as unknown as object)`),
      ...Object.entries(expr.entries ?? {}).map(
        ([name, value]) => `${quote(name)}: ${js(emit, value)}`,
      ),
    ];
    return `written({${entries.join(', ')}})`;
  }
  // A spread item adds the elements of its list; a missing one adds none.
  if (expr.kind === 'array') {
    const items = expr.items.map(({ value, spread }) =>
      spread ? `...list(${js(emit, value)})` : js(emit, value),
    );
    return `written([${items.join(', ')}])`;
  }
  return `undefined /* not read: ${aside(expr.source)} */`;
}
