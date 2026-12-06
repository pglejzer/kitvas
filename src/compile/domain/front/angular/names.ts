// An expression of a template or a host binding as an `IrExpr`: each name it reads resolved to a
// prop, an event, a local or a member of the class; `Math` on known numbers is worked out. A name
// that is none of them is open, and is listed; nothing is guessed. The parser's classes come from
// the parser the front end is handed.

import type { AST, DomElementSchemaRegistry } from '@angular/compiler';
import { HOST_TAG, type IrExpr, type IrOpen, type Rest } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';
import { stringOf } from '../../string-literal.ts';
import { HOST_HAS, pureMath } from './members.ts';
import { type Sheets, seenBy } from './sheets.ts';

/** The parser and its DOM schema, made once for a package. */
export type Tools = { parser: AngularParser; registry: DomElementSchemaRegistry };

/** What the class gives a template to read. */
export type Members = {
  /** Inputs by the class member's name; true when it is read by a call with no argument. */
  props: ReadonlyMap<string, boolean>;
  events: ReadonlySet<string>;
  /** Fields that start with a literal and are never assigned: the literal's text. */
  constants: ReadonlyMap<string, string>;
  /** Fields other lines assign, and content queries: the literal text of their value at rest. */
  states: ReadonlyMap<string, string>;
  /**
   * Content queries that keep the first template of a reference name, by member: the slot the
   * component's user gives that template by.
   */
  templates: ReadonlyMap<string, string>;
  /** Members that only return an expression; `call` is false for a getter. */
  returns: ReadonlyMap<string, { expression: string; call: boolean }>;
  /** For each host tag (a `div` when there is none), the attributes its element holds at rest. */
  holds: ReadonlyMap<string, ReadonlySet<string>>;
};

/** One component's reading: what resolves, and the tally of what did not. */
export type Reading = {
  tools: Tools;
  members: Members;
  /** The sheets that style the component: what rule 11 asks. */
  sheets: Sheets;
  open: IrOpen[];
  /** Every part read, and those with nothing open or unknown in them. */
  parts: number;
  written: number;
  /** Counts each open read and each unknown, also a repeated one. */
  misses: number;
  /** The returning members being read through now: one that reads itself stays open. */
  inside: Set<string>;
};

/**
 * The names a template gives where an expression stands: null for a value of its own (a loop's
 * item, a reference), an expression for a name it declares for one.
 */
export type Scope = ReadonlyMap<string, IrExpr | null>;

/** `scope` with more names of the template's own values. */
export const withNames = (scope: Scope, names: readonly string[]): Scope =>
  new Map([...scope, ...names.map((name): [string, null] => [name, null])]);

/** `sets` is the class or the attribute a binding sets: what rule 11 looks for in the sheets. */
export type Use = {
  where: string;
  readBy: IrOpen['readBy'];
  locals: Scope;
  sets?: string;
};

export const newReading = (tools: Tools, members: Members, sheets: Sheets): Reading => ({
  tools,
  members,
  sheets,
  open: [],
  parts: 0,
  written: 0,
  misses: 0,
  inside: new Set(),
});

/** Counts `make` as one part, written when it met nothing open. */
export function part<T>(reading: Reading, make: () => T): T {
  const before = reading.misses;
  const made = make();
  reading.parts += 1;
  if (reading.misses === before) reading.written += 1;
  return made;
}

/**
 * Lists an open name once for each way it is read (and for each class or attribute it sets).
 * `look` is false for what changes behaviour only: a handler, an input of a directive, a state
 * whose value at rest is known; and (rule 11) a class or an attribute no sheet of the component
 * names.
 */
export function miss(
  reading: Reading,
  name: string,
  source: string,
  use: Use,
  look = use.readBy !== 'listener' &&
    use.readBy !== 'directive' &&
    seenBy(reading.sheets, use.readBy, use.sets),
): void {
  reading.misses += 1;
  const sets = use.sets ?? null;
  const known = (entry: IrOpen): boolean =>
    entry.name === name && entry.readBy === use.readBy && entry.sets === sets;
  if (reading.open.some(known)) return;
  reading.open.push({ name, source, where: use.where, sets, readBy: use.readBy, look });
}

/** A value of the source as an attribute's text, in the quotes it does not hold. */
export function quoted(value: string): string {
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  return `"${value.replaceAll('"', '&quot;')}"`;
}

/** An expression's text through the source's own parser; null when it is not one. */
export function parsed(expression: string, parser: AngularParser): AST | null {
  const html = `<div [p]=${quoted(expression)}></div>`;
  const { errors, nodes } = parser.parseTemplate(html, 'member.html', {});
  const element = errors?.length ? undefined : nodes[0];
  if (!(element instanceof parser.TmplAstElement)) return null;
  return element.inputs[0]?.value ?? null;
}

/** The value of a literal's text as written in the source. */
function parsedValue(text: string): string | number | boolean | null {
  if (text === 'true' || text === 'false') return text === 'true';
  if (text === 'null') return null;
  if (/^-?\d/.test(text)) return Number(text);
  return stringOf(text) ?? text;
}

const literalOf = (text: string): IrExpr => ({ kind: 'literal', value: parsedValue(text) });

export function toExpr(root: AST, rootSource: string, reading: Reading, use: Use): IrExpr {
  const { parser } = reading.tools;
  const ast = root instanceof parser.ASTWithSource ? root.ast : root;
  const source = root instanceof parser.ASTWithSource ? (root.source ?? rootSource) : rootSource;
  const text = (node: AST): string => source.slice(node.span.start, node.span.end);
  /** `x` and `this.x` read the same member. */
  const own = (node: AST): boolean =>
    node instanceof parser.ImplicitReceiver || node instanceof parser.ThisReceiver;
  /** The source's `Math`, read by its bare name. */
  const isMath = (node: AST): boolean =>
    node instanceof parser.PropertyRead &&
    node.name === 'Math' &&
    node.receiver instanceof parser.ImplicitReceiver;

  const unknown = (node: AST): IrExpr => {
    miss(reading, text(node), source, use);
    return { kind: 'unknown', source: text(node) };
  };

  const opened = (read: string): IrExpr => {
    miss(reading, read, source, use);
    return { kind: 'read', from: 'open', name: read };
  };

  /** What a member that only returns an expression returns, read in this component. */
  const through = (read: string, call: boolean): IrExpr | null => {
    const member = reading.members.returns.get(read);
    if (member === undefined || member.call !== call || reading.inside.has(read)) return null;
    const returned = parsed(member.expression, parser);
    if (returned === null) return null;
    reading.inside.add(read);
    const made = toExpr(returned, member.expression, reading, use);
    reading.inside.delete(read);
    return made;
  };

  /**
   * Rule 2: whether the element holds `attribute` at rest, by the tag it is drawn as: known when
   * every host tag holds it or none does, else a test of the tags that do.
   */
  const holding = (attribute: string): IrExpr => {
    const { holds } = reading.members;
    const tags = [...holds]
      .filter(([, names]) => names.has(attribute.toLowerCase()))
      .map(([tag]) => tag);
    if (tags.length === 0 || tags.length === holds.size)
      return { kind: 'literal', value: tags.length > 0 };
    return tags
      .map(
        (tag): IrExpr => ({
          kind: 'binary',
          op: '===',
          left: { kind: 'read', from: 'tag', name: HOST_TAG },
          right: { kind: 'literal', value: tag },
        }),
      )
      .reduce((left, right) => ({ kind: 'binary', op: '||', left, right }));
  };

  const name = (read: string): IrExpr => {
    const local = use.locals.get(read);
    if (local !== undefined) return local ?? { kind: 'read', from: 'local', name: read };
    if (read === HOST_TAG) return { kind: 'read', from: 'tag', name: read };
    if (reading.members.props.has(read)) return { kind: 'read', from: 'prop', name: read };
    if (reading.members.events.has(read)) return { kind: 'read', from: 'event', name: read };
    const slot = reading.members.templates.get(read);
    if (slot !== undefined) return { kind: 'read', from: 'slot', name: slot };
    const constant = reading.members.constants.get(read);
    // A member that is null standing alone keeps its name: where the copy makes its class, the
    // class's code may hold a value there (an optional inject of what a provider it carries gives).
    if (constant === 'null') return { kind: 'literal', value: null, member: read };
    if (constant !== undefined) return literalOf(constant);
    const state = reading.members.states.get(read);
    if (state !== undefined) {
      miss(reading, read, source, use, false);
      // `[]`: a list with nothing in it, as a query that matches nothing.
      const rest: Rest = state === '[]' ? [] : parsedValue(state);
      return { kind: 'read', from: 'open', name: read, rest };
    }
    return through(read, false) ?? opened(read);
  };

  const go = (node: AST): IrExpr => {
    if (node instanceof parser.EmptyExpr) return { kind: 'literal', value: null };
    if (node instanceof parser.LiteralPrimitive) {
      const value: unknown = node.value;
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
        return { kind: 'literal', value };
      // `null`, and `undefined`: a binding of either sets nothing.
      return literal(null);
    }
    // `{ key: value }`, a shorthand key reading the name it spells: its values by key, after the
    // objects it spreads first. One that spreads another after a key, which could overwrite that
    // key, is not read.
    if (node instanceof parser.LiteralMap) {
      if (node.keys.length === 0) return { kind: 'object' };
      const own = node.keys.findIndex((key) => key.kind === 'property');
      const ownKeys = own < 0 ? [] : node.keys.slice(own);
      if (ownKeys.some((key) => key.kind !== 'property')) return unknown(node);
      const spreads = node.values.slice(0, own < 0 ? node.keys.length : own).map(go);
      const entries = node.keys.flatMap((key, at): [string, IrExpr][] => {
        const held = node.values[at];
        return key.kind === 'property' && held !== undefined ? [[key.key, go(held)]] : [];
      });
      return {
        kind: 'object',
        ...(entries.length > 0 ? { entries: Object.fromEntries(entries) } : {}),
        ...(spreads.length > 0 ? { spreads } : {}),
      };
    }
    if (node instanceof parser.ParenthesizedExpression) return go(node.expression);
    if (node instanceof parser.NonNullAssert) return go(node.expression);
    if (node instanceof parser.PropertyRead || node instanceof parser.SafePropertyRead) {
      if (isMath(node.receiver)) return mathOf(node.name, null) ?? unknown(node);
      if (own(node.receiver)) return name(node.name);
      return { kind: 'member', object: go(node.receiver), name: node.name };
    }
    // `list[0]`: a key written as a text or a number is read as the member it names; any other key
    // is an expression of its own.
    if (node instanceof parser.KeyedRead || node instanceof parser.SafeKeyedRead) {
      const object = go(node.receiver);
      const key = go(node.key);
      const { value } = key.kind === 'literal' ? key : literal(null);
      return typeof value === 'string' || typeof value === 'number'
        ? { kind: 'member', object, name: String(value) }
        : { kind: 'index', object, key };
    }
    if (node instanceof parser.Call || node instanceof parser.SafeCall) {
      const callee = node.receiver;
      if (callee instanceof parser.PropertyRead && isMath(callee.receiver)) {
        const args = node.args.map(go);
        if (!pureMath(callee.name)) return unknown(node);
        return mathOf(callee.name, args) ?? { kind: 'math', member: callee.name, args };
      }
      // `$has(<name>)`, written by rule 2 for an attribute the element is asked for.
      const [asked, ...more] = node.args;
      if (
        callee instanceof parser.PropertyRead &&
        callee.name === HOST_HAS &&
        own(callee.receiver) &&
        asked !== undefined &&
        more.length === 0
      ) {
        const attribute = fold(go(asked));
        return attribute.kind === 'literal' && typeof attribute.value === 'string'
          ? holding(attribute.value)
          : unknown(node);
      }
      // A call with no argument of a member of the class, not shadowed by a local.
      const bare =
        node.args.length === 0 &&
        callee instanceof parser.PropertyRead &&
        own(callee.receiver) &&
        !use.locals.has(callee.name);
      if (bare) {
        // A signal input is read by a call with no argument.
        if (reading.members.props.get(callee.name) === true)
          return { kind: 'read', from: 'prop', name: callee.name };
        // A state held in a signal is read the same way: its value at rest is known.
        if (reading.members.states.has(callee.name)) return name(callee.name);
        const returned = through(callee.name, true);
        if (returned !== null) return returned;
      }
      return { kind: 'call', callee: go(callee), args: node.args.map(go) };
    }
    if (node instanceof parser.PrefixNot)
      return { kind: 'unary', op: '!', arg: go(node.expression) };
    // `Unary` extends `Binary`, so it is asked first.
    if (node instanceof parser.Unary)
      return { kind: 'unary', op: node.operator, arg: go(node.expr) };
    if (node instanceof parser.Binary) {
      const left = go(node.left);
      const right = go(node.right);
      return node.operation === '='
        ? assigned(left, right, memberSet(node.left, reading, use))
        : { kind: 'binary', op: node.operation, left, right };
    }
    if (node instanceof parser.Conditional)
      return {
        kind: 'conditional',
        test: go(node.condition),
        yes: go(node.trueExp),
        no: go(node.falseExp),
      };
    if (node instanceof parser.Interpolation || node instanceof parser.TemplateLiteral) {
      // `id="{{ a }}-label"` and `${a}-label`: the strings and the values joined.
      const strings =
        node instanceof parser.Interpolation
          ? node.strings
          : node.elements.map((element) => element.text);
      const pieces: IrExpr[] = [];
      strings.forEach((piece, index) => {
        if (piece !== '') pieces.push({ kind: 'literal', value: piece });
        const value = node.expressions[index];
        if (value !== undefined) pieces.push(go(value));
      });
      const [first, ...rest] = pieces;
      return rest.reduce<IrExpr>(
        (left, right) => ({ kind: 'binary', op: '+', left, right }),
        first ?? { kind: 'literal', value: '' },
      );
    }
    // `a(); b()`: the statements of a handler, in order.
    if (node instanceof parser.Chain) return { kind: 'sequence', steps: node.expressions.map(go) };
    // A pipe, an array literal.
    return unknown(node);
  };
  return fold(go(ast));
}

/**
 * The member of the class an expression names alone (`x`, `this.x`), which no local of the template
 * shadows: what a write to it sets, a setter where the class has one. Null for any other.
 */
function memberSet(root: AST, reading: Reading, use: Use): string | null {
  const { parser } = reading.tools;
  const ast = root instanceof parser.ASTWithSource ? root.ast : root;
  if (!(ast instanceof parser.PropertyRead) || use.locals.has(ast.name)) return null;
  const from = ast.receiver;
  return from instanceof parser.ImplicitReceiver || from instanceof parser.ThisReceiver
    ? ast.name
    : null;
}

/** A write, `left = right`, with the member of the class it sets (`memberSet`) when it sets one. */
const assigned = (left: IrExpr, right: IrExpr, member: string | null): IrExpr => ({
  kind: 'binary',
  op: '=',
  left,
  right,
  ...(member === null ? {} : { member }),
});

/**
 * The handler of a two-way binding, `[(name)]="field"`: the framework listens to `nameChange` with
 * the field, and writes into it what the event gives, as `field = $event` does.
 */
export function written(field: AST, source: string, reading: Reading, use: Use): IrExpr {
  const left = toExpr(field, source, reading, use);
  const event: IrExpr = { kind: 'read', from: 'local', name: '$event' };
  return assigned(left, event, memberSet(field, reading, use));
}

type Literal = Extract<IrExpr, { kind: 'literal' }>;
const isLiteral = (expr: IrExpr): expr is Literal => expr.kind === 'literal';
const literal = (value: Literal['value']): Literal => ({ kind: 'literal', value });

/**
 * Rule 7: the parts of an expression that read only literals, worked out as the source would at
 * rest: `null?.inert ?? false` is `false`. A member of a missing value is `null`: the source drew,
 * so it was read safely. A member of `{}` is missing, and one of an object with entries is its
 * entry of that key. A null worked out from the null of a member
 * of the class is a value of its own: it does not keep that member's name.
 */
function fold(expr: IrExpr): IrExpr {
  if (expr.kind === 'member') {
    const object = fold(expr.object);
    if (object.kind === 'object') {
      const own = Object.entries(object.entries ?? {}).find(([key]) => key === expr.name);
      // A key it lacks may come from an object it spreads.
      if (own === undefined && object.spreads !== undefined) return { ...expr, object };
      return own?.[1] ?? literal(null);
    }
    return isLiteral(object) && object.value === null ? literal(null) : { ...expr, object };
  }
  if (expr.kind === 'unary') {
    const arg = fold(expr.arg);
    return isLiteral(arg) && expr.op === '!' ? literal(!arg.value) : { ...expr, arg };
  }
  if (expr.kind === 'conditional') {
    const test = fold(expr.test);
    if (isLiteral(test)) return fold(test.value ? expr.yes : expr.no);
    return { ...expr, test, yes: fold(expr.yes), no: fold(expr.no) };
  }
  if (expr.kind === 'binary') {
    const left = fold(expr.left);
    const right = fold(expr.right);
    if (isLiteral(left) && expr.op === '&&') return left.value ? right : literal(left.value);
    if (isLiteral(left) && expr.op === '||') return left.value ? left : right;
    if (isLiteral(left) && expr.op === '??') return left.value === null ? right : left;
    if (isLiteral(left) && isLiteral(right) && expr.op === '===')
      return literal(left.value === right.value);
    if (isLiteral(left) && isLiteral(right) && expr.op === '!==')
      return literal(left.value !== right.value);
    const worked =
      isLiteral(left) && isLiteral(right) ? workedOut(expr.op, left.value, right.value) : null;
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
function mathOf(member: string, args: IrExpr[] | null): Literal | null {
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
