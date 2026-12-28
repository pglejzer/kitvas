// An expression read at rest, for an original: a prop from the example's values or its first value
// (the tag's, where it has one by the tag), a local, the host's tag, and an open member from the
// values file. A part whose value would be a guess throws `NotCompared` with the reason; a part no
// value can make readable, `NeverCompared`. And the items an example gives a list the view
// iterates that holds nothing at rest (`itemsOf`).

import { CONTEXT, type IrComponent, type IrExpr, type IrNode } from '../ir.ts';
import { childLists, drawnLists, fragmentNamed } from '../ir-walk.ts';
import { stringOf } from '../string-literal.ts';
import { callKey, callSets, each, label } from './names.ts';

/** A part of an example whose value would be a guess: the example has no original. */
export class NotCompared extends Error {}

/** A part no entry of the values file can make readable: the example asks for none. */
export class NeverCompared extends NotCompared {}

/**
 * The example's own open members: the values file's entries, and the names read in the order read
 * (a member's, or a call's when its member is called with several sets of arguments).
 */
export type Open = { given: Record<string, unknown>; read: string[] };

/** What an expression is read in. */
export type Scope = {
  component: IrComponent;
  /** The example's values by the class member's name, and the root's tag when there is a choice. */
  filled: { values: Record<string, unknown>; tag: string | null };
  locals: Record<string, unknown>;
  /** Null inside a nested component: the values file names the example's own members only. */
  open: Open | null;
};

/**
 * A prop's first value, from its text in the source: a string's escapes read as the source does. A
 * block comment before it (the note a default the package's render measured has) is no part of it;
 * an object that render measured is written as data.
 */
export function literal(text: string | null): unknown {
  if (text === null) return undefined;
  const bare = text.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
  if (bare === 'true' || bare === 'false') return bare === 'true';
  if (bare === 'null') return null;
  if (bare.startsWith('{')) return JSON.parse(bare);
  return /^-?\d/.test(bare) ? Number(bare) : (stringOf(bare) ?? bare);
}

function loose(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const empty = (value: unknown): boolean => value === null || value === undefined;
  if (empty(a) || empty(b)) return empty(a) && empty(b);
  return (typeof a === 'number' || typeof b === 'number') && Number(a) === Number(b);
}

/** Methods of a text, a number or a list that read it and change nothing: safe to call at rest. */
const PURE = new Set([
  'indexOf',
  'lastIndexOf',
  'includes',
  'startsWith',
  'endsWith',
  'toString',
  'toLowerCase',
  'toUpperCase',
  'trim',
  'slice',
  'substring',
  'charAt',
  'at',
  'join',
  'toFixed',
]);

/** An open member with no value at rest: its entry in the values file, for the example's own. */
function member(scope: Scope, name: string): unknown {
  if (scope.open === null) throw new NotCompared(`open member ${name} of ${scope.component.name}`);
  if (!scope.open.read.includes(name)) scope.open.read.push(name);
  return Object.hasOwn(scope.open.given, name) ? scope.open.given[name] : undefined;
}

function binary(scope: Scope, expr: Extract<IrExpr, { kind: 'binary' }>): unknown {
  const left = valueAtRest(scope, expr.left);
  if (expr.op === '&&') return left ? valueAtRest(scope, expr.right) : left;
  if (expr.op === '||') return left ? left : valueAtRest(scope, expr.right);
  if (expr.op === '??')
    return left === null || left === undefined ? valueAtRest(scope, expr.right) : left;
  const right = valueAtRest(scope, expr.right);
  if (expr.op === '===') return left === right;
  if (expr.op === '!==') return left !== right;
  if (expr.op === '==') return loose(left, right);
  if (expr.op === '!=') return !loose(left, right);
  if (expr.op === '+')
    return typeof left === 'number' && typeof right === 'number'
      ? left + right
      : `${String(left)}${String(right)}`;
  const x = Number(left);
  const y = Number(right);
  if (expr.op === '-') return x - y;
  if (expr.op === '*') return x * y;
  if (expr.op === '/') return x / y;
  if (expr.op === '%') return x % y;
  if (expr.op === '<') return x < y;
  if (expr.op === '>') return x > y;
  if (expr.op === '<=') return x <= y;
  if (expr.op === '>=') return x >= y;
  throw new NotCompared(`the operator ${expr.op}`);
}

/** An argument of a method of the class: one the original cannot read leaves the example out. */
function argument(scope: Scope, name: string, arg: IrExpr): unknown {
  try {
    return valueAtRest(scope, arg);
  } catch (error) {
    if (error instanceof NotCompared) throw new NeverCompared(`an argument of ${name} not read`);
    throw error;
  }
}

/**
 * A method of the class called at rest (`_floats('label')`): its entry is what it returns in this
 * example. One the look calls with several sets of arguments has an entry for each call, under the
 * call (`callKey`).
 */
function method(scope: Scope, callee: Extract<IrExpr, { kind: 'read' }>, args: IrExpr[]): unknown {
  const sets = callSets(scope.component).get(callee.name);
  if ((sets?.length ?? 0) > 1) {
    const values = args.map((arg) => argument(scope, callee.name, arg));
    return member(scope, callKey(callee.name, values));
  }
  const result = valueAtRest(scope, callee);
  for (const arg of args) argument(scope, callee.name, arg);
  return result;
}

function call(scope: Scope, expr: Extract<IrExpr, { kind: 'call' }>): unknown {
  const callee = expr.callee;
  if (callee.kind === 'read' && callee.from === 'open') return method(scope, callee, expr.args);
  if (callee.kind === 'member') {
    const object = valueAtRest(scope, callee.object);
    // The source drew at rest, so a call on a missing optional parent was a safe one (`a?.b()`).
    if (object === null || object === undefined) return undefined;
    const fn = Reflect.get(Object(object), callee.name);
    const plain =
      typeof object === 'string' ||
      typeof object === 'number' ||
      typeof object === 'boolean' ||
      Array.isArray(object);
    if (plain && PURE.has(callee.name) && typeof fn === 'function')
      return Reflect.apply(
        fn,
        object,
        expr.args.map((arg) => valueAtRest(scope, arg)),
      );
  }
  throw new NotCompared('a call at rest');
}

/** What `expr` gives at rest: an object's field and a list's `length` as the view reads them. */
export function valueAtRest(scope: Scope, expr: IrExpr): unknown {
  if (expr.kind === 'literal') return expr.value;
  if (expr.kind === 'read') {
    const tag = scope.filled.tag ?? scope.component.host.tags[0] ?? 'div';
    if (expr.from === 'local') return scope.locals[expr.name];
    if (expr.from === 'event') return undefined;
    if (expr.from === 'tag') return tag;
    // A template its user gives: an example at rest gives none.
    if (expr.from === 'slot') return null;
    if (expr.from === 'open') return expr.rest === undefined ? member(scope, expr.name) : expr.rest;
    // What a template of its own draws where it is handed to stands in no entry.
    if (expr.from === 'template') throw new NeverCompared('a template of its own handed on');
    // Only a made instance holds what these are: the component's own, a pipe's.
    if (expr.from === 'this' || expr.from === 'pipe') throw new NotCompared('an instance at rest');
    if (expr.name in scope.filled.values) return scope.filled.values[expr.name];
    const prop = scope.component.props.find((one) => one.name === expr.name);
    return literal(prop?.byTag?.[tag] ?? prop?.initial ?? null);
  }
  if (expr.kind === 'member') {
    const object = valueAtRest(scope, expr.object);
    return object === null || object === undefined
      ? undefined
      : Reflect.get(Object(object), expr.name);
  }
  if (expr.kind === 'index') {
    const object = valueAtRest(scope, expr.object);
    const key = valueAtRest(scope, expr.key);
    return object === null || object === undefined
      ? undefined
      : Reflect.get(Object(object), String(key));
  }
  if (expr.kind === 'math') {
    const fn: unknown = Reflect.get(Math, expr.member);
    if (typeof fn !== 'function') throw new NotCompared(`Math.${expr.member}`);
    return Reflect.apply(
      fn,
      Math,
      expr.args.map((arg) => Number(valueAtRest(scope, arg))),
    );
  }
  if (expr.kind === 'sequence') throw new NotCompared('a handler at rest');
  if (expr.kind === 'unary') {
    const arg = valueAtRest(scope, expr.arg);
    if (expr.op === '!') return !arg;
    if (expr.op === 'typeof') return typeof arg;
    return expr.op === '-' ? -Number(arg) : Number(arg);
  }
  if (expr.kind === 'conditional')
    return valueAtRest(scope, valueAtRest(scope, expr.test) ? expr.yes : expr.no);
  if (expr.kind === 'binary') return binary(scope, expr);
  if (expr.kind === 'call') return call(scope, expr);
  if (expr.kind === 'object')
    return Object.assign(
      {},
      ...(expr.spreads ?? []).map((one) => valueAtRest(scope, one)),
      Object.fromEntries(
        Object.entries(expr.entries ?? {}).map(([name, value]) => [
          name,
          valueAtRest(scope, value),
        ]),
      ),
    );
  // A spread item adds the elements of its list, as the copy's `list` does: none for a missing one.
  if (expr.kind === 'array')
    return expr.items.flatMap(({ value, spread }) => {
      const held = valueAtRest(scope, value);
      if (!spread) return [held];
      return held === null || held === undefined ? [] : Array.from(held as Iterable<unknown>);
    });
  throw new NotCompared(`not read: ${expr.source.slice(0, 60)}`);
}

/** An item of a list an example gives: a text, or an object holding a text in each member. */
type Item = string | Record<string, string>;

/** The members of the loop's item `item` that `nodes` draw as text, in a value they show. */
function textsOf(nodes: IrNode[], item: string, into: Set<string>): Set<string> {
  for (const node of nodes) {
    if (node.kind === 'value')
      each(node.expr, (inner) => {
        if (inner.kind !== 'member') return;
        const { object } = inner;
        if (object.kind === 'read' && object.from === 'local' && object.name === item)
          into.add(inner.name);
      });
    for (const children of childLists(node)) textsOf(children, item, into);
  }
  return into;
}

/** Whether a loop in `nodes` iterates the loop's item `item` itself. */
function iteratesItem(nodes: IrNode[], item: string): boolean {
  return nodes.some(
    (node) =>
      (node.kind === 'for' &&
        node.of.kind === 'read' &&
        node.of.from === 'local' &&
        node.of.name === item) ||
      childLists(node).some((children) => iteratesItem(children, item)),
  );
}

/**
 * The items an example gives each prop that holds nothing at rest and that a loop of the view
 * iterates, drawing nothing for an empty list, as an application gives its list: three, the
 * component's name numbered. Each is an object holding its text in each member the loop draws as
 * text, or the text itself where it draws none. Any other member is left out: a flag left out
 * reads as off, as an application leaves it. A list whose items a loop inside it iterates is given
 * none: its items are lists, whose shape is a guess. A loop of a fragment that draws itself iterates
 * what the context it is drawn with gives (`context`), each outlet of it followed once.
 */
export function itemsOf(component: IrComponent): Record<string, Item[]> {
  const items: Record<string, Item[]> = {};
  const visit = (
    nodes: IrNode[],
    context: Record<string, IrExpr>,
    drawing: ReadonlySet<string>,
  ): void => {
    for (const node of nodes) {
      const looped = node.kind === 'for' ? node.of : null;
      const own =
        looped?.kind === 'member' &&
        looped.object.kind === 'read' &&
        looped.object.from === 'local' &&
        looped.object.name === CONTEXT;
      const of = own ? (context[looped.name] ?? looped) : looped;
      const name = of?.kind === 'read' && of.from === 'prop' ? of.name : null;
      const given = component.props.find((one) => one.name === name);
      const empty = given !== undefined && (literal(given.initial) ?? null) === null;
      // A loop that draws something for an empty list has a look at rest of its own.
      if (
        node.kind === 'for' &&
        node.empty.length === 0 &&
        name !== null &&
        empty &&
        !iteratesItem(node.children, node.item)
      ) {
        const members = [...textsOf(node.children, node.item, new Set())];
        items[name] = [1, 2, 3].map((at) => {
          const text = `${label(component.name)} ${at}`;
          return members.length === 0
            ? text
            : Object.fromEntries(members.map((member) => [member, text]));
        });
      }
      if (node.kind === 'draw' && node.context?.kind === 'object' && !drawing.has(node.fragment))
        visit(
          fragmentNamed(component.template, node.fragment) ?? [],
          node.context.entries ?? {},
          new Set([...drawing, node.fragment]),
        );
      for (const children of drawnLists(node)) visit(children, context, drawing);
    }
  };
  visit(component.template, {}, new Set());
  return items;
}
