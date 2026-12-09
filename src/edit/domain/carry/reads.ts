// What a subtree reads and where its file binds it (plan 31, FX4: every element can be carried
// out). Each name the subtree reads, and each name what it brings reads in turn, is found where
// JavaScript finds it (`declarationOf` of `../list/scope.ts`): an import, a declaration of the
// module, a statement of the component's body, the component's parameter, or the item of a
// `.map` around it. That is what comes along into the file the subtree lands in (`bring.ts`).
// Only a name nothing can bring is refused: one bound by a callback that is not a `.map` (a
// render prop), a `.map` around the subtree whose item has no `path` of the copy, a prop of a component the file draws
// itself, a name nothing binds that is no global.
// Pure: text in, the needs out; the draft's code is never run.

import type { ArrayView } from '../list/find.ts';
import { aroundOf, itemsAt, type Level } from '../list/nest.ts';
import {
  type Callback,
  charAt,
  closeOf,
  closes,
  openOf,
  type Params,
  type Reader,
  type Region,
  spanOf,
  wordAt,
} from '../list/path.ts';
import { declarationOf, patternNames } from '../list/scope.ts';
import { childrenOf, freeIdentifiers } from '../structure/subtree.ts';
import { indentAt } from '../tsx/format.ts';
import { type ImportName, importNames } from '../tsx/import-edit.ts';
import { codeNames, importStatements } from '../tsx/kit-imports.ts';
import { elementEnd, openingTags } from '../tsx/tsx-reader.ts';
import type { Refusal, Span } from '../types.ts';
import { BROWSER_GLOBALS } from './browser-globals.ts';
import {
  boundOf,
  componentOf,
  declaringAt,
  type Fn,
  fnOf,
  paramText,
  type Statement,
  statementAt,
  statementsIn,
  textOf,
} from './statements.ts';

/** A statement a subtree needs, as its file writes it, from its first token to its last. */
export type Piece = {
  text: string;
  /** Where it starts in its file, and the indent of the line it is written on there. */
  at: number;
  indent: string;
  declares: string[];
  /** `const <pattern> = <value>;`: what a put back reads (`put-back.ts`). */
  bound: { pattern: string; value: string } | null;
};

/** What of the component's first parameter the subtree reads: some of its fields, or all of it. */
export type PropsNeed =
  | { kind: 'fields'; entries: { name: string; text: string }[]; type: string | null }
  | { kind: 'whole'; name: string; text: string };

export type Needs = {
  /**
   * `move`: the subtree leaves its place. With a copy's `path` in a `.map`: `row` when the
   * subtree is the row, or reached from it through only children, the list is a literal of the
   * file and its callback names its item (the copy's entry leaves its array, `row`, and comes
   * along as the item, read or not); else `copy`, as one copy cannot leave alone: nothing leaves.
   */
  mode: 'move' | 'row' | 'copy';
  row: { array: ArrayView; item: number } | null;
  /** Imports as the source writes them, specifiers relative to its file. */
  imports: ImportName[];
  /** Kit components read: the kit import follows use (`kit-imports.ts`). */
  kit: string[];
  /** Module statements, in the source's order. */
  module: Piece[];
  /** Function-body statements: the component's in order, then each list's, outer first. */
  body: Piece[];
  props: PropsNeed | null;
};

/** A `.map` around the subtree, its callback as a function, and what its copy brings. */
type Frame = {
  region: Region;
  callback: Callback;
  fn: Fn;
  statements: Statement[];
  item: Piece | null;
  index: Piece | null;
  body: Piece[];
};

type Context = {
  text: string;
  file: Reader;
  regions: readonly Region[];
  path: readonly number[] | undefined;
  levels: readonly Level[];
  frames: Frame[];
  module: Statement[];
  holder: Statement | undefined;
  component: Fn | null;
  body: Statement[];
  bodySpan: Span | null;
  imports: ImportName[];
  kitNames: ReadonlySet<string>;
  /** The components the draft draws with its own props. */
  drawnWith: readonly string[];
  /** The subtree, and the names it reads as values (types are left out). */
  subtree: Span;
  /** The element the subtree is a place of, or the subtree: what it declares binds. */
  inside: Span;
  free: ReadonlySet<string>;
  queue: Span[];
  taken: Set<string>;
  needs: Needs;
};

const holds = (span: Span, at: number): boolean => span.start <= at && at < span.end;

/** The span of the tokens `[from, to)`. */
const tokenSpan = (reader: Reader, range: Params): Span => spanOf(reader, range.from, range.to - 1);

/** The subtree is the row, or reached from it through elements that hold only it. */
function soleChain(text: string, root: number, at: number): boolean {
  let current = root;
  for (let guard = 0; current !== at && guard < 1_000; guard += 1) {
    const children = childrenOf(text, current) ?? [];
    const [only] = children;
    if (children.length !== 1 || only === undefined || only.kind !== 'element') return false;
    current = only.span.start;
  }
  return current === at;
}

/** The receiver of a `.map` as written (`NAV_LINKS`, `plan.features`, `rows.filter(…)`). */
function receiverOf(reader: Reader, callback: Callback): Params | null {
  let end = callback.dot - 1;
  if (charAt(reader, end) === '?') end -= 1;
  let k = end;
  for (let guard = 0; guard < 1_000; guard += 1) {
    const char = charAt(reader, k);
    const kind = reader.tokens[k]?.kind;
    if (closes(char)) k = openOf(reader, k);
    else if (kind !== 'word' && kind !== 'literal') return null;
    if (k < 0) return null;
    const before = charAt(reader, k - 1);
    // A call's or an index's bracket hangs on what stands right before it.
    const hangs = reader.tokens[k - 1]?.kind === 'word' || closes(before);
    if (before === '.') k -= charAt(reader, k - 2) === '?' ? 3 : 2;
    else if (closes(char) && hangs) k -= 1;
    else return { from: k, to: end + 1 };
  }
  return null;
}

/** Marks `key` taken; the first time, `span` is read for the names it needs in turn. */
function take(context: Context, key: string, span: Span): boolean {
  if (context.taken.has(key)) return false;
  context.taken.add(key);
  context.queue.push(span);
  return true;
}

const pieceOf = (text: string, reader: Reader, statement: Statement): Piece => ({
  text: text.slice(statement.span.start, statement.span.end),
  at: statement.span.start,
  indent: indentAt(text, statement.span.start),
  declares: statement.declares,
  bound: boundOf(reader, statement),
});

function needStatement(
  context: Context,
  reader: Reader,
  statement: Statement,
  into: Piece[],
): Refusal | null {
  // The subtree's own component cannot come into it.
  if (statement === context.holder) return 'scope';
  if (!take(context, `s${statement.span.start}`, statement.span)) return null;
  into.push(pieceOf(context.text, reader, statement));
  return null;
}

/** The statements of the body of the component that holds `at`, read or not (`put-back.ts`). */
export function bodyPieces(text: string, at: number): Piece[] {
  const file = aroundOf(text, at)?.regions[0];
  if (file === undefined) return [];
  const holder = statementAt(statementsIn(file, 0, file.tokens.length), at);
  const block = holder === undefined ? null : (componentOf(file, holder)?.body ?? null);
  if (block === null) return [];
  const statements = statementsIn(file, block.open + 1, block.close);
  return statements.map((statement) => pieceOf(text, file, statement));
}

function needImport(context: Context, name: string): Refusal | null {
  const imported = context.imports.find((one) => one.local === name);
  if (imported === undefined) return 'scope';
  const { needs, kitNames } = context;
  // A kit component under its own name follows use; any other name comes as it is imported.
  const kit = imported.source === '@kit' && !imported.type && imported.imported === name;
  if (kit && kitNames.has(name)) {
    if (!needs.kit.includes(name)) needs.kit.push(name);
  } else if (!needs.imports.includes(imported)) {
    needs.imports.push(imported);
  }
  return null;
}

/**
 * A name the component's first parameter binds: that field of it, or the whole parameter. Only an
 * exported component the draft draws (`drawnWith`: a section, a thing) is given the draft's props;
 * what any other component is given comes from where it is used, so it cannot come along.
 */
function needProp(context: Context, component: Fn, name: string): Refusal | null {
  const { file, holder, drawnWith } = context;
  if (holder === undefined || wordAt(file, holder.first) !== 'export') return 'scope';
  if (!holder.declares.some((declared) => drawnWith.includes(declared))) return 'scope';
  const { params } = component;
  const bound = patternNames(file, params.from, params.to).find((one) => one.name === name);
  const first = paramText(file, params, 0);
  if (bound?.param !== 0 || first === null) return 'scope';
  if (charAt(file, first.from) !== '{') {
    const text = textOf(file, first);
    context.needs.props ??= { kind: 'whole', name, text };
    take(context, 'props', tokenSpan(file, first));
    return context.needs.props.kind === 'whole' ? null : 'scope';
  }
  const close = closeOf(file, first.from);
  if (close < 0) return 'scope';
  const typed = charAt(file, close + 1) === ':' && close + 2 < first.to;
  const type = typed ? textOf(file, { from: close + 2, to: first.to }) : null;
  const props = context.needs.props ?? { kind: 'fields', entries: [], type };
  if (props.kind !== 'fields') return 'scope';
  context.needs.props = props;
  if (typed) take(context, 'type', tokenSpan(file, { from: close + 2, to: first.to }));
  const inside = { from: first.from + 1, to: close };
  for (let index = 0; ; index += 1) {
    const entry = paramText(file, inside, index);
    if (entry === null) return 'scope';
    if (!patternNames(file, entry.from, entry.to).some((one) => one.name === name)) continue;
    if (!props.entries.some((one) => one.name === name)) {
      props.entries.push({ name, text: textOf(file, entry) });
      take(context, `p${index}`, tokenSpan(file, entry));
    }
    return null;
  }
}

/**
 * A name a `.map` callback's parameter binds, for the copy at `path`: the item as its entry's
 * text when the list is a literal of the file (`const item = { … };`), else as the receiver at
 * that place (`const row = rows[2];`); the index as its number.
 */
function needItem(context: Context, index: number, name: string): Refusal | null {
  const frame = context.frames[index];
  const place = context.path?.[index];
  if (frame === undefined || place === undefined) return 'scope';
  const { region, fn, callback } = frame;
  const param = patternNames(region, fn.params.from, fn.params.to).find((one) => one.name === name);
  const written = param === undefined ? null : paramText(region, fn.params, param.param);
  if (param === undefined || written === null || param.param > 1) return 'scope';
  const own = tokenSpan(region, written);
  if (!take(context, `i${index}:${param.param}`, own)) return null;
  const pattern = textOf(region, written);
  const declares = patternNames(region, written.from, written.to).map((one) => one.name);
  if (param.param === 1) {
    const value = String(place);
    const text = `const ${pattern} = ${value};`;
    frame.index = { text, at: own.start, indent: '', declares, bound: { pattern, value } };
    return null;
  }
  const levels = context.levels.slice(0, index + 1);
  const read = itemsAt(levels, context.path?.slice(0, index + 1) ?? []);
  // A literal list without that copy has no item to bring.
  if (typeof read === 'string' && read !== 'list-not-literal') return read;
  const entry = typeof read === 'string' ? null : (read[index]?.item.span ?? null);
  const receiver = entry === null ? receiverOf(region, callback) : null;
  const from = entry ?? (receiver === null ? null : tokenSpan(region, receiver));
  if (from === null) return 'scope';
  const slice = context.text.slice(from.start, from.end);
  const value = entry === null ? `${slice}[${place}]` : slice;
  context.queue.push(from);
  const indent = entry === null ? '' : indentAt(context.text, entry.start);
  const text = `const ${pattern} = ${value};`;
  frame.item = { text, at: from.start, indent, declares, bound: { pattern, value } };
  return null;
}

/** A type, an interface, an enum of the name seen from `at`, in the body or the module. */
function typeDeclaration(context: Context, name: string, at: number): Statement | undefined {
  const { bodySpan } = context;
  const body = bodySpan !== null && holds(bodySpan, at) ? context.body : [];
  return [...body, ...context.module].find((one) => one.declares.includes(name));
}

/** Where the name read at `at` comes from, taken into the needs; a refusal when none brings it. */
function resolve(context: Context, name: string, at: number, own: Span): Refusal | null {
  const found = declarationOf(context.regions, name, at);
  if (found !== null && (holds(own, found.at) || holds(context.inside, found.at))) return null;
  const { needs, component } = context;
  if (found?.binding.kind === 'import') return needImport(context, name);
  if (found?.binding.kind === 'param') {
    if (component !== null && component.start === found.at) {
      return needProp(context, component, name);
    }
    const index = context.frames.findIndex((frame) => frame.fn.start === found.at);
    return index < 0 ? 'scope' : needItem(context, index, name);
  }
  if (found !== null) {
    // The innermost first: a list's callback body, the component's, the module.
    for (const frame of [...context.frames].reverse()) {
      const statement = declaringAt(frame.statements, found.at, name);
      if (statement !== undefined) {
        return needStatement(context, frame.region, statement, frame.body);
      }
    }
    const inBody = declaringAt(context.body, found.at, name);
    if (inBody !== undefined) return needStatement(context, context.file, inBody, needs.body);
    const inModule = declaringAt(context.module, found.at, name);
    if (inModule !== undefined) return needStatement(context, context.file, inModule, needs.module);
    return 'scope';
  }
  const declared = typeDeclaration(context, name, at);
  if (declared !== undefined) {
    if (holds(own, declared.span.start)) return null;
    const into = context.body.includes(declared) ? needs.body : needs.module;
    return needStatement(context, context.file, declared, into);
  }
  if (context.imports.some((one) => one.local === name)) return needImport(context, name);
  if (context.kitNames.has(name)) {
    if (!needs.kit.includes(name)) needs.kit.push(name);
    return null;
  }
  // Nothing binds it: a global, or a type of the language. A value the subtree reads must be one.
  const global = name in globalThis || BROWSER_GLOBALS.has(name);
  if (!holds(context.subtree, at) || !context.free.has(name) || global) return null;
  return context.text.charAt(at - 1) === '<' && /^[A-Z]/.test(name) ? 'unknown-component' : 'scope';
}

/** The first name the first parameter of a list's callback binds: where its copy's entry goes. */
function entryName(frame: Frame | undefined): string | undefined {
  if (frame === undefined) return undefined;
  const { from, to } = frame.fn.params;
  return patternNames(frame.region, from, to).find((one) => one.param === 0)?.name;
}

function framesOf(levels: readonly Level[]): Frame[] | null {
  const frames: Frame[] = [];
  for (const level of levels) {
    const { callback } = level;
    const region = level.regions[level.regions.length - 1];
    const start = region?.tokens[callback.call + 1]?.start;
    if (region === undefined || start === undefined) return null;
    const fn = fnOf(region, start, callback.params, closeOf(region, callback.call));
    if (fn === null) return null;
    const { body } = fn;
    const statements = body === null ? [] : statementsIn(region, body.open + 1, body.close);
    frames.push({ region, callback, fn, statements, item: null, index: null, body: [] });
  }
  return frames;
}

/**
 * The rule of a row: the copy at `path` of the element at `at` leaves with its entry when the list
 * is a literal of the file, its callback names its item, and the element is the root of its
 * innermost list or reached from it through elements that hold only it.
 */
function readRow(
  text: string,
  levels: readonly Level[],
  frames: readonly Frame[],
  at: number,
  path: readonly number[],
): { array: ArrayView; entry: string } | null {
  const inner = levels[levels.length - 1];
  const items = itemsAt(levels, path);
  const array = typeof items === 'string' ? undefined : items[items.length - 1]?.array;
  const entry = entryName(frames[frames.length - 1]);
  if (inner === undefined || array === undefined || entry === undefined) return null;
  return soleChain(text, inner.root, at) ? { array, entry } : null;
}

/** Whether the element at `at` leaves its list as a row when carried out as the copy at `path`. */
export function rowAt(
  text: string,
  levels: readonly Level[],
  at: number,
  path: readonly number[],
): boolean {
  const frames = framesOf(levels);
  if (frames === null || path.length !== levels.length) return false;
  return readRow(text, levels, frames, at, path) !== null;
}

/** The `<` of the innermost element that holds `at` (tags come in source order). */
const ownerOf = (text: string, at: number): number =>
  openingTags(text)
    .filter((tag) => tag < at && elementEnd(text, tag) > at)
    .at(-1) ?? at;

/**
 * What the subtree `span` of `text` reads, and how it leaves (see `Needs`). `path`: the copy's
 * place in each `.map` around it (ADR 0060); only a carry into another file passes one.
 * `drawnWith`: the names of the components the draft draws with its own props. `inside`: the
 * element a `{…}` span is a place of (`literals.ts`): what it declares is bound, as it comes
 * along with it.
 */
export function readNeeds(input: {
  text: string;
  span: Span;
  inside?: Span;
  path: readonly number[] | undefined;
  kitNames: ReadonlySet<string>;
  drawnWith: readonly string[];
}): Needs | { refused: Refusal } {
  const { text, span, path, kitNames, drawnWith } = input;
  // A `{…}` of an element (`literals.ts`) is read in the lists around the innermost element it is
  // in, and what the element it is a place of declares binds.
  const owner = text.charAt(span.start) !== '{' ? span.start : ownerOf(text, span.start);
  const around = aroundOf(text, owner);
  const file = around?.regions[0];
  if (around === null || file === undefined) return { refused: 'not-found' };
  const levels = around.levels ?? [];
  const frames = framesOf(levels);
  if (frames === null) return { refused: 'scope' };
  const inList = path !== undefined && levels.length > 0;
  if (inList && path.length !== levels.length) return { refused: 'not-found' };
  const module = statementsIn(file, 0, file.tokens.length);
  const holder = statementAt(module, span.start);
  const component = holder === undefined ? null : componentOf(file, holder);
  const block = component?.body ?? null;
  const found = inList ? readRow(text, levels, frames, span.start, path) : null;
  const context: Context = {
    text,
    file,
    regions: around.regions,
    path: inList ? path : undefined,
    levels,
    frames,
    module,
    holder,
    component,
    body: block === null ? [] : statementsIn(file, block.open + 1, block.close),
    bodySpan: block === null ? null : tokenSpan(file, { from: block.open, to: block.close + 1 }),
    imports: importNames(importStatements(text)),
    kitNames,
    drawnWith,
    subtree: span,
    inside: input.inside ?? span,
    free: new Set(freeIdentifiers(text, span)),
    queue: [span],
    taken: new Set(),
    needs: {
      mode: !inList ? 'move' : found !== null ? 'row' : 'copy',
      row: found === null ? null : { array: found.array, item: path?.at(-1) ?? 0 },
      imports: [],
      kit: [],
      module: [],
      body: [],
      props: null,
    },
  };
  // A row's entry comes along whether the subtree reads it or not: Put back takes it home.
  if (found !== null) {
    const refused = needItem(context, frames.length - 1, found.entry);
    if (refused !== null) return { refused };
  }
  const names = codeNames(text);
  for (let own = context.queue.shift(); own !== undefined; own = context.queue.shift()) {
    for (const read of names) {
      if (!holds(own, read.at)) continue;
      const refused = resolve(context, read.name, read.at, own);
      if (refused !== null) return { refused };
    }
  }
  const { needs } = context;
  const bySource = (a: Piece, b: Piece): number => a.at - b.at;
  needs.module.sort(bySource);
  needs.body.sort(bySource);
  for (const frame of frames) {
    const own = [frame.item, frame.index].filter((piece): piece is Piece => piece !== null);
    needs.body.push(...own, ...frame.body.sort(bySource));
  }
  return needs;
}
