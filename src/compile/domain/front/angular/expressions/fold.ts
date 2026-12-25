// Rule 7 of the template reading: the parts of an expression that read only literals, worked out as
// the source would at rest, and a member of the source's `Math` worked out on known numbers.

import type { IrExpr } from '../../../ir.ts';
import { pureMath } from '../members.ts';

export type Literal = Extract<IrExpr, { kind: 'literal' }>;
export const isLiteral = (expr: IrExpr): expr is Literal => expr.kind === 'literal';
/** A literal but the null of a member of the class, whose code may hold a value there. */
const isKnown = (expr: IrExpr): expr is Literal => isLiteral(expr) && expr.member === undefined;
export const literal = (value: Literal['value']): Literal => ({ kind: 'literal', value });

/**
 * Rule 7: the parts of an expression that read only literals, worked out as the source would at
 * rest: `null?.inert ?? false` is `false`. A member of a missing value is `null`: the source drew,
 * so it was read safely. A member of `{}` is missing, and one of an object with entries is its
 * entry of that key. Nothing is worked out from the null of a member of the class (`isKnown`): it is
 * read at each drawing, as the part it asks for may stand around the copy.
 */
export function fold(expr: IrExpr): IrExpr {
  if (expr.kind === 'member') {
    const object = fold(expr.object);
    if (object.kind === 'object') {
      const own = Object.entries(object.entries ?? {}).find(([key]) => key === expr.name);
      // A key it lacks may come from an object it spreads.
      if (own === undefined && object.spreads !== undefined) return { ...expr, object };
      return own?.[1] ?? literal(null);
    }
    return isKnown(object) && object.value === null ? literal(null) : { ...expr, object };
  }
  if (expr.kind === 'unary') {
    const arg = fold(expr.arg);
    return isKnown(arg) && expr.op === '!' ? literal(!arg.value) : { ...expr, arg };
  }
  if (expr.kind === 'conditional') {
    const test = fold(expr.test);
    if (isKnown(test)) return fold(test.value ? expr.yes : expr.no);
    return { ...expr, test, yes: fold(expr.yes), no: fold(expr.no) };
  }
  if (expr.kind === 'binary') {
    const left = fold(expr.left);
    const right = fold(expr.right);
    if (isKnown(left) && expr.op === '&&') return left.value ? right : literal(left.value);
    if (isKnown(left) && expr.op === '||') return left.value ? left : right;
    if (isKnown(left) && expr.op === '??') return left.value === null ? right : left;
    if (isKnown(left) && isKnown(right) && expr.op === '===')
      return literal(left.value === right.value);
    if (isKnown(left) && isKnown(right) && expr.op === '!==')
      return literal(left.value !== right.value);
    const worked =
      isKnown(left) && isKnown(right) ? workedOut(expr.op, left.value, right.value) : null;
    return worked ?? { ...expr, left, right };
  }
  return expr;
}

const ARITHMETIC: Record<string, (left: number, right: number) => number> = {
  '+': (left, right) => left + right,
  '-': (left, right) => left - right,
  '*': (left, right) => left * right,
  '/': (left, right) => left / right,
  '%': (left, right) => left % right,
};

/** Two known values worked out as the source would: arithmetic on numbers, `+` joining a text. */
function workedOut(op: string, left: Literal['value'], right: Literal['value']): Literal | null {
  if (typeof left === 'number' && typeof right === 'number') {
    const value = ARITHMETIC[op]?.(left, right);
    return value !== undefined && Number.isFinite(value) ? literal(value) : null;
  }
  const joins = (value: Literal['value']): value is string | number =>
    typeof value === 'string' || typeof value === 'number';
  return op === '+' && joins(left) && joins(right) ? literal(`${left}${right}`) : null;
}

/**
 * A member of the source's `Math` worked out on known numbers: `Math.PI`, `Math.round(62.8)`. Null
 * when an argument is not known or the member changes (`Math.random()`). `args` is null for a read
 * with no call.
 */
export function mathOf(member: string, args: IrExpr[] | null): Literal | null {
  if (!pureMath(member)) return null;
  const value: unknown = Reflect.get(Math, member);
  if (args === null) return typeof value === 'number' ? literal(value) : null;
  const numbers: number[] = [];
  for (const arg of args.map(fold))
    if (isLiteral(arg) && typeof arg.value === 'number') numbers.push(arg.value);
  if (typeof value !== 'function' || numbers.length < args.length) return null;
  const result: unknown = Reflect.apply(value, Math, numbers);
  return typeof result === 'number' && Number.isFinite(result) ? literal(result) : null;
}
