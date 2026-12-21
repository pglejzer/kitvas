// The colours a style sheet writes, each with the rule it stands in, its role and its place in the
// text. Pure. One walk over the text: strings, comments, `url()` contents and escaped characters
// are read whole, so nothing inside them opens a block or is a colour. Broken CSS never throws.

import { NAMED_COLORS, parseColour } from '../../../shared/index.ts';
import { splitTop } from '../base/theme-sheet.ts';
import { typedValue } from '../base/value-types.ts';

/** What a colour paints, or the custom property whose value it is. */
export type SwapRole = 'ground' | 'text' | 'line' | 'shadow' | `--${string}`;

export type CssColor = {
  /** The rule's whole selector, a nested rule's with its parents'; `@keyframes <name>` in one. */
  selector: string;
  property: string;
  role: SwapRole;
  /** `#rrggbb` or `#rrggbbaa`; `undefined` for a literal kitvas cannot read. */
  color: string | undefined;
  literal: string;
  start: number;
  end: number;
};

type Literal = Pick<CssColor, 'color' | 'literal' | 'start' | 'end'>;

/** A comment, a string, an unquoted `url()`, a word (a hash too), or a mark of the structure. */
const TOKEN =
  /\/\*[\s\S]*?(?:\*\/|$)|"[^"\\\n]*(?:\\[\s\S][^"\\\n]*)*"?|'[^'\\\n]*(?:\\[\s\S][^'\\\n]*)*'?|url\(\s*(?!["'\s])[^)\\]*(?:\\[\s\S][^)\\]*)*\)?|#?(?:[\w\u0080-\uffff-]|\\[\s\S])+|[{}:;]/gi;
const COMMENT = /\/\*[\s\S]*?\*\//g;
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNCTION = /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)$/i;
/** At-rules whose descriptors take no `var()`. */
const FIXED = /^@(?:font-face|property|page|counter-style|font-palette-values)\b/i;
const KEYFRAMES = /^@(?:-\w+-)?keyframes\b/i;

/** Properties whose words are names the author chose: `animation: red 1s`. */
const NAMES =
  /^(?:animation|container|counter|font|grid|transition|view-transition|will-change)(?:-|$)/;
const ROLES: readonly [RegExp, SwapRole][] = [
  [/^(?:box-shadow|text-shadow|filter)$/, 'shadow'],
  [/^(?:border|outline|column-rule)(?:-|$)/, 'line'],
  [
    /^(?:color|fill|stroke|caret-color|text-decoration(?:-.+)?|text-fill-color|accent-color)$/,
    'text',
  ],
];

const hexPair = (part: number): string => Math.round(part).toString(16).padStart(2, '0');

/** A colour as `#rrggbb`, or `#rrggbbaa` when it is not opaque; `undefined` for any other text. */
export function colorKey(text: string): string | undefined {
  const name = text.trim().toLowerCase();
  const literal = NAMED_COLORS.get(name) ?? name;
  const rgba = parseColour(literal);
  let channels = rgba === null ? undefined : [rgba.r, rgba.g, rgba.b, rgba.a * 255];
  if (channels === undefined) {
    const typed = typedValue('', literal);
    if (typed?.type !== 'color') return undefined;
    channels = [...typed.value.components, typed.value.alpha ?? 1].map((part) => part * 255);
  }
  return `#${channels.map(hexPair).join('')}`.replace(/^(#.{6})ff$/, (_, opaque: string) => opaque);
}

const plain = (text: string): string =>
  text
    .replace(COMMENT, () => ' ')
    .replace(/\s+/g, () => ' ')
    .trim();

/** The role of a declaration's property; `undefined` when its value holds no colour. */
function roleOf(property: string): SwapRole | undefined {
  if (property.startsWith('--')) return `--${property.slice(2)}`;
  if (!/^[\w-]+$/.test(property)) return undefined;
  const name = property.toLowerCase().replace(/^-[a-z]+-/, () => '');
  if (NAMES.test(name)) return undefined;
  return ROLES.find(([names]) => names.test(name))?.[1] ?? 'ground';
}

/**
 * The selector of the block `prelude` opens inside the one of `parent`: `''` outside any rule,
 * `undefined` for a block whose colours are left alone.
 */
function blockOf(parent: string | undefined, prelude: string): string | undefined {
  if (parent === undefined || FIXED.test(prelude)) return undefined;
  if (KEYFRAMES.test(prelude)) return prelude;
  if (prelude.startsWith('@') || parent.startsWith('@')) return parent;
  if (parent === '') return prelude;
  const outer = parent.includes(',') ? `:is(${parent})` : parent;
  return splitTop(prelude, /,/)
    .map((one) => (one.includes('&') ? one.replace(/&/g, () => outer) : `${outer} ${one}`))
    .join(', ');
}

/** Where the call whose `(` is at `open` ends; `undefined` when its declaration ends first. */
function callEnd(css: string, open: number): number | undefined {
  let depth = 0;
  for (let at = open; at < css.length; at += 1) {
    const char = css.charAt(at);
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (char === ';' || char === '{' || char === '}') return undefined;
    if (depth === 0) return at + 1;
  }
  return undefined;
}

/** The colour the word at `start` writes, or begins as a call. */
function literalAt(css: string, start: number, word: string): Literal | undefined {
  let end: number | undefined = start + word.length;
  if (FUNCTION.test(word) && css.charAt(end) === '(') end = callEnd(css, end);
  else if (!HEX.test(word) && !NAMED_COLORS.has(word.toLowerCase())) return undefined;
  if (end === undefined) return undefined;
  const literal = css.slice(start, end);
  return { color: colorKey(literal), literal, start, end };
}

/** Every colour the declarations of `css` write, in the order of the text. */
export function cssColors(css: string): CssColor[] {
  const found: CssColor[] = [];
  const blocks: (string | undefined)[] = [''];
  // The statement being read: where it starts, its first colon and the colours after it. Only its
  // end tells a declaration (`;`, `}`) from a selector (`{`).
  let from = 0;
  let colon = -1;
  let held: Literal[] = [];
  let past = 0;
  const declare = (): void => {
    const selector = blocks.at(-1);
    if (!selector || held.length === 0) return;
    const property = plain(css.slice(from, colon));
    const role = roleOf(property);
    if (role === undefined) return;
    for (const one of held) found.push({ selector, property, role, ...one });
  };

  for (const token of css.matchAll(TOKEN)) {
    const text = token[0];
    const at = token.index;
    if (at < past) continue; // inside the last colour
    if (text === ':') {
      if (colon === -1) colon = at;
      continue;
    }
    if (text !== '{' && text !== '}' && text !== ';') {
      const literal = colon === -1 ? undefined : literalAt(css, at, text);
      if (literal !== undefined) {
        held.push(literal);
        past = literal.end;
      }
      continue;
    }
    if (text === '{') blocks.push(blockOf(blocks.at(-1), plain(css.slice(from, at))));
    else declare();
    if (text === '}' && blocks.length > 1) blocks.pop();
    from = at + 1;
    colon = -1;
    held = [];
  }
  declare();
  return found;
}
