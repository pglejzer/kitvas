// An expression of a template or a host binding as an `IrExpr`: each name it reads resolved to a
// prop, an event, a local or a member of the class; `Math` on known numbers is worked out. A name
// that is none of them is open, and is listed; nothing is guessed. The parser's classes come from
// the parser the front end is handed.

import type {
  AST,
  DomElementSchemaRegistry,
  PropertyRead,
  SafePropertyRead,
} from '@angular/compiler';
import { HOST_TAG, type IrExpr, type IrOpen, type Rest } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';
import { stringOf } from '../../string-literal.ts';
import { fold, literal, mathOf } from './expressions/fold.ts';
import { HOST_HAS, pureMath } from './members.ts';
import { type Sheets, seenBy } from './sheets.ts';

/** The parser, its DOM schema and the classes of the package's pipes by name: one per package. */
export type Tools = {
  parser: AngularParser;
  registry: DomElementSchemaRegistry;
  pipes: ReadonlyMap<string, string>;
};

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
  /**
   * Members that only return an expression; `call` is false for a getter, `params` are a method's
   * parameters when it takes some.
   */
  returns: ReadonlyMap<
    string,
    { expression: string; call: boolean; params?: string[]; alone?: boolean }
  >;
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
  /** The classes of the package's pipes read. */
  pipes: Set<string>;
  /** True while a template its directive draws somewhere else is read: none of it shows at rest. */
  elsewhere: boolean;
  /** The open names read where the component stands: outside any such template. */
  inPlace: Set<string>;
  /** The members of the class the view writes: a listener's `x = …`, a two-way `[(name)]="x"`. */
  wrote: Set<string>;
};

/**
 * The names a template gives where an expression stands: null for a value of its own (a loop's
 * item, a reference), an expression for a name it declares for one, a read of the template for its
 * own `<ng-template #name>`.
 */
export type Scope = ReadonlyMap<string, IrExpr | null>;

/** Whether `scope` reads `name` as the template's own `<ng-template #name>`. */
export function isTemplate(scope: Scope, name: string): boolean {
  const local = scope.get(name);
  return local?.kind === 'read' && local.from === 'template' && local.name === name;
}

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

/**
 * What the names of the template make of a name read alone (`x`): undefined when it is none of them.
 * `this.x` reads the class's member, never the template's own `<ng-template #x>`.
 */
function localOf(
  read: PropertyRead | SafePropertyRead,
  { locals }: Use,
  parser: AngularParser,
): IrExpr | null | undefined {
  const member = read.receiver instanceof parser.ThisReceiver && isTemplate(locals, read.name);
  return member ? undefined : locals.get(read.name);
}

export const newReading = (tools: Tools, members: Members, sheets: Sheets): Reading => ({
  tools,
  members,
  sheets,
  open: [],
  parts: 0,
  written: 0,
  misses: 0,
  inside: new Set(),
  pipes: new Set(),
  elsewhere: false,
  inPlace: new Set(),
  wrote: new Set(),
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
 * whose value at rest is known; (rule 11) a class or an attribute no sheet of the component names;
 * and what only a template drawn somewhere else reads.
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
  const seen = look && !reading.elsewhere;
  if (!reading.elsewhere) reading.inPlace.add(name);
  const before = reading.open.find(known);
  if (before !== undefined) before.look ||= seen;
  else reading.open.push({ name, source, where: use.where, sets, readBy: use.readBy, look: seen });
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

  /**
   * What a member that only returns an expression returns, read in this component: its code sees no
   * name of the template. One that takes parameters is read only where a call gives them
   * (`returnedObject` of `outlets.ts`).
   */
  const through = (read: string, call: boolean): IrExpr | null => {
    const member = reading.members.returns.get(read);
    if (member === undefined || member.call !== call || member.params !== undefined) return null;
    if (reading.inside.has(read)) return null;
    const returned = parsed(member.expression, parser);
    if (returned === null) return null;
    reading.inside.add(read);
    const made = toExpr(returned, member.expression, reading, { ...use, locals: new Map() });
    reading.inside.delete(read);
    return member.alone && made.kind === 'literal' ? { ...made, member: read } : made;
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

  const name = (node: PropertyRead | SafePropertyRead): IrExpr => {
    const read = node.name;
    const local = localOf(node, use, parser);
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
    // `{ key: value }`, a shorthand key reading the name it spells: its keys and the objects it
    // spreads in the order written, a later one overwriting an earlier. Keys before a spread are an
    // object spread first, so the spread after them may overwrite them.
    if (node instanceof parser.LiteralMap) {
      const spreads: IrExpr[] = [];
      let entries: [string, IrExpr][] = [];
      node.keys.forEach((key, at) => {
        const held = node.values[at];
        if (held === undefined) return;
        if (key.kind === 'property') {
          entries.push([key.key, go(held)]);
          return;
        }
        if (entries.length > 0)
          spreads.push({ kind: 'object', entries: Object.fromEntries(entries) });
        entries = [];
        spreads.push(go(held));
      });
      return {
        kind: 'object',
        ...(entries.length > 0 ? { entries: Object.fromEntries(entries) } : {}),
        ...(spreads.length > 0 ? { spreads } : {}),
      };
    }
    // `[a, ...b]`: a new array, each spread item adding the elements of the list it names.
    if (node instanceof parser.LiteralArray)
      return {
        kind: 'array',
        items: node.expressions.map((item) =>
          item instanceof parser.SpreadElement
            ? { value: go(item.expression), spread: true }
            : { value: go(item), spread: false },
        ),
      };
    // A template's `this` alone is the component's instance.
    if (node instanceof parser.ThisReceiver) return { kind: 'read', from: 'this', name: 'this' };
    // `value | name:arg`: what the transform of the package's pipe of that name returns for them.
    if (node instanceof parser.BindingPipe) {
      const pipe = reading.tools.pipes.get(node.name);
      if (pipe === undefined) return unknown(node);
      reading.pipes.add(pipe);
      const object: IrExpr = { kind: 'read', from: 'pipe', name: pipe };
      const args = [go(node.exp), ...node.args.map(go)];
      return { kind: 'call', callee: { kind: 'member', object, name: 'transform' }, args };
    }
    if (node instanceof parser.ParenthesizedExpression) return go(node.expression);
    if (node instanceof parser.NonNullAssert) return go(node.expression);
    if (node instanceof parser.PropertyRead || node instanceof parser.SafePropertyRead) {
      if (isMath(node.receiver)) return mathOf(node.name, null) ?? unknown(node);
      if (own(node.receiver)) return name(node);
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
      // `$any(x)` is a cast for the check of the template's types: what runs is `x`.
      const [cast] = node.args;
      if (
        callee instanceof parser.PropertyRead &&
        callee.name === '$any' &&
        callee.receiver instanceof parser.ImplicitReceiver &&
        cast !== undefined
      )
        return go(cast);
      if (callee instanceof parser.PropertyRead && isMath(callee.receiver)) {
        const args = node.args.map(go);
        if (!pureMath(callee.name)) return unknown(node);
        return mathOf(callee.name, args) ?? { kind: 'math', member: callee.name, args };
      }
      const [asked, ...more] = node.args;
      // `$has(<name>)`, written by rule 2 for an attribute the element is asked for.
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
        localOf(callee, use, parser) === undefined;
      if (bare) {
        // A signal input is read by a call with no argument.
        if (reading.members.props.get(callee.name) === true)
          return { kind: 'read', from: 'prop', name: callee.name };
        // A state held in a signal is read the same way: its value at rest is known.
        if (reading.members.states.has(callee.name)) return name(callee);
        const returned = through(callee.name, true);
        if (returned !== null) return returned;
      }
      return { kind: 'call', callee: go(callee), args: node.args.map(go) };
    }
    if (node instanceof parser.PrefixNot)
      return { kind: 'unary', op: '!', arg: go(node.expression) };
    if (node instanceof parser.TypeofExpression)
      return { kind: 'unary', op: 'typeof', arg: go(node.expression) };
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
      // `id="{{ a }}-label"` and `${a}-label`: the strings and the values joined. The framework
      // writes a value that is missing as no text between `{{` and `}}`; the script writes its name.
      const inText = node instanceof parser.Interpolation;
      const strings = inText ? node.strings : node.elements.map((element) => element.text);
      const pieces: IrExpr[] = [];
      strings.forEach((piece, index) => {
        if (piece !== '') pieces.push({ kind: 'literal', value: piece });
        const value = node.expressions[index];
        if (value === undefined) return;
        const left = go(value);
        pieces.push(inText ? { kind: 'binary', op: '??', left, right: literal('') } : left);
      });
      const [first, ...rest] = pieces;
      return rest.reduce<IrExpr>(
        (left, right) => ({ kind: 'binary', op: '+', left, right }),
        first ?? { kind: 'literal', value: '' },
      );
    }
    // `a(); b()`: the statements of a handler, in order.
    if (node instanceof parser.Chain) return { kind: 'sequence', steps: node.expressions.map(go) };
    // A pipe the package does not declare, and any other form.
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
  if (!(ast instanceof parser.PropertyRead) || localOf(ast, use, parser) !== undefined) return null;
  const from = ast.receiver;
  if (!(from instanceof parser.ImplicitReceiver || from instanceof parser.ThisReceiver))
    return null;
  reading.wrote.add(ast.name);
  return ast.name;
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
