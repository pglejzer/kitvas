// A declaration's object literal read as data, and nothing in it run: objects, arrays, strings,
// numbers and the keywords are values. Any other expression (a name, a member chain, a call, a
// function) is a marker that keeps its text. A spread, a computed key or a method is left out.

import { QUOTES, quoteEnd, stringOf } from '../../string-literal.ts';
import { balancedAt, pattern } from './members.ts';

/** An expression that is no data, by its text: `i0.ViewEncapsulation.None`, `booleanAttribute`. */
export type Marker = { readonly $ref: string };

export const isMarker = (value: unknown): value is Marker =>
  typeof value === 'object' && value !== null && '$ref' in value && typeof value.$ref === 'string';

/** An object of the read data: a record that is no marker. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && !isMarker(value);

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

/** A declaring call in a module's text: where it starts, and its object literal read. */
export type Call = { at: number; data: Record<string, unknown> };

/** Each call of `call` (`ɵɵngDeclareFactory(`) in a module's text, in order. */
export const callsOf = (text: string, call: string): Call[] =>
  [...text.matchAll(new RegExp(pattern(call), 'g'))].map(({ index: at }) => ({
    at,
    data: readLiteral(balancedAt(text, text.indexOf('{', at))),
  }));

/** The class a declaring call is of: its `type`, or nothing. */
export const typeOf = ({ data }: Call): string => (isMarker(data.type) ? data.type.$ref : '');

/**
 * The transform the field `name` of a class body gives the signal input it makes, by its text
 * (`name = input(…, { transform: booleanAttribute })`); '' when it gives none.
 */
export function signalTransform(body: string, name: string): string {
  const field = new RegExp(`^ {2}${pattern(name)} = input(?:\\.required)?\\([^{\\n]*\\{`, 'm').exec(
    body,
  );
  if (field === null) return '';
  const options = balancedAt(body, field.index + field[0].length - 1);
  return /\btransform: ([\w$.]+)/.exec(options)?.[1] ?? '';
}
