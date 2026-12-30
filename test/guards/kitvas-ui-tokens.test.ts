import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PRODUCT_ICONS } from '../../scripts/kitvas-ui-icons.ts';
import { kitvasUiFiles, LIGHT_CANVAS } from '../../scripts/kitvas-ui-tokens.ts';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';
import { isRecord } from '../../src/shared/index.ts';
import { ICONS } from '../../src/studio/pages/icons/paths.ts';
import { rgbOf } from '../../src/studio/theme/contrast.ts';
import {
  ACCENT_COLORS,
  type Accent,
  THEME_COLORS,
  type Theme,
} from '../../src/studio/theme/tokens.ts';

const files = kitvasUiFiles();
const KIT = 'kits/kitvas-ui';

/** The themes that carry an accent of the studio, in order; the festive pair follows them. */
const STUDIO_THEMES = [
  'light',
  'dark',
  'light-teal',
  'dark-teal',
  'light-coral',
  'dark-coral',
  'light-rose',
  'dark-rose',
];

/** The themes with a token file and `dark` in the id. */
const DARK_THEMES = files.flatMap(
  (file) => /tokens\.([a-z-]*dark[a-z-]*)\.json$/.exec(file.path)?.[1] ?? [],
);

function fileText(path: string): string {
  const found = files.find((file) => file.path === path);
  assert.ok(found, `${path} is not a generated file`);
  return found.text;
}

/** The tokens of a parsed token file by dot path, each with its `$value`. */
function flat(node: unknown, path: string[] = [], out = new Map<string, unknown>()) {
  if (!isRecord(node)) return out;
  if ('$value' in node) {
    out.set(path.join('.'), node.$value);
    return out;
  }
  for (const [key, child] of Object.entries(node)) {
    if (!key.startsWith('$')) flat(child, [...path, key], out);
  }
  return out;
}

/** The kit's tokens in one theme: the base with the theme's own values on it. */
function themeTokens(id: string): Map<string, unknown> {
  const tokens = flat(JSON.parse(fileText(`${KIT}/json/tokens.json`)));
  if (id === 'light') return tokens;
  for (const [path, value] of flat(JSON.parse(fileText(`${KIT}/json/tokens.${id}.json`)))) {
    tokens.set(path, value);
  }
  return tokens;
}

/** The channels of a colour token, 0 to 1, and its alpha. */
function channels(value: unknown): number[] {
  assert.ok(isRecord(value) && Array.isArray(value.components), 'not a colour value');
  return value.components.map(Number);
}

/** Whether a kit colour is the studio's `#rrggbb`, compared as numbers. */
function assertColor(value: unknown, hex: string, what: string): void {
  const rgb = rgbOf(hex);
  assert.ok(rgb, `${what}: ${hex} is no colour`);
  const got = channels(value);
  rgb.forEach((channel, index) => {
    assert.ok(
      Math.abs((got[index] ?? -1) - channel / 255) < 0.001,
      `${what}: ${hex} is [${got.join(', ')}] in the kit`,
    );
  });
}

const parts = (id: string): { theme: Theme; accent: Accent } => {
  const [theme, accent = 'copper'] = id.split('-');
  assert.ok(theme === 'light' || theme === 'dark');
  assert.ok(accent === 'copper' || accent === 'teal' || accent === 'coral' || accent === 'rose');
  return { theme, accent };
};

test('the generated files of kitvas-ui are what the script writes', () => {
  for (const file of files) {
    const onDisk = readFileSync(join(PLUGIN_ROOT, ...file.path.split('/')), 'utf8');
    assert.equal(
      onDisk.replaceAll('\r\n', '\n'),
      file.text,
      `${file.path} is stale: run npm run kit-ui-tokens`,
    );
  }
});

test('every solid colour of the studio is a kit token with the same value in light and in dark', () => {
  for (const theme of ['light', 'dark'] as const) {
    const tokens = themeTokens(theme);
    for (const [name, hex] of Object.entries(THEME_COLORS[theme])) {
      const key = name.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase());
      const own = theme === 'light' && key === 'canvas' ? LIGHT_CANVAS : hex;
      assertColor(tokens.get(`color.${key}`), own, `${theme} color.${key}`);
    }
    assertColor(tokens.get('color.accent'), ACCENT_COLORS.copper[theme].accent, `${theme} accent`);
    assertColor(tokens.get('color.onAccent'), ACCENT_COLORS.copper[theme].on, `${theme} onAccent`);
    assertColor(tokens.get('color.select'), ACCENT_COLORS.copper.select, `${theme} select`);
  }
});

test("the kit has ten themes and each accent's themes carry the studio's accent", () => {
  const found = files.flatMap((file) => /tokens\.([a-z-]+)\.json$/.exec(file.path)?.[1] ?? []);
  const ids = ['light', ...found];
  assert.deepEqual(ids, [...STUDIO_THEMES, 'light-festive', 'dark-festive']);
  for (const id of STUDIO_THEMES) {
    const { theme, accent } = parts(id);
    const tokens = themeTokens(id);
    const own = ACCENT_COLORS[accent][theme];
    assertColor(tokens.get('color.accent'), own.accent, `${id} accent`);
    assertColor(tokens.get('color.onAccent'), own.on, `${id} onAccent`);
    assertColor(tokens.get('color.select'), ACCENT_COLORS[accent].select, `${id} select`);
  }
});

test("the dark locals are set under any theme with dark in its id, a project's too", () => {
  const scss = fileText(`${KIT}/scss/core/_studio.scss`);
  assert.ok(scss.includes('\n[data-opt-theme*="dark"] {\n'));
  assert.doesNotMatch(scss, /data-opt-theme="/);
  for (const name of ['pop', 'low', 'island', 'pressed', 'frame']) {
    assert.ok(scss.includes(`--_shadow-${name}:`), `--_shadow-${name} is not set`);
  }
  assert.ok(scss.includes('--_ease-out:'));
  assert.doesNotMatch(scss, /--st-/);
});

test("the kit's icons are the studio's, then its product icons, each drawn once", () => {
  const text = fileText(`${KIT}/tsx/display/Icon/icon-paths.ts`);
  const names = [...text.matchAll(/^ {2}'([^']+)': \[/gm)].map((match) => match[1]);
  assert.deepEqual(names, [...Object.keys(ICONS), ...Object.keys(PRODUCT_ICONS)]);
  assert.equal(new Set(names).size, names.length);
});

test('the kit grows its scales for display pages: 64, 80, 96 and 128 px text, weight 700, line height 1.05, radii 24 and 40, spaces 128 and 160, a 56 px control', () => {
  const tokens = themeTokens('light');
  const px = (value: number) => ({ value, unit: 'px' });
  assert.deepEqual(tokens.get('fontSize.6xl'), px(64));
  assert.deepEqual(tokens.get('fontSize.7xl'), px(80));
  assert.deepEqual(tokens.get('fontSize.8xl'), px(96));
  assert.deepEqual(tokens.get('fontSize.9xl'), px(128));
  assert.equal(tokens.get('fontWeight.heavy'), 700);
  assert.equal(tokens.get('lineHeight.display'), 1.05);
  assert.deepEqual(tokens.get('radius.xl'), px(24));
  assert.deepEqual(tokens.get('radius.2xl'), px(40));
  assert.deepEqual(tokens.get('space.128'), px(128));
  assert.deepEqual(tokens.get('space.160'), px(160));
  assert.deepEqual(tokens.get('size.controlXl'), px(56));
});

test('the kit grows its motion: reveal and drift durations and three easings as cubicBezier tokens', () => {
  const tokens = themeTokens('light');
  assert.deepEqual(tokens.get('motion.reveal'), { value: 720, unit: 'ms' });
  assert.deepEqual(tokens.get('motion.drift'), { value: 1400, unit: 'ms' });
  assert.deepEqual(tokens.get('ease.out'), [0.2, 0.7, 0.2, 1]);
  assert.deepEqual(tokens.get('ease.emphasis'), [0.16, 1, 0.3, 1]);
  assert.deepEqual(tokens.get('ease.inOut'), [0.65, 0, 0.35, 1]);
});

test("the studio's elevation is a public shadow token, light in the base and dark in every dark theme, without the ring layer", () => {
  const layers = (id: string, name: string): Record<string, unknown>[] => {
    const value = flat(
      JSON.parse(fileText(`${KIT}/json/tokens${id === 'light' ? '' : `.${id}`}.json`)),
    ).get(`shadow.${name}`);
    assert.ok(Array.isArray(value), `${id} shadow.${name} is not a list`);
    return value.filter(
      (layer): layer is Record<string, unknown> => typeof layer === 'object' && layer !== null,
    );
  };
  const light = layers('light', 'pop');
  assert.equal(light.length, 2);
  assert.deepEqual(light[0]?.offsetY, { value: 12, unit: 'px' });
  assert.deepEqual(light[0]?.blur, { value: 32, unit: 'px' });
  assert.equal((light[0]?.color as { alpha?: number } | undefined)?.alpha, 0.16);
  assert.equal(layers('light', 'frame').length, 2);
  for (const id of DARK_THEMES) {
    assert.equal((layers(id, 'pop')[0]?.color as { alpha?: number } | undefined)?.alpha, 0.5, id);
    assert.equal(layers(id, 'frame').length, 2, id);
  }
  const lightTeal = flat(JSON.parse(fileText(`${KIT}/json/tokens.light-teal.json`)));
  assert.ok(![...lightTeal.keys()].some((path) => path.startsWith('shadow.')));
});

test('the added steps add no colour', () => {
  const colors = [
    'canvas panel raised raisedStrong pressed pop line lineStrong ink inkMid inkSoft fix review good',
    'fixSoft reviewSoft goodSoft accent onAccent accentSoft onTone select onSelect frameEdge veil',
    'swatchCopper swatchTeal swatchCoral swatchRose swatchGold onGold focus',
  ]
    .join(' ')
    .split(' ');
  const inverse = [
    'canvas ink inkMid inkSoft panel raised raisedStrong pressed line',
    'accent onAccent accentSoft fix review good fixSoft reviewSoft goodSoft onTone',
    'swatchCopper swatchTeal swatchCoral swatchRose swatchGold onGold',
  ]
    .join(' ')
    .split(' ');
  for (const file of files.filter((one) => one.path.endsWith('.json'))) {
    for (const path of flat(JSON.parse(file.text)).keys()) {
      const [group, name = ''] = path.split('.');
      if (group === 'color') assert.ok(colors.includes(name), `${file.path}: color.${name}`);
      if (group === 'inverse') assert.ok(inverse.includes(name), `${file.path}: inverse.${name}`);
    }
  }
  const base = [...flat(JSON.parse(fileText(`${KIT}/json/tokens.json`))).keys()];
  assert.equal(base.filter((path) => path.startsWith('color.')).length, colors.length);
  assert.equal(base.filter((path) => path.startsWith('inverse.')).length, inverse.length);
});
