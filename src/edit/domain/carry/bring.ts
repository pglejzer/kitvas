// What a subtree's names bring into the file it lands in (plan 31, FX4): the imports, the module
// statements, the function-body statements and the parameter fields `reads.ts` found in its own
// file. What the target binds alike already is not written again; what it binds to something
// else is a conflict (`scope`), never a guess. Each piece is written once, above the subtree:
// imports after the target's own, module statements before the statement of the function that
// holds the subtree (after what the target declares before it, which they may read), body
// statements before the statement of its body that holds the subtree, fields into its parameter.
// In a thing's file the module statements from the first that holds JSX on go after that function
// instead, in the same order, so the thing's root stays the file's first element (C2): a function
// declaration is hoisted and a module const is set before any render.
// Pure: text in, text out, in the target's line endings.

import { aroundOf } from '../list/nest.ts';
import { charAt, closeOf, type Reader, type Region, spanOf, wordAt } from '../list/path.ts';
import { declarationOf } from '../list/scope.ts';
import {
  indentAt,
  lineStartOf,
  newlineOf,
  reindent,
  startsLine,
  withNewline,
} from '../tsx/format.ts';
import { type ImportName, importNames, withImports } from '../tsx/import-edit.ts';
import { importStatements } from '../tsx/kit-imports.ts';
import { openingTags } from '../tsx/tsx-reader.ts';
import type { OffsetMap, Refusal, Span } from '../types.ts';
import type { Needs, Piece, PropsNeed } from './reads.ts';
import {
  componentOf,
  declaringAt,
  type Fn,
  paramText,
  type Statement,
  statementAt,
  statementsIn,
  textOf,
} from './statements.ts';

/** The file a subtree lands in, read at the subtree's `<`. */
type Target = {
  text: string;
  at: number;
  file: Reader;
  regions: readonly Region[];
  module: Statement[];
  component: Fn | null;
  /** The component is exported: the draft's props are what it is drawn with. */
  exported: boolean;
  body: Statement[];
  bodySpan: Span | null;
  imports: ImportName[];
};

/** What binds a name where the subtree lands; `null`: nothing does. */
type Bound =
  | { kind: 'import'; name: ImportName }
  | { kind: 'statement'; statement: Statement; body: boolean }
  | { kind: 'prop' }
  | { kind: 'other' }
  | null;

export type Brought = { text: string; moved: OffsetMap };

/** Two statements alike: the same text whatever its line endings and indentation. */
export const canonical = (text: string): string => text.replace(/\s+/g, ' ').trim();

const compose =
  (first: OffsetMap, next: OffsetMap): OffsetMap =>
  (old) => {
    const mid = first(old);
    return mid === null ? null : next(mid);
  };

const chain = (edit: Brought, next: Brought): Brought => ({
  text: next.text,
  moved: compose(edit.moved, next.moved),
});

/** `inserted` put in at `at`: an offset at `at` or after it moves on by its length. */
function insertAt(edit: Brought, at: number, inserted: string): Brought {
  const { text } = edit;
  const moved: OffsetMap = (old) => (old < at ? old : old + inserted.length);
  return chain(edit, { text: text.slice(0, at) + inserted + text.slice(at), moved });
}

const folderOf = (file: string): string[] => file.split('/').slice(0, -1);

/** A relative specifier of the file `from` as the file `to` writes it; others stay as written. */
export function relocate(specifier: string, from: string, to: string): string {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return specifier;
  const path: string[] = [];
  for (const part of [...folderOf(from), ...specifier.split('/')]) {
    if (part === '..') path.pop();
    else if (part !== '.' && part !== '') path.push(part);
  }
  const base = folderOf(to);
  let common = 0;
  while (common < base.length && common < path.length - 1 && base[common] === path[common]) {
    common += 1;
  }
  const up = base.length - common;
  const rest = path.slice(common).join('/');
  return up === 0 ? `./${rest}` : `${'../'.repeat(up)}${rest}`;
}

function readTarget(text: string, at: number): Target | null {
  const around = aroundOf(text, at);
  const file = around?.regions[0];
  if (around === null || file === undefined) return null;
  const module = statementsIn(file, 0, file.tokens.length);
  const holder = statementAt(module, at);
  const component = holder === undefined ? null : componentOf(file, holder);
  const block = component?.body ?? null;
  return {
    text,
    at,
    file,
    regions: around.regions,
    module,
    component,
    exported: holder !== undefined && wordAt(file, holder.first) === 'export',
    body: block === null ? [] : statementsIn(file, block.open + 1, block.close),
    bodySpan: block === null ? null : spanOf(file, block.open, block.close),
    imports: importNames(importStatements(text)),
  };
}

function boundAt(target: Target, name: string): Bound {
  const found = declarationOf(target.regions, name, target.at);
  const imported = target.imports.find((one) => one.local === name);
  if (found?.binding.kind === 'import') {
    return imported === undefined ? { kind: 'other' } : { kind: 'import', name: imported };
  }
  if (found?.binding.kind === 'param') {
    return target.component?.start === found.at ? { kind: 'prop' } : { kind: 'other' };
  }
  if (found !== null) {
    const inBody = declaringAt(target.body, found.at, name);
    if (inBody !== undefined) return { kind: 'statement', statement: inBody, body: true };
    const inModule = declaringAt(target.module, found.at, name);
    return inModule === undefined
      ? { kind: 'other' }
      : { kind: 'statement', statement: inModule, body: false };
  }
  // No value binds it: a type, an interface, an enum, or a type import.
  const { bodySpan, at } = target;
  const inside = bodySpan !== null && bodySpan.start <= at && at < bodySpan.end;
  const typed = (inside ? target.body : []).find((one) => one.declares.includes(name));
  if (typed !== undefined) return { kind: 'statement', statement: typed, body: true };
  const declared = target.module.find((one) => one.declares.includes(name));
  if (declared !== undefined) return { kind: 'statement', statement: declared, body: false };
  return imported === undefined ? null : { kind: 'import', name: imported };
}

/** The pieces the target lacks; `null` when it binds one of their names to something else. */
function missing(target: Target, pieces: readonly Piece[], body: boolean): Piece[] | null {
  const out: Piece[] = [];
  for (const piece of pieces) {
    const bound = piece.declares.map((name) => boundAt(target, name));
    if (bound.every((one) => one === null)) {
      out.push(piece);
      continue;
    }
    const alike = bound.every((one) => {
      if (one?.kind !== 'statement' || one.body !== body) return false;
      const { start, end } = one.statement.span;
      return canonical(target.text.slice(start, end)) === canonical(piece.text);
    });
    if (!alike) return null;
  }
  return out;
}

/** The fields the target's parameter lacks; `null` when something else binds one of them. */
function missingProps(target: Target, props: PropsNeed): string[] | null {
  const names = props.kind === 'whole' ? [props.name] : props.entries.map((entry) => entry.name);
  const out: string[] = [];
  for (const name of names) {
    const bound = boundAt(target, name);
    if (bound === null) out.push(name);
    else if (bound.kind !== 'prop') return null;
  }
  return out;
}

/** The body statements, each on a line of its own before the statement that holds the subtree. */
function writeBody(target: Target, edit: Brought, pieces: readonly Piece[]): Brought | null {
  if (pieces.length === 0) return edit;
  const holder = statementAt(target.body, target.at);
  if (holder === undefined) return null;
  const { text } = target;
  const eol = newlineOf(text);
  const indent = indentAt(text, holder.span.start);
  const lines = pieces.map((piece) => withNewline(reindent(piece.text, piece.indent, indent), eol));
  if (!startsLine(text, holder.span.start)) {
    return insertAt(edit, holder.span.start, lines.map((line) => `${line} `).join(''));
  }
  const written = lines.map((line) => `${indent}${line}${eol}`).join('');
  return insertAt(edit, lineStartOf(text, holder.span.start), written);
}

/** The fields into the function's parameter: a new one in `()`, or more in its `{ … }`. */
function writeProps(
  target: Target,
  edit: Brought,
  props: PropsNeed | null,
  names: readonly string[],
): Brought | null {
  if (props === null || names.length === 0) return edit;
  const { component, file } = target;
  if (component === null || !target.exported) return null;
  const { params } = component;
  const entries =
    props.kind === 'fields'
      ? props.entries.filter((entry) => names.includes(entry.name)).map((entry) => entry.text)
      : [];
  const typed = props.kind === 'fields' && props.type !== null ? `: ${props.type}` : '';
  if (params.from === params.to) {
    const open = file.tokens[params.from - 1];
    if (open === undefined || charAt(file, params.from - 1) !== '(') return null;
    const written = props.kind === 'whole' ? props.text : `{ ${entries.join(', ')} }${typed}`;
    return insertAt(edit, open.end, written);
  }
  const first = paramText(file, params, 0);
  if (props.kind !== 'fields' || first === null || charAt(file, first.from) !== '{') return null;
  const close = closeOf(file, first.from);
  if (close < 0 || close >= first.to) return null;
  const hasType = charAt(file, close + 1) === ':' && close + 2 < first.to;
  const type = hasType ? textOf(file, { from: close + 2, to: first.to }) : null;
  if (canonical(type ?? '') !== canonical(props.type ?? '')) return null;
  const last = file.tokens[close - 1];
  if (last === undefined) return null;
  if (close === first.from + 1) return insertAt(edit, last.end, ` ${entries.join(', ')} `);
  const trailing = charAt(file, close - 1) === ',';
  return insertAt(edit, last.end, trailing ? ` ${entries.join(', ')},` : `, ${entries.join(', ')}`);
}

/**
 * The module statements with a blank line between them, before the statement that holds the
 * subtree, or right after it (`after`).
 */
function writeModule(
  target: Target,
  edit: Brought,
  pieces: readonly Piece[],
  after: boolean,
): Brought | null {
  if (pieces.length === 0) return edit;
  const holder = statementAt(target.module, target.at);
  if (holder === undefined) return null;
  const { text } = target;
  const eol = newlineOf(text);
  const written = pieces
    .map((piece) => withNewline(reindent(piece.text, piece.indent, ''), eol))
    .join(eol + eol);
  return after
    ? insertAt(edit, holder.span.end, `${eol}${eol}${written}`)
    : insertAt(edit, lineStartOf(text, holder.span.start), `${written}${eol}${eol}`);
}

/**
 * The target `text`, whose subtree starts at `at`, with what `needs` names and it lacks; `from`
 * and `to` are the two files, for a relative import; `thing`: `to` is a thing's file. `scope` when
 * it binds one of those names to something else, or has no place for what must come (a body to a
 * function without a block).
 */
export function bringInto(input: {
  text: string;
  at: number;
  needs: Needs;
  from: string;
  to: string;
  thing: boolean;
}): Brought | { refused: Refusal } {
  const { text, at, needs, from, to, thing } = input;
  const target = readTarget(text, at);
  if (target === null) return { refused: 'not-found' };
  const scope = { refused: 'scope' } as const;
  for (const name of needs.kit) {
    const bound = boundAt(target, name);
    const kit = bound?.kind === 'import' && bound.name.source === '@kit';
    if (bound !== null && !(kit && bound.name.imported === name)) return scope;
  }
  const imports: ImportName[] = [];
  for (const wanted of needs.imports) {
    const source = relocate(wanted.source, from, to);
    const bound = boundAt(target, wanted.local);
    if (bound === null) imports.push({ ...wanted, source });
    else if (bound.kind !== 'import' || bound.name.source !== source) return scope;
    else if (bound.name.imported !== wanted.imported) return scope;
  }
  const module = missing(target, needs.module, false);
  const body = missing(target, needs.body, true);
  const props = needs.props === null ? [] : missingProps(target, needs.props);
  if (module === null || body === null || props === null) return scope;
  // A thing's root is its file's first element (C2): what draws an element goes after it.
  const jsx = thing ? module.findIndex((piece) => openingTags(piece.text).length > 0) : -1;
  const above = jsx < 0 ? module : module.slice(0, jsx);
  const below = jsx < 0 ? [] : module.slice(jsx);
  // From the bottom up, so each place read in the text as it came is still where it was.
  const start: Brought = { text, moved: (old) => old };
  const withAfter = writeModule(target, start, below, true);
  const withBody = withAfter === null ? null : writeBody(target, withAfter, body);
  const withProps = withBody === null ? null : writeProps(target, withBody, needs.props, props);
  const withModule = withProps === null ? null : writeModule(target, withProps, above, false);
  if (withModule === null) return scope;
  if (imports.length === 0) return withModule;
  const statements = importStatements(withModule.text);
  return chain(withModule, withImports(withModule.text, statements, imports));
}
