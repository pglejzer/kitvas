// An expression read at rest, for an original: a prop from the example's values or its first value,
// a local, the host's tag, and an open member from the values file. A part whose value would be a
// guess throws `NotCompared` with the reason; a part no value can make readable, `NeverCompared`.

import type { IrComponent, IrExpr } from '../ir.ts';
import { stringOf } from '../string-literal.ts';

/** A part of an example whose value would be a guess: the example has no original. */
export class NotCompared extends Error {}

/** A part no entry of the values file can make readable: the example asks for none. */
export class NeverCompared extends NotCompared {}

/**
 * The example's own open members: the values file's entries, the members read in the order read,
 * and the arguments each method of the class was called with.
 */
export type Open = { given: Record<string, unknown>; read: string[]; calls: Map<string, string> };

/** What an expression is read in. */
export type Scope = {
  component: IrComponent;
  /** The example's values by the class member's name, and the root's tag when there is a choice. */
  filled: { values: Record<string, unknown>; tag: string | null };
  locals: Record<string, unknown>;
  /** Null inside a nested component: the values file names the example's own members only. */
  open: Open | null;
};

/** A prop's first value, from its text in the source: a string's escapes read as the source does. */
export function literal(text: string | null): unknown {
  if (text === null) return undefined;
  if (text === 'true' || text === 'false') return text === 'true';
  if (text === 'null') return null;
  return /^-?\d/.test(text) ? Number(text) : (stringOf(text) ?? text);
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
 * example, so the example calls it with one set of arguments only.
 */
function method(scope: Scope, callee: Extract<IrExpr, { kind: 'read' }>, args: IrExpr[]): unknown {
  const result = valueAtRest(scope, callee);
  const key = JSON.stringify(args.map((arg) => argument(scope, callee.name, arg)));
  const calls = scope.open?.calls;
  if (calls === undefined) return result;
  if ((calls.get(callee.name) ?? key) !== key)
    throw new NeverCompared(`${callee.name} called with differing arguments`);
  calls.set(callee.name, key);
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
    if (expr.from === 'local') return scope.locals[expr.name];
    if (expr.from === 'event') return undefined;
    if (expr.from === 'tag') return scope.filled.tag ?? scope.component.host.tags[0] ?? 'div';
    if (expr.from === 'open') return expr.rest === undefined ? member(scope, expr.name) : expr.rest;
    if (expr.name in scope.filled.values) return scope.filled.values[expr.name];
    return literal(scope.component.props.find((prop) => prop.name === expr.name)?.initial ?? null);
  }
  if (expr.kind === 'member') {
    const object = valueAtRest(scope, expr.object);
    return object === null || object === undefined
      ? undefined
      : Reflect.get(Object(object), expr.name);
  }
  if (expr.kind === 'unary') {
    const arg = valueAtRest(scope, expr.arg);
    if (expr.op === '!') return !arg;
    return expr.op === '-' ? -Number(arg) : Number(arg);
  }
  if (expr.kind === 'conditional')
    return valueAtRest(scope, valueAtRest(scope, expr.test) ? expr.yes : expr.no);
  if (expr.kind === 'binary') return binary(scope, expr);
  if (expr.kind === 'call') return call(scope, expr);
  throw new NotCompared(`not read: ${expr.source.slice(0, 60)}`);
}
