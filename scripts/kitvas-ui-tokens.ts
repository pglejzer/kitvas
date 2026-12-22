// Generates the kitvas UI kit's token files, its style partial of locals and its icon paths from
// the studio's own values (src/studio/theme, src/studio/pages/icons); the icon paths also hold the
// kit's product icons (kitvas-ui-icons.ts). Run it with
// `npm run kit-ui-tokens`; a guard test fails when the files on disk are stale (plan 27).

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLUGIN_ROOT } from '../src/shared/env/paths.ts';
import { ICONS } from '../src/studio/pages/icons/paths.ts';
import { rgbOf } from '../src/studio/theme/contrast.ts';
import { inverseColors } from '../src/studio/theme/theme-css.ts';
import {
  ACCENT_COLORS,
  ACCENTS,
  type Accent,
  ON_SELECT,
  ON_TONE,
  PAGE_GROUND,
  SCALES,
  SOFT_ALPHA,
  THEME_COLORS,
  THEME_SHADOWS,
  THEME_TINTS,
  type Theme,
} from '../src/studio/theme/tokens.ts';
import { PRODUCT_ICONS } from './kitvas-ui-icons.ts';

/** A generated file: its path from the repo root, with "/", and its text. */
export type GeneratedFile = { path: string; text: string };

const KIT = 'kits/kitvas-ui';

/** The command that writes the files, named in each generated header. */
const COMMAND = 'npm run kit-ui-tokens';

/** Colours of the kit's own, by token name, laid over a theme's. */
type OwnColors = { color: Record<string, string>; inverse: Record<string, string> };

/** The greys of the dark theme as fir green, each about as light as its grey. */
const FIR = {
  canvas: '#05130c',
  panel: '#0d2319',
  raised: '#143024',
  raisedStrong: '#17372a',
  pressed: '#1a3e2e',
  pop: '#122e22',
  line: '#163527',
  lineStrong: '#275340',
};

const RED = { accent: '#b8202c', onAccent: '#ffffff' };

/** The festive pair: red for what is pressed, fir green for the dark grounds, gold on the green. */
const FESTIVE: Record<Theme, OwnColors> = {
  light: {
    color: { ...RED, canvas: '#fbf6ee', select: '#c4222f' },
    inverse: {
      canvas: '#0d241a',
      panel: '#193a2c',
      raised: '#1c3f30',
      raisedStrong: '#25503d',
      pressed: '#2d5f49',
      line: '#224b3a',
      accent: '#f4c244',
      onAccent: '#231600',
    },
  },
  dark: {
    color: { ...FIR, accent: '#f4504a', onAccent: '#1f0605', select: '#c4222f' },
    inverse: { ...RED, canvas: '#fbf6ee' },
  },
};

/** The kit's themes, in order: each is a theme of the studio with one accent; the festive pair has colours of its own. */
const THEME_TABLE: readonly { id: string; theme: Theme; accent: Accent; own?: OwnColors }[] = [
  { id: 'light', theme: 'light', accent: 'copper' },
  { id: 'dark', theme: 'dark', accent: 'copper' },
  ...ACCENTS.filter((accent) => accent !== 'copper').flatMap((accent) =>
    (['light', 'dark'] as const).map((theme) => ({ id: `${theme}-${accent}`, theme, accent })),
  ),
  { id: 'light-festive', theme: 'light', accent: 'copper', own: FESTIVE.light },
  { id: 'dark-festive', theme: 'dark', accent: 'copper', own: FESTIVE.dark },
];

/** The ids of the themes drawn with the studio's dark colours. */
export const DARK_THEMES: readonly string[] = THEME_TABLE.filter(
  (entry) => entry.theme === 'dark',
).map((entry) => entry.id);

/**
 * The kit's own steps: values the studio does not have, added so a product page or a touch screen
 * can be built on the kit. They are not the studio's. A colour is never added here: the kit's own
 * are its light page ground, the gold of a rating's stars and the festive themes.
 */
export const ADDED = {
  space: {
    '40': '40px',
    '48': '48px',
    '64': '64px',
    '96': '96px',
    '128': '128px',
    '160': '160px',
  },
  radius: { xl: '24px', '2xl': '40px' },
  'font-size': {
    '3xl': '32px',
    '4xl': '40px',
    '5xl': '48px',
    '6xl': '64px',
    '7xl': '80px',
    '8xl': '96px',
    '9xl': '128px',
  },
  'font-weight': { heavy: '700' },
  'line-height': { display: '1.05' },
  motion: { reveal: '720ms', drift: '1400ms' },
  ease: { emphasis: 'cubic-bezier(0.16, 1, 0.3, 1)', 'in-out': 'cubic-bezier(0.65, 0, 0.35, 1)' },
  size: {
    controlMd: '36px',
    controlLg: '44px',
    controlXl: '56px',
    measure: '448px',
    dialog: '640px',
    page: '1440px',
    pageWide: '1920px',
  },
} as const satisfies Record<string, Record<string, string>>;

/** The page ground of the kit's light themes: the studio's own page ground, near white. */
export const LIGHT_CANVAS = PAGE_GROUND.light;

/** The filled stars of a rating. */
const GOLD: Record<Theme, string> = { light: '#f2b01e', dark: '#f4c244' };

/** The text on a gold fill, the same in every theme. */
const ON_GOLD = '#1d2025';

/** The token type of each scale group of the studio. */
const SCALE_TYPES = {
  space: 'dimension',
  radius: 'dimension',
  font: 'fontFamily',
  'font-size': 'dimension',
  'font-weight': 'fontWeight',
  'line-height': 'number',
  motion: 'duration',
  ease: 'cubicBezier',
  size: 'dimension',
} as const;

/** The token groups: a `$type` and the `$value` of each token by name (an alias is a string). */
type Sheet = Record<string, { type: string; tokens: Record<string, unknown> }>;

const camel = (name: string): string =>
  name.replace(/-([a-z0-9])/g, (_, char: string) => char.toUpperCase());
const round = (n: number): number => Math.round(n * 1000) / 1000;

function color(hex: string, alpha?: number): unknown {
  const rgb = rgbOf(hex);
  if (rgb === null) throw new Error(`not a #rrggbb colour: ${hex}`);
  const components = rgb.map((channel) => round(channel / 255));
  return alpha === undefined
    ? { colorSpace: 'srgb', components }
    : { colorSpace: 'srgb', components, alpha: round(alpha) };
}

function measure(text: string, unit: 'px' | 'ms'): unknown {
  const match = new RegExp(`^(-?\\d+(?:\\.\\d+)?)${unit}$`).exec(text);
  if (match?.[1] === undefined) throw new Error(`not a value in ${unit}: ${text}`);
  return { value: Number(match[1]), unit };
}

function scaleValue(type: (typeof SCALE_TYPES)[keyof typeof SCALE_TYPES], text: string): unknown {
  if (type === 'dimension') return measure(text, 'px');
  if (type === 'duration') return measure(text, 'ms');
  if (type === 'cubicBezier') {
    const points = /^cubic-bezier\(([^)]*)\)$/.exec(text)?.[1]?.split(',').map(Number) ?? [];
    if (points.length !== 4) throw new Error(`not a cubic-bezier: ${text}`);
    return points;
  }
  if (type === 'fontFamily') {
    return text.split(',').map((part) => part.trim().replace(/^"|"$/g, ''));
  }
  return Number(text);
}

/** The colour groups of a theme with an accent. */
function colorSheet(theme: Theme, accent: Accent, own?: OwnColors): Sheet {
  const colors = THEME_COLORS[theme];
  const soft = SOFT_ALPHA[theme];
  const here = ACCENT_COLORS[accent][theme];
  const other = theme === 'dark' ? 'light' : 'dark';
  const there = ACCENT_COLORS[accent][other];
  const tokens: Record<string, unknown> = {};
  for (const [name, hex] of Object.entries(colors)) tokens[camel(name)] = color(hex);
  if (theme === 'light') tokens.canvas = color(LIGHT_CANVAS);
  for (const tone of ['fix', 'review', 'good'] as const) {
    tokens[`${tone}Soft`] = color(colors[tone], soft);
  }
  tokens.accent = color(here.accent);
  tokens.onAccent = color(here.on);
  tokens.accentSoft = color(own?.color.accent ?? here.accent, soft);
  tokens.onTone = color(ON_TONE[theme]);
  tokens.select = color(ACCENT_COLORS[accent].select);
  tokens.onSelect = color(ON_SELECT);
  for (const [name, [hex, alpha]] of Object.entries(THEME_TINTS[theme])) {
    tokens[camel(name)] = color(hex, alpha);
  }
  for (const name of ACCENTS) {
    tokens[`swatch${name.charAt(0).toUpperCase()}${name.slice(1)}`] = color(
      ACCENT_COLORS[name][theme].accent,
    );
  }
  tokens.swatchGold = color(GOLD[theme]);
  tokens.onGold = color(ON_GOLD);
  tokens.focus = '{color.accent}';
  // The inverted scope: the other theme's accent reads on this ground.
  const inverse: Record<string, unknown> = {};
  for (const [name, hex] of Object.entries(inverseColors(theme))) inverse[camel(name)] = color(hex);
  inverse.accent = color(there.accent);
  inverse.onAccent = color(there.on);
  inverse.accentSoft = color(own?.inverse.accent ?? there.accent, SOFT_ALPHA[other]);
  // The tones, their soft fills and the swatches of the other theme, so a chart, a badge or a trend
  // reads on the block.
  const otherColors = THEME_COLORS[other];
  for (const tone of ['fix', 'review', 'good'] as const) {
    inverse[tone] = color(otherColors[tone]);
    inverse[`${tone}Soft`] = color(otherColors[tone], SOFT_ALPHA[other]);
  }
  inverse.onTone = color(ON_TONE[other]);
  for (const name of ACCENTS) {
    inverse[`swatch${name.charAt(0).toUpperCase()}${name.slice(1)}`] = color(
      ACCENT_COLORS[name][other].accent,
    );
  }
  inverse.swatchGold = color(GOLD[other]);
  inverse.onGold = color(ON_GOLD);
  for (const [name, hex] of Object.entries(own?.color ?? {})) tokens[name] = color(hex);
  for (const [name, hex] of Object.entries(own?.inverse ?? {})) inverse[name] = color(hex);
  return { color: { type: 'color', tokens }, inverse: { type: 'color', tokens: inverse } };
}

/** The scale groups, the same in every theme: the studio's steps, then the kit's own. */
function scaleSheet(): Sheet {
  const sheet: Sheet = {};
  for (const [group, type] of Object.entries(SCALE_TYPES) as [
    keyof typeof SCALE_TYPES,
    (typeof SCALE_TYPES)[keyof typeof SCALE_TYPES],
  ][]) {
    const tokens: Record<string, unknown> = {};
    const added: Record<string, string> = group in ADDED ? ADDED[group as keyof typeof ADDED] : {};
    for (const [name, text] of [...Object.entries(SCALES[group]), ...Object.entries(added)]) {
      tokens[camel(name)] = scaleValue(type, text);
    }
    sheet[camel(group)] = { type, tokens };
  }
  return sheet;
}

/**
 * The layers of a CSS shadow text as shadow token values. A layer drawn in a custom property (the
 * 1 px ring) is left out: the kit draws edges with borders.
 */
function shadowLayers(text: string): unknown[] {
  const layers: unknown[] = [];
  for (const layer of text.split(/,(?![^(]*\))/)) {
    const match =
      /^\s*(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?\s+rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)\s*$/.exec(
        layer,
      );
    if (match === null) {
      if (layer.includes('var(')) continue;
      throw new Error(`not a shadow layer: ${layer}`);
    }
    const [x = 0, y = 0, blur = 0, r = 0, g = 0, b = 0, alpha = 1] = match.slice(1).map(Number);
    const px = (value: number): unknown => ({ value, unit: 'px' });
    layers.push({
      color: {
        colorSpace: 'srgb',
        components: [r, g, b].map((channel) => round(channel / 255)),
        alpha: round(alpha),
      },
      offsetX: px(x),
      offsetY: px(y),
      blur: px(blur),
      spread: px(0),
    });
  }
  return layers;
}

/** The studio's elevation of a theme as public tokens. */
function shadowSheet(theme: Theme): Sheet {
  const { pop, frame } = THEME_SHADOWS[theme];
  return {
    shadow: { type: 'shadow', tokens: { pop: shadowLayers(pop), frame: shadowLayers(frame) } },
  };
}

/** A sheet as the JSON tree of a token file. */
function tree(sheet: Sheet): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [group, { type, tokens }] of Object.entries(sheet)) {
    const body: Record<string, unknown> = { $type: type };
    for (const [name, value] of Object.entries(tokens)) body[name] = { $value: value };
    out[group] = body;
  }
  return out;
}

/** The tokens of `sheet` whose values differ from `base`; a group with none is left out. */
function differing(sheet: Sheet, base: Sheet): Sheet {
  const out: Sheet = {};
  for (const [group, { type, tokens }] of Object.entries(sheet)) {
    const before = base[group]?.tokens ?? {};
    const changed = Object.entries(tokens).filter(
      ([name, value]) => JSON.stringify(value) !== JSON.stringify(before[name]),
    );
    if (changed.length > 0) out[group] = { type, tokens: Object.fromEntries(changed) };
  }
  return out;
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** The local properties of one theme's shadows, for the partial. */
function shadowLines(theme: Theme): string[] {
  return Object.entries(THEME_SHADOWS[theme]).map(
    ([name, value]) =>
      `  --_shadow-${name}: ${value.replaceAll('var(--st-color-', 'var(--kit-color-')};`,
  );
}

function studioScss(): string {
  const selector = DARK_THEMES.map((id) => `[data-opt-theme="${id}"]`).join(',\n');
  return [
    `// Generated by \`${COMMAND}\` from the studio's tokens (src/studio/theme/tokens.ts). Do not edit.`,
    '// Locals of the kit, not tokens: the shadows of each theme, the strong fill step on the page and the easing curve.',
    '',
    ':root {',
    ...shadowLines('light'),
    '  --_quiet-strong: var(--kit-color-raised-strong);',
    `  --_ease-out: ${SCALES.ease.out};`,
    '}',
    '',
    `${selector} {`,
    ...shadowLines('dark'),
    '  --_quiet-strong: var(--kit-color-pressed);',
    '}',
    '',
  ].join('\n');
}

type Shape = { tag: string; attrs: Record<string, number | string> };

const ELEMENT = /\s*<([a-z]+)((?:\s+[a-z]+="[^"]*")*)\s*\/>/y;
const ATTRS = { path: ['d'], circle: ['cx', 'cy', 'r'], rect: ['x', 'y', 'width', 'height', 'rx'] };

/** Reads the elements of an icon's markup; throws on any tag or attribute the kit does not draw. */
function parseShapes(name: string, markup: string): Shape[] {
  const shapes: Shape[] = [];
  let at = 0;
  while (at < markup.length) {
    ELEMENT.lastIndex = at;
    const match = ELEMENT.exec(markup);
    if (match?.[1] === undefined) throw new Error(`icon ${name}: cannot read markup at ${at}`);
    const tag = match[1];
    if (!Object.hasOwn(ATTRS, tag)) throw new Error(`icon ${name}: tag ${tag} is not drawn`);
    const allowed = ATTRS[tag as keyof typeof ATTRS];
    const attrs: Record<string, number | string> = {};
    for (const [, key = '', value = ''] of (match[2] ?? '').matchAll(/([a-z]+)="([^"]*)"/g)) {
      if (!allowed.includes(key)) throw new Error(`icon ${name}: ${tag} has attribute ${key}`);
      attrs[key] = key === 'd' ? value : Number(value);
    }
    const required = tag === 'rect' ? allowed.slice(0, 4) : allowed;
    for (const key of required) {
      if (!(key in attrs)) throw new Error(`icon ${name}: ${tag} lacks ${key}`);
    }
    shapes.push({ tag, attrs });
    at = ELEMENT.lastIndex;
  }
  if (shapes.length === 0) throw new Error(`icon ${name}: no shapes`);
  return shapes;
}

const quote = (text: string): string => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

function shapeLine({ tag, attrs }: Shape): string {
  const fields = Object.entries(attrs).map(
    ([key, value]) => `${key}: ${typeof value === 'string' ? quote(value) : value}`,
  );
  return `    { tag: ${quote(tag)}, ${fields.join(', ')} },`;
}

/** The kit's icons in order: the studio's, then the product icons. A name is drawn once. */
export function kitIcons(): [name: string, markup: string][] {
  const taken = Object.keys(PRODUCT_ICONS).filter((name) => Object.hasOwn(ICONS, name));
  if (taken.length > 0) throw new Error(`icons drawn twice: ${taken.join(', ')}`);
  return [...Object.entries(ICONS), ...Object.entries(PRODUCT_ICONS)];
}

function iconPathsTs(): string {
  const entries = kitIcons().flatMap(([name, markup]) => [
    `  ${quote(name)}: [`,
    ...parseShapes(name, markup).map(shapeLine),
    '  ],',
  ]);
  return [
    `// Generated by \`${COMMAND}\` from the studio's icons (src/studio/pages/icons/paths.ts) and the kit's product icons (scripts/kitvas-ui-icons.ts). Do not edit.`,
    '',
    'export type IconShape =',
    "  | { tag: 'path'; d: string }",
    "  | { tag: 'circle'; cx: number; cy: number; r: number }",
    "  | { tag: 'rect'; x: number; y: number; width: number; height: number; rx?: number };",
    '',
    'export const ICON_SHAPES = {',
    ...entries,
    '} as const satisfies Record<string, readonly IconShape[]>;',
    '',
    'export type IconName = keyof typeof ICON_SHAPES;',
    '',
    'export const ICON_NAMES = Object.keys(ICON_SHAPES) as IconName[];',
    '',
  ].join('\n');
}

/** Every generated file of the kit, with the text it must hold. */
export function kitvasUiFiles(): GeneratedFile[] {
  const scales = scaleSheet();
  const sheetOf = (entry: (typeof THEME_TABLE)[number]): Sheet => ({
    ...colorSheet(entry.theme, entry.accent, entry.own),
    ...shadowSheet(entry.theme),
    ...scales,
  });
  const [first, ...rest] = THEME_TABLE;
  if (first === undefined) throw new Error('no themes');
  const base = sheetOf(first);
  return [
    { path: `${KIT}/json/tokens.json`, text: json(tree(base)) },
    ...rest.map((entry) => ({
      path: `${KIT}/json/tokens.${entry.id}.json`,
      text: json(tree(differing(sheetOf(entry), base))),
    })),
    { path: `${KIT}/scss/core/_studio.scss`, text: studioScss() },
    { path: `${KIT}/tsx/display/Icon/icon-paths.ts`, text: iconPathsTs() },
  ];
}

function main(): void {
  for (const file of kitvasUiFiles()) {
    const target = join(PLUGIN_ROOT, ...file.path.split('/'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.text);
    console.log(`${file.path}: written`);
  }
}

if (
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
) {
  main();
}
