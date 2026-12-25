// A theme sheet's custom properties as the kit's base: the token file, the map of each token to its
// property, and the page sheet. Pure.

import type { ThemeProperty } from './theme-sheet.ts';
import { type TypedValue, typedValue } from './value-types.ts';

export type ThemeBase = {
  /** A DTCG token file: groups with their `$type`, the tokens under them. */
  tokens: Record<string, Record<string, unknown>>;
  /** Token path with dots -> the custom property it follows; none for a `valueOnly` one. */
  map: Record<string, string>;
  /** What every property of the sheet starts with, up to a dash: `--ui-sys-`. */
  prefix: string;
  count: number;
  /** The page sheet: the body's margin and its font: the sheet's family, else the system's fonts. */
  page: string;
  /** What it names of fonts: the first family of each font stack, and each weight, once each. */
  fonts: { families: string[]; weights: number[] };
};

/** The first word of a custom property, its dashes with it. */
const firstWord = (name: string): string => /^--[^-]*-?/.exec(name)?.[0] ?? '';

/**
 * The start every name shares, cut after its last dash. Up to one name in ten may start with another
 * word: a theme's sheet may set a few properties that are not its own.
 */
function sharedPrefix(names: string[]): string {
  const word = names
    .map(firstWord)
    .find((one, _, all) => all.filter((other) => other === one).length * 10 >= all.length * 9);
  const [first = '', ...others] = names.filter((name) => name.startsWith(word ?? '--'));
  let shared = first;
  for (const name of others) {
    while (!name.startsWith(shared)) shared = shared.slice(0, -1);
  }
  return shared.slice(0, shared.lastIndexOf('-') + 1);
}

function groupOf(name: string, typed: TypedValue): string {
  switch (typed.type) {
    case 'color':
      return 'color';
    case 'fontFamily':
      return 'font';
    case 'fontWeight':
      return 'fontWeight';
    case 'shadow':
      return 'shadow';
    case 'duration':
      return 'duration';
    case 'cubicBezier':
      return 'easing';
    case 'number':
      return 'lineHeight';
    case 'dimension':
      if (name.includes('line-height')) return 'lineHeight';
      if (/font-size|size$|-text-(?:\d*x[sl]|sm|base|md|lg)$/.test(name)) return 'fontSize';
      if (/letter-spacing|tracking/.test(name)) return 'letterSpacing';
      if (/radius|radii|corner/.test(name)) return 'radius';
      return /height|width|sizes?-|blur|breakpoint|container/.test(name) ? 'size' : 'space';
  }
}

/** The page's font when the theme names no family of its own, as an app that uses it sets one. */
const SYSTEM_FONTS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The page sheet: the body's margin and the font variable, or the system's fonts with none. A rule
 * for the body that the package's own code writes wins over it, wherever its sheet stands.
 */
export const pageSheet = (font: string | undefined): string =>
  [
    ':where(body) {',
    '  margin: 0;',
    `  font-family: ${font === undefined ? SYSTEM_FONTS : `var(${font})`};`,
    '}',
    '',
  ].join('\n');

/**
 * The base of a theme sheet's properties: each one whose value is one token value is a token, keyed
 * without the shared prefix and its group's own words, in the group its type and its name give
 * (colour, font, fontWeight, shadow, duration, easing, lineHeight, fontSize, letterSpacing, radius,
 * size, else space).
 */
export function themeBase(properties: ThemeProperty[]): ThemeBase {
  const prefix = sharedPrefix(properties.map((property) => property.name));
  const bare = (name: string): string =>
    name.slice(name.startsWith(prefix) ? prefix.length : '--'.length);
  const names = new Set(properties.map((property) => bare(property.name)));
  const tokens: ThemeBase['tokens'] = {};
  const map: Record<string, string> = {};
  const families = new Map<string, string[]>();
  const firsts = new Set<string>();
  const weights = new Set<number>();
  for (const { name, value, valueOnly } of properties) {
    const typed = typedValue(name, value);
    if (typed === undefined) continue;
    const group = groupOf(name, typed);
    // The path names the group already: `color.ink`, not `color.color-ink`.
    const words = group.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    const whole = bare(name);
    const short = whole.replace(new RegExp(`^${words}s?-`), '');
    tokens[group] ??= { $type: typed.type };
    const key = names.has(short) || short in tokens[group] ? whole : short;
    const own = tokens[group].$type === typed.type ? {} : { $type: typed.type };
    tokens[group][key] = { ...own, $value: typed.value };
    if (!valueOnly) map[`${group}.${key}`] = name;
    if (typed.type === 'fontWeight') weights.add(typed.value);
    if (typed.type === 'fontFamily') {
      firsts.add(typed.value[0] ?? '');
      if (valueOnly) continue;
      const same = typed.value.join(', ');
      families.set(same, [...(families.get(same) ?? []), name]);
    }
  }
  // The font most of the sheet's families share; the first of them in the sheet.
  const [commonest] = [...families.values()].sort((a, b) => b.length - a.length);
  return {
    tokens,
    map,
    prefix,
    // Each group holds its `$type` beside its tokens.
    count: Object.values(tokens).reduce((sum, group) => sum + Object.keys(group).length - 1, 0),
    page: pageSheet(commonest?.[0]),
    fonts: { families: [...firsts].filter(Boolean), weights: [...weights] },
  };
}
