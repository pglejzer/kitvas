// Compares a kit's shadow or easing token with what the browser writes for the system's variable.
// The two texts are never the same string: the browser puts the colour first and writes it as
// `rgba()`, the kit may write it last and in hex. Both are read into numbers.

import {
  parseHex,
  type Rgba,
  sameColor,
  sameText,
  type TokenExpected,
  type TokenVerdict,
  toPx,
} from './token-compare.ts';

/** Splits at the characters `divides` names, outside every pair of parentheses. */
function splitOutside(text: string, divides: (char: string) => boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text.trim()) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (depth === 0 && divides(char)) {
      if (current !== '') parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current !== '') parts.push(current);
  return parts;
}

const FUNCTION_COLOR = /^rgba?\(([^)]*)\)$/i;

function readColor(text: string): Rgba | undefined {
  const hex = parseHex(text);
  if (hex) return hex;
  const inner = FUNCTION_COLOR.exec(text.trim())?.[1];
  if (inner === undefined) return undefined;
  const parts = inner.split(/[\s,/]+/).filter((part) => part !== '');
  if (parts.length < 3 || parts.length > 4) return undefined;
  const [red, green, blue] = parts.slice(0, 3).map(Number);
  const given = parts[3];
  const alpha =
    given === undefined ? 1 : given.endsWith('%') ? Number.parseFloat(given) / 100 : Number(given);
  if (red === undefined || green === undefined || blue === undefined) return undefined;
  if ([red, green, blue, alpha].some((number) => Number.isNaN(number))) return undefined;
  return { red, green, blue, alpha: Math.round(alpha * 255) };
}

type ShadowLayer = { color: Rgba; lengths: number[]; inset: boolean };

function readLayer(text: string): ShadowLayer | undefined {
  let color: Rgba | undefined;
  let inset = false;
  const lengths: number[] = [];
  for (const part of splitOutside(text, (char) => /\s/.test(char))) {
    if (part.toLowerCase() === 'inset') {
      inset = true;
      continue;
    }
    const length = toPx(part);
    if (length !== undefined) {
      lengths.push(length);
      continue;
    }
    color = readColor(part);
    if (color === undefined) return undefined;
  }
  if (color === undefined || lengths.length < 2 || lengths.length > 4) return undefined;
  while (lengths.length < 4) lengths.push(0);
  return { color, lengths, inset };
}

const LENGTH_TOLERANCE = 0.01;

/** Two `box-shadow` texts that give the same layers, whatever order and notation they use. */
export function sameShadow(a: string, b: string): boolean {
  const first = splitOutside(a, (char) => char === ',').map(readLayer);
  const second = splitOutside(b, (char) => char === ',').map(readLayer);
  const known = (layers: (ShadowLayer | undefined)[]): layers is ShadowLayer[] =>
    layers.every((layer) => layer !== undefined);
  // A text this does not read is held as text.
  if (!known(first) || !known(second)) return sameText(a, b);
  return (
    first.length === second.length &&
    first.every((layer, at) => {
      const other = second[at];
      return (
        other !== undefined &&
        layer.inset === other.inset &&
        sameColor(layer.color, other.color) &&
        layer.lengths.every(
          (length, index) => Math.abs(length - (other.lengths[index] ?? 0)) <= LENGTH_TOLERANCE,
        )
      );
    })
  );
}

const KEYWORDS: Record<string, number[]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

const CURVE_TOLERANCE = 0.001;

function readCurve(text: string): number[] | undefined {
  const word = KEYWORDS[text.trim().toLowerCase()];
  if (word) return word;
  const inner = /^cubic-bezier\(([^)]*)\)$/i.exec(text.trim())?.[1];
  if (inner === undefined) return undefined;
  const numbers = inner.split(',').map((part) => Number(part.trim()));
  return numbers.length === 4 && numbers.every((number) => !Number.isNaN(number))
    ? numbers
    : undefined;
}

/**
 * A shadow or easing token held to the browser's value of its variable (`value`, as the browser
 * normalises it; `''` when the variable has none).
 */
export function compareMotion(expected: TokenExpected, value: string): TokenVerdict {
  if (value.trim() === '') return { result: 'unread' };
  const same =
    expected.type === 'shadow' ? sameShadow(expected.css, value) : sameEasing(expected.css, value);
  if (same) return { result: 'same' };
  return { result: 'different', expected: expected.css, actual: value.trim().replace(/\s+/g, ' ') };
}

/** Two easing texts that give the same curve: `cubic-bezier()` or a keyword. */
export function sameEasing(a: string, b: string): boolean {
  const first = readCurve(a);
  const second = readCurve(b);
  if (first === undefined || second === undefined) return sameText(a, b);
  return first.every((number, index) => Math.abs(number - (second[index] ?? 0)) <= CURVE_TOLERANCE);
}
