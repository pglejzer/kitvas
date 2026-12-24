// The value of a custom property as one token value of the kit's token types, or nothing. Pure.

import { hslToSrgb, oklchToSrgb } from '../color-space.ts';
import type { ColorValue, DimensionValue, ShadowLayer } from '../tokens.ts';
import { splitTop } from './theme-sheet.ts';

export type TypedValue =
  | { type: 'color'; value: ColorValue }
  | { type: 'dimension'; value: DimensionValue }
  | { type: 'duration'; value: { value: number; unit: 'ms' | 's' } }
  | { type: 'fontFamily'; value: string[] }
  | { type: 'fontWeight'; value: number }
  | { type: 'number'; value: number }
  | { type: 'shadow'; value: ShadowLayer[] }
  | { type: 'cubicBezier'; value: [number, number, number, number] };

const NUMBER = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)';
const PLAIN_NUMBER = new RegExp(`^${NUMBER}$`);
const LENGTH = new RegExp(`^(${NUMBER})(px|rem)$`);
const DURATION = new RegExp(`^(${NUMBER})(ms|s)$`);
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const CALL = /^([a-z]+)\((.*)\)$/;
const BEZIER = /^cubic-bezier\(([^()]*)\)$/;
const FAMILY_NAME = /^(?:"[^"]+"|'[^']+'|-?[A-Za-z][A-Za-z0-9 _-]*)$/;
/** A CSS-wide keyword: the value leaves the property to the page, it names no font. */
const WIDE_KEYWORD = /^(?:inherit|initial|unset|revert|revert-layer)$/i;
const ZERO: DimensionValue = { value: 0, unit: 'px' };

const number = (text: string): number | undefined =>
  PLAIN_NUMBER.test(text) ? Number(text) : undefined;

/** A number, or a percentage of `whole`. */
function amount(text: string, whole: number): number | undefined {
  if (!text.endsWith('%')) return number(text);
  const percent = number(text.slice(0, -1));
  return percent === undefined ? undefined : (percent / 100) * whole;
}

const percent = (text: string): number | undefined =>
  text.endsWith('%') ? number(text.slice(0, -1)) : undefined;

const degrees = (text: string): number | undefined =>
  number(text.endsWith('deg') ? text.slice(0, -3) : text);

/** Channels and alpha are held to six places inside 0 to 1, as the kit's own colour reads give them. */
const unit = (value: number): number => Math.min(1, Math.max(0, Math.round(value * 1e6) / 1e6));

const srgb = ([red, green, blue]: [number, number, number], alpha: number): ColorValue => ({
  colorSpace: 'srgb',
  components: [unit(red), unit(green), unit(blue)],
  ...(alpha === 1 ? {} : { alpha: unit(alpha) }),
});

function colorCall(name: string, args: string[]): ColorValue | undefined {
  if (name === 'color') {
    // The same channels as `rgb()` with percentages, from 0 to 1.
    const [space, ...parts] = args;
    const [red, green, blue] = parts.slice(0, 3).map((part) => amount(part, 1));
    const alpha = amount(parts[3] ?? '1', 1);
    if (space !== 'srgb' || parts.length > 4 || alpha === undefined) return undefined;
    if (red === undefined || green === undefined || blue === undefined) return undefined;
    return srgb([red, green, blue], alpha);
  }
  const [first = '', second = '', third = '', fourth = '1'] = args;
  const alpha = amount(fourth, 1);
  if (args.length < 3 || args.length > 4 || alpha === undefined) return undefined;
  if (name === 'rgb' || name === 'rgba') {
    const [red, green, blue] = [first, second, third].map((part) => amount(part, 255));
    if (red === undefined || green === undefined || blue === undefined) return undefined;
    return srgb([red / 255, green / 255, blue / 255], alpha);
  }
  if (name === 'hsl' || name === 'hsla') {
    const [hue, saturation, light] = [degrees(first), percent(second), percent(third)];
    if (hue === undefined || saturation === undefined || light === undefined) return undefined;
    const color = hslToSrgb(hue, saturation, light, alpha);
    return srgb(color.components, color.alpha);
  }
  if (name === 'oklch') {
    const [light, chroma] = [amount(first, 1), number(second)];
    const hue = third === 'none' ? 'none' : degrees(third);
    if (light === undefined || chroma === undefined || hue === undefined) return undefined;
    const color = oklchToSrgb(light, chroma, hue, alpha);
    return srgb(color.components, color.alpha);
  }
  return undefined;
}

function colorOf(text: string): ColorValue | undefined {
  if (HEX.test(text)) {
    const digits = text.slice(1);
    const full = digits.length <= 4 ? [...digits].map((digit) => digit + digit).join('') : digits;
    const [red = 0, green = 0, blue = 0, alpha = 255] = (full.match(/../g) ?? []).map((pair) =>
      Number.parseInt(pair, 16),
    );
    return srgb([red / 255, green / 255, blue / 255], alpha / 255);
  }
  const call = CALL.exec(text);
  if (call === null) return undefined;
  const args = splitTop(
    (call[2] ?? '').replace(/[,/]/g, () => ' '),
    /\s/,
  );
  return colorCall(call[1] ?? '', args);
}

function lengthOf(text: string): DimensionValue | undefined {
  const found = LENGTH.exec(text);
  return found === null
    ? undefined
    : { value: Number(found[1]), unit: found[2] === 'rem' ? 'rem' : 'px' };
}

function durationOf(text: string): { value: number; unit: 'ms' | 's' } | undefined {
  const found = DURATION.exec(text);
  return found === null
    ? undefined
    : { value: Number(found[1]), unit: found[2] === 's' ? 's' : 'ms' };
}

function bezierOf(text: string): [number, number, number, number] | undefined {
  const args = splitTop(BEZIER.exec(text)?.[1] ?? '', /,/).map(number);
  const [x1, y1, x2, y2] = args;
  if (args.length !== 4 || x1 === undefined || y1 === undefined) return undefined;
  if (x2 === undefined || y2 === undefined) return undefined;
  return x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1 ? [x1, y1, x2, y2] : undefined;
}

/** One layer: an optional `inset`, two to four lengths (a bare 0 is one) and a colour. */
function layerOf(text: string): ShadowLayer | undefined {
  const words = splitTop(text, /\s/);
  const lengths: DimensionValue[] = [];
  const rest: string[] = [];
  for (const word of words.filter((each) => each !== 'inset')) {
    const length = word === '0' ? ZERO : lengthOf(word);
    if (length === undefined) rest.push(word);
    else lengths.push(length);
  }
  const color = rest.length === 1 ? colorOf(rest[0] ?? '') : undefined;
  const [offsetX, offsetY, blur = ZERO, spread = ZERO] = lengths;
  if (color === undefined || offsetX === undefined || offsetY === undefined || lengths.length > 4) {
    return undefined;
  }
  const inset = words.includes('inset') ? { inset: true } : {};
  return { color, offsetX, offsetY, blur, spread, ...inset };
}

function shadowOf(text: string): ShadowLayer[] | undefined {
  const layers = splitTop(text, /,/).map(layerOf);
  const whole = layers.flatMap((layer) => (layer === undefined ? [] : [layer]));
  return whole.length > 0 && whole.length === layers.length ? whole : undefined;
}

function familyOf(text: string): string[] | undefined {
  const names = splitTop(text, /,/);
  const named = names.every((each) => FAMILY_NAME.test(each) && !WIDE_KEYWORD.test(each));
  if (names.length === 0 || !named) return undefined;
  return names.map((each) => each.replace(/^["']|["']$/g, () => ''));
}

/**
 * The value of the custom property `name` (with its `--`) as a token value, or `undefined` for a
 * value that is not one: a colour (hex, rgb, hsl, oklch or `color(srgb)`, read as sRGB), a single px or rem
 * length, a duration, a cubic-bezier, a shadow list, an integer weight in a name that holds
 * `weight` or `weights`, a line height written as a number, or a font family list in a name that ends in `font` or holds `family` or `fonts`.
 */
export function typedValue(name: string, text: string): TypedValue | undefined {
  const color = colorOf(text);
  if (color !== undefined) return { type: 'color', value: color };
  const dimension = lengthOf(text);
  if (dimension !== undefined) return { type: 'dimension', value: dimension };
  const duration = durationOf(text);
  if (duration !== undefined) return { type: 'duration', value: duration };
  const bezier = bezierOf(text);
  if (bezier !== undefined) return { type: 'cubicBezier', value: bezier };
  const shadow = shadowOf(text);
  if (shadow !== undefined) return { type: 'shadow', value: shadow };
  const words = name.slice(2).split('-');
  if (/^\d+$/.test(text) && words.some((word) => /^weights?$/.test(word))) {
    const weight = Number(text);
    return weight >= 1 && weight <= 1000 ? { type: 'fontWeight', value: weight } : undefined;
  }
  const factor = /line-heights?(?:-|$)/.test(name) ? number(text) : undefined;
  if (factor !== undefined) {
    // More is a count of pixels, and names no unit.
    return factor > 0 && factor <= 4 ? { type: 'number', value: factor } : undefined;
  }
  if (words.at(-1) === 'font' || words.includes('family') || words.includes('fonts')) {
    const family = familyOf(text);
    return family === undefined ? undefined : { type: 'fontFamily', value: family };
  }
  return undefined;
}
