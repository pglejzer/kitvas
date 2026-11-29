// The statements of a module or of a function body, what each declares at its top, and the
// function a component is (plan 31, FX4): what a carry reads to find the declaration a name of a
// subtree reads, and where the target takes the ones it brings. Pure, over the tokens of the 4a
// scanner (`tsx-reader.ts`), as `../list/` reads them; it never reads what a statement does.

import {
  arrowParams,
  charAt,
  closeOf,
  closes,
  isArrow,
  opens,
  type Params,
  type Reader,
  wordAt,
} from '../list/path.ts';
import { patternNames } from '../list/scope.ts';
import type { Span } from '../types.ts';

export type Statement = {
  /** From its first token's start to its last token's end (its `;` when it has one). */
  span: Span;
  first: number;
  last: number;
  kind: 'import' | 'return' | 'other';
  /** The names a declaration at its top binds; none for any other statement. */
  declares: string[];
};

/** A function's parameters and its body: a block (`open`, `close`), or `null` for an expression. */
export type Fn = {
  /** Where the function starts, as `declarationOf` gives a parameter's `at`. */
  start: number;
  params: Params;
  body: { open: number; close: number } | null;
};

/** Words a statement starts with when the line before it ends without a semicolon. */
const STARTS = new Set(
  'import export const let var function class type interface enum return if for while switch try throw do async declare abstract'.split(
    ' ',
  ),
);
/** Words that stand before a declaration without being one. */
const MODIFIERS = new Set(['export', 'default', 'declare', 'async', 'abstract']);
/** Declarations and statements that end with their first block. */
const BLOCKS = new Set(
  'function class interface enum namespace if else for while switch try catch finally do'.split(
    ' ',
  ),
);
const NAMED = new Set(['function', 'class', 'interface', 'enum', 'type', 'namespace']);

/** The first token of a statement past `export`, `default` and the like. */
function headOf(reader: Reader, first: number, last: number): number {
  let k = first;
  while (k < last && MODIFIERS.has(wordAt(reader, k))) k += 1;
  return k;
}

/** The names the declaration starting at token `first` binds at its top. */
function declaredBy(reader: Reader, first: number, last: number): string[] {
  const head = headOf(reader, first, last);
  const word = wordAt(reader, head);
  if (word === 'const' || word === 'let' || word === 'var') {
    const name = wordAt(reader, head + 1);
    if (name !== '') return [name];
    const open = charAt(reader, head + 1);
    if (open !== '{' && open !== '[') return [];
    const close = closeOf(reader, head + 1);
    return close < 0 ? [] : patternNames(reader, head + 1, close + 1).map((one) => one.name);
  }
  if (!NAMED.has(word)) return [];
  const name = wordAt(reader, charAt(reader, head + 1) === '*' ? head + 2 : head + 1);
  return name === '' ? [] : [name];
}

function statement(reader: Reader, first: number, last: number): Statement {
  const word = wordAt(reader, first);
  const call = charAt(reader, first + 1) === '(' || charAt(reader, first + 1) === '.';
  const kind = word === 'import' && !call ? 'import' : word === 'return' ? 'return' : 'other';
  const span = { start: reader.tokens[first]?.start ?? 0, end: reader.tokens[last]?.end ?? 0 };
  return { span, first, last, kind, declares: declaredBy(reader, first, last) };
}

/** A new statement starts at token `k`: a line break before it, after a value or a `;`. */
function startsAnew(reader: Reader, k: number): boolean {
  if (!STARTS.has(wordAt(reader, k))) return false;
  const previous = reader.tokens[k - 1];
  const here = reader.tokens[k];
  if (previous === undefined || here === undefined) return false;
  if (!reader.text.slice(previous.end, here.start).includes('\n')) return false;
  if (previous.kind !== 'punct') return true;
  const char = reader.text.charAt(previous.start);
  return char === ';' || char === '}' || char === ')' || char === ']';
}

/** The statements among the tokens `[from, to)`, read at the depth of `from`. */
export function statementsIn(reader: Reader, from: number, to: number): Statement[] {
  const out: Statement[] = [];
  let first = from;
  let depth = 0;
  const flush = (last: number): void => {
    if (last >= first) out.push(statement(reader, first, last));
    first = last + 1;
  };
  for (let k = from; k < to; k += 1) {
    const char = charAt(reader, k);
    if (depth === 0 && k > first && startsAnew(reader, k)) flush(k - 1);
    if (opens(char)) depth += 1;
    else if (closes(char)) {
      depth -= 1;
      const block = BLOCKS.has(wordAt(reader, headOf(reader, first, k)));
      if (depth === 0 && char === '}' && block && charAt(reader, k + 1) !== ';') flush(k);
    } else if (char === ';' && depth === 0) flush(k);
  }
  if (first < to) flush(to - 1);
  return out;
}

/** The statement of `statements` whose span holds the offset `at`. */
export const statementAt = (statements: readonly Statement[], at: number): Statement | undefined =>
  statements.find((one) => one.span.start <= at && at < one.span.end);

/** The statement holding `at` when it declares `name` at its top (not deeper inside it). */
export function declaringAt(
  statements: readonly Statement[],
  at: number,
  name: string,
): Statement | undefined {
  const statement = statementAt(statements, at);
  return statement?.declares.includes(name) ? statement : undefined;
}

/** The body after a function's parameters (which end at token `to`): a block, or an expression. */
function bodyAfter(reader: Reader, to: number, last: number): Fn['body'] | undefined {
  let depth = 0;
  for (let k = to + 1; k <= last; k += 1) {
    const char = charAt(reader, k);
    if (depth === 0 && isArrow(reader, k)) {
      if (charAt(reader, k + 2) !== '{') return null;
      const close = closeOf(reader, k + 2);
      return close < 0 ? undefined : { open: k + 2, close };
    }
    if (depth === 0 && char === '{') {
      const close = closeOf(reader, k);
      return close < 0 ? undefined : { open: k, close };
    }
    if (opens(char)) depth += 1;
    else if (closes(char)) depth -= 1;
  }
  return undefined;
}

/** The function at token `k`, a `function` word or an arrow's `=`, up to token `last`. */
export function functionAt(reader: Reader, k: number, last: number): Fn | null {
  let params: Params | null = null;
  let start = reader.tokens[k]?.start ?? 0;
  if (wordAt(reader, k) === 'function') {
    const paren = charAt(reader, k + 1) === '(' ? k + 1 : k + 2;
    const close = charAt(reader, paren) === '(' ? closeOf(reader, paren) : -1;
    if (close >= 0) params = { from: paren + 1, to: close };
  } else if (isArrow(reader, k)) {
    const made = arrowParams(reader, k);
    if (made !== null) {
      params = made.params;
      start = reader.tokens[made.start]?.start ?? start;
    }
  }
  return params === null ? null : fnOf(reader, start, params, last);
}

/** The function starting at offset `start` whose parameters are `params`, up to token `last`. */
export function fnOf(reader: Reader, start: number, params: Params, last: number): Fn | null {
  // A bare arrow parameter ends right before its `=>`.
  const body = bodyAfter(reader, isArrow(reader, params.to) ? params.to - 1 : params.to, last);
  return body === undefined ? null : { start, params, body };
}

/**
 * The function a module statement makes a component of: `function Name(…) {…}`, or a `const`
 * given an arrow or a `function` (`const Name = (…) => …`). `null` for anything else (a call
 * around it, as `memo(…)` is).
 */
export function componentOf(reader: Reader, holder: Statement): Fn | null {
  const head = headOf(reader, holder.first, holder.last);
  const word = wordAt(reader, head);
  if (word === 'function') return functionAt(reader, head, holder.last);
  if (word !== 'const' && word !== 'let') return null;
  let depth = 0;
  for (let k = head + 1; k <= holder.last; k += 1) {
    const char = charAt(reader, k);
    if (opens(char)) depth += 1;
    else if (closes(char)) depth -= 1;
    else if (depth === 0 && char === '=' && !isArrow(reader, k)) {
      const value = wordAt(reader, k + 1) === 'async' ? k + 2 : k + 1;
      if (wordAt(reader, value) === 'function') return functionAt(reader, value, holder.last);
      for (let at = value; at <= holder.last; at += 1) {
        if (isArrow(reader, at)) return functionAt(reader, at, holder.last);
        // The arrow is the value itself, never one inside a call or an object.
        const inner = charAt(reader, at);
        if (inner === '(' && at === value) {
          at = closeOf(reader, at);
          if (at < 0) return null;
        } else if (opens(inner) || inner === ';' || inner === ',') return null;
      }
      return null;
    }
  }
  return null;
}

/** The parameter `index` of a parameter list as written, with its token range. */
export function paramText(reader: Reader, params: Params, index: number): Params | null {
  let depth = 0;
  let param = 0;
  let from = params.from;
  for (let k = params.from; k <= params.to; k += 1) {
    const char = charAt(reader, k);
    const end = k === params.to || (depth === 0 && char === ',');
    if (end && param === index) return k > from ? { from, to: k } : null;
    if (end) {
      param += 1;
      from = k + 1;
    }
    if (opens(char)) depth += 1;
    else if (closes(char)) depth -= 1;
  }
  return null;
}

/**
 * A `const <pattern> = <value>;` of one declarator: its pattern and its value as written. `null`
 * for any other statement.
 */
export function boundOf(
  reader: Reader,
  statement: Statement,
): { pattern: string; value: string } | null {
  if (wordAt(reader, statement.first) !== 'const') return null;
  const last = charAt(reader, statement.last) === ';' ? statement.last - 1 : statement.last;
  let depth = 0;
  let equals = -1;
  for (let k = statement.first + 1; k <= last; k += 1) {
    const char = charAt(reader, k);
    if (opens(char)) depth += 1;
    else if (closes(char)) depth -= 1;
    else if (depth === 0 && char === ',') return null;
    else if (depth === 0 && char === '=' && equals < 0 && !isArrow(reader, k)) equals = k;
  }
  if (equals < 0 || equals === last) return null;
  return {
    pattern: textOf(reader, { from: statement.first + 1, to: equals }),
    value: textOf(reader, { from: equals + 1, to: last + 1 }),
  };
}

/** The text of the tokens `[from, to)`. */
export const textOf = (reader: Reader, range: Params): string =>
  reader.text.slice(
    reader.tokens[range.from]?.start ?? 0,
    reader.tokens[range.to - 1]?.end ?? reader.tokens[range.from]?.start ?? 0,
  );
