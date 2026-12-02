// A declaration's object literal read as data, and nothing in it run: objects, arrays, strings,
// numbers and the keywords are values. Any other expression (a name, a member chain, a call, a
// function) is a marker that keeps its text. A spread, a computed key or a method is left out.

/** An expression that is no data, by its text: `i0.ViewEncapsulation.None`, `booleanAttribute`. */
export type Marker = { readonly $ref: string };

export const isMarker = (value: unknown): value is Marker =>
  typeof value === 'object' && value !== null && '$ref' in value && typeof value.$ref === 'string';

/** An object of the read data: a record that is no marker. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && !isMarker(value);

const QUOTES = '"\'`';
const CLOSE: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
const KEYWORDS = new Map<string, unknown>([
  ['true', true],
  ['false', false],
  ['null', null],
  ['undefined', undefined],
]);
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
/** An entry's key: a name or a quoted text, and the colon after it. */
const KEY = /^([\w$]+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*(:)?/;
const ESCAPE = /\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2})|([\s\S]))/gi;
const SIMPLE: Record<string, string> = { n: '\n', r: '\r', t: '\t' };

/** The index of the quote that closes the one at `at`; -1 when none does. */
function quoteEnd(text: string, at: number): number {
  const quote = text.charAt(at);
  for (let i = at + 1; i < text.length; i += 1) {
    const c = text.charAt(i);
    if (c === '\\') i += 1;
    else if (c === quote) return i;
  }
  return -1;
}

/** `text` with each comment outside a string a space; '' when a string or a comment never ends. */
function uncommented(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charAt(i);
    const pair = text.slice(i, i + 2);
    if (QUOTES.includes(c)) {
      const end = quoteEnd(text, i);
      if (end < 0) return '';
      out += text.slice(i, end + 1);
      i = end;
    } else if (pair === '//') {
      const end = text.indexOf('\n', i);
      out += ' ';
      i = end < 0 ? text.length : end;
    } else if (pair === '/*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) return '';
      out += ' ';
      i = end + 1;
    } else out += c;
  }
  return out;
}

/**
 * Where the expression that starts at `from` ends: the `,` or the closing bracket after it, at its
 * own depth, or the end of the text. -1 when its brackets or quotes do not balance.
 */
function endOf(text: string, from: number): number {
  const closers: string[] = [];
  for (let i = from; i < text.length; i += 1) {
    const c = text.charAt(i);
    const close = CLOSE[c];
    if (QUOTES.includes(c)) {
      i = quoteEnd(text, i);
      if (i < 0) return -1;
    } else if (close !== undefined) closers.push(close);
    else if (c === ')' || c === ']' || c === '}') {
      if (closers.length === 0) return i;
      if (closers.pop() !== c) return -1;
    } else if (c === ',' && closers.length === 0) return i;
  }
  return closers.length === 0 ? text.length : -1;
}

/** The items of the object or array that is the whole of `text`, as texts; null when it is none. */
function itemsOf(text: string): string[] | null {
  const items: string[] = [];
  let end = 0;
  do {
    const from = end + 1;
    end = endOf(text, from);
    if (end < 0 || end === text.length) return null;
    items.push(text.slice(from, end));
  } while (text.charAt(end) === ',');
  const closes = end === text.length - 1 && text.charAt(end) === CLOSE[text.charAt(0)];
  return closes ? items : null;
}

/** The value of a string literal that is the whole of `text`; null when it is no plain string. */
function stringOf(text: string): string | null {
  const quote = text.charAt(0);
  if (text.length < 2 || !QUOTES.includes(quote)) return null;
  if (quoteEnd(text, 0) !== text.length - 1) return null;
  const body = text.slice(1, -1);
  // A backtick string with a substitution is code.
  if (quote === '`' && /\$\{/.test(body)) return null;
  const decoded = (
    _all: string,
    braced: string | undefined,
    four: string | undefined,
    two: string | undefined,
    one: string | undefined,
  ): string => {
    const code = braced ?? four ?? two;
    if (code !== undefined) return String.fromCodePoint(Number.parseInt(code, 16));
    return SIMPLE[one ?? ''] ?? one ?? '';
  };
  return body.replace(ESCAPE, decoded);
}

/** One `key: value` entry or a shorthand name; none for a spread, a computed key or a method. */
function entryOf(item: string): [string, unknown][] {
  const text = item.trim();
  const key = KEY.exec(text);
  if (key === null) return [];
  const [whole, token = '', colon] = key;
  const name = stringOf(token) ?? token;
  if (colon !== undefined) return [[name, dataOf(text.slice(whole.length))]];
  return whole === text && /^[\w$]+$/.test(token) ? [[name, { $ref: token }]] : [];
}

/** One expression's text as data, or as a marker of its text. */
function dataOf(item: string): unknown {
  const text = item.trim();
  const first = text.charAt(0);
  const items = first === '{' || first === '[' ? itemsOf(text) : null;
  if (items !== null)
    return first === '{'
      ? Object.fromEntries(items.flatMap(entryOf))
      : items.filter((one) => one.trim() !== '').map(dataOf);
  if (KEYWORDS.has(text)) return KEYWORDS.get(text);
  if (NUMBER.test(text)) return Number(text);
  return stringOf(text) ?? { $ref: text };
}

/** The data of an object literal's text; {} when the text is none or does not balance. */
export function readLiteral(text: string): Record<string, unknown> {
  try {
    const value = dataOf(uncommented(text));
    return isRecord(value) ? value : {};
  } catch {
    // A code point past the last one, or nesting deeper than the stack.
    return {};
  }
}
