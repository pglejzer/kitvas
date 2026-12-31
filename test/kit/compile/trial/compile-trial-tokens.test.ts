// `trialKit`, the tokens of a kit that has none: the theme the roots of its drawn pages hold
// (`DrawnExample.root`) is written as the token file, its map and, where the page has no font, the
// page sheet; with none there, the theme object its package exports. The package is invented.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { trialKit } from '../../../../src/kit/app/compile-trial.ts';
import type { ThemeProperty } from '../../../../src/kit/index.ts';
import { compileDeps, fakeCompiler, KIT_ID, kitDir, kitText, writeKitFile } from '../fixtures.ts';
import {
  describedOf,
  drawing,
  npmProject,
  type Page,
  piece,
  providerOf,
  THREW,
  trial,
} from './trial-fixtures.ts';

const CARD = piece('Card', 'Card words');
const BADGE = piece('Badge', 'New');

const INK: ThemeProperty = { name: '--acme-ink', value: '#111111' };
const FONT: ThemeProperty = { name: '--acme-body-font', value: 'Inter, sans-serif' };

const jsonOf = (project: string, path: string): unknown => JSON.parse(kitText(project, path));
const tokensOf = (project: string): unknown =>
  (jsonOf(project, 'kit.json') as { tokens: unknown }).tokens;

const MAPPED = {
  file: 'json/tokens.json',
  format: 'dtcg-2025.10',
  cssVars: { prefix: '--acme-', map: 'json/css-var-map.json' },
};
const PLAIN = { file: 'json/tokens.json', format: 'dtcg-2025.10' };

test('a kit with no token takes the theme its pages hold, and the next compile leaves it', async () => {
  const project = npmProject([CARD, BADGE]);
  const { draw } = drawing(() => ({ root: [INK, FONT] }));
  const report = await trial(project, describedOf([CARD, BADGE]), draw);
  assert.equal(report.tokens, 2);
  assert.deepEqual(jsonOf(project, 'json/css-var-map.json'), {
    'color.ink': '--acme-ink',
    'font.body-font': '--acme-body-font',
  });
  assert.deepEqual(tokensOf(project), MAPPED);
  // The pages have a font of their own.
  assert.equal(report.base, 'kept');
  assert.equal(existsSync(join(kitDir(project), 'styles', 'page.css')), false);

  const written = kitText(project, 'json/tokens.json');
  const again = await trial(
    project,
    describedOf([CARD, BADGE]),
    drawing(() => ({ root: [{ ...INK, value: '#222222' }] })).draw,
  );
  assert.equal(again.tokens, 0);
  assert.equal(kitText(project, 'json/tokens.json'), written);
  assert.deepEqual(tokensOf(project), MAPPED);
});

test("a page with no font takes the theme's in the page sheet", async () => {
  const project = npmProject([CARD]);
  const { draw } = drawing(() => ({ root: [INK, FONT], font: false }));
  const report = await trial(project, describedOf([CARD]), draw);
  assert.equal(report.base, 'system');
  assert.equal(
    kitText(project, 'styles/page.css'),
    ':where(body) {\n  margin: 0;\n  font-family: var(--acme-body-font);\n}\n',
  );
});

test('the theme is read under the provider the trial kept, from the pages that show', async () => {
  const project = npmProject([CARD, BADGE]);
  const { draw } = drawing(({ code, providers }: Page) => {
    const themed = providers.includes('PaintProvider');
    if (code.includes('<Badge')) return { ...THREW, root: [] };
    return themed ? { root: [INK] } : { ...THREW, root: [{ ...INK, value: '#999999' }] };
  });
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(report.providers, ['PaintProvider']);
  assert.equal(report.tokens, 1);
  assert.match(kitText(project, 'json/tokens.json'), /0\.066667/);
});

const THEME = [
  { path: ['common', 'ink'], value: '#123456' },
  { path: ['common', 'line'], value: '#abcdef' },
  { path: ['common', 'gap'], value: '8px' },
];
const PAINTS = ['rgb(18, 52, 86)', 'rgb(171, 205, 239)'];

test('a kit whose pages hold no theme takes the one its package exports, with no map, and the next compile leaves it', async () => {
  const project = npmProject([CARD, BADGE]);
  // Each example paints one of the two colours; a page that threw counts for nothing.
  const { draw, exports } = drawing(
    ({ code }) => ({ paints: [PAINTS[code.includes('<Card') ? 0 : 1] ?? ''], font: false }),
    [THEME],
  );
  const report = await trial(project, describedOf([CARD, BADGE]), draw);
  assert.equal(report.tokens, 3);
  assert.equal(exports.read, 1);
  assert.deepEqual(tokensOf(project), PLAIN);
  assert.equal(existsSync(join(kitDir(project), 'json', 'css-var-map.json')), false);
  assert.match(kitText(project, 'styles/page.css'), /font-family: system-ui/);

  const written = [kitText(project, 'json/tokens.json'), kitText(project, 'kit.json')];
  const again = drawing(() => ({ paints: PAINTS }), [THEME.slice(0, 2)]);
  assert.equal((await trial(project, describedOf([CARD, BADGE]), again.draw)).tokens, 0);
  assert.equal(again.exports.read, 0);
  assert.deepEqual([kitText(project, 'json/tokens.json'), kitText(project, 'kit.json')], written);
});

test('a kit whose pages hold a theme does not ask for the exports', async () => {
  const project = npmProject([CARD]);
  const { draw, exports } = drawing(() => ({ root: [INK], paints: PAINTS }), [THEME]);
  assert.equal((await trial(project, describedOf([CARD]), draw)).tokens, 1);
  assert.equal(exports.read, 0);
});

test('the other colour schemes of the pages are named once; none for a kit with themes or with names', async () => {
  const { draw } = drawing(({ code }) => ({
    schemes: code.includes('<Card') ? ['.dark'] : ['.dark', '[data-acme="dark"]'],
  }));
  const project = npmProject([CARD, BADGE]);
  assert.deepEqual((await trial(project, describedOf([CARD, BADGE]), draw)).schemes, [
    '.dark',
    '[data-acme="dark"]',
  ]);

  const themed = npmProject([CARD]);
  const themes = { default: 'light', list: [{ id: 'light', label: 'Light' }] };
  const kit = jsonOf(themed, 'kit.json') as { tokens: object };
  writeKitFile(themed, 'kit.json', JSON.stringify({ ...kit, tokens: { ...kit.tokens, themes } }));
  assert.deepEqual((await trial(themed, describedOf([CARD]), draw)).schemes, []);

  const part = npmProject([CARD]);
  const { kits, kitWriter } = compileDeps(part, fakeCompiler());
  const named = { taking: new Set(['Card']), held: new Map<string, unknown>() };
  const deps = { kits, kitWriter, draw, projectFiles: createProjectFiles };
  assert.deepEqual((await trialKit(deps, part, KIT_ID, describedOf([CARD]), named)).schemes, []);
});

test('a kit with tokens of its own, pages with no theme and a compile with names write none', async () => {
  const themed = drawing(() => ({ root: [INK] })).draw;
  const own = npmProject([CARD]);
  const text = '{ "color": { "$type": "color" } }\n';
  writeKitFile(own, 'json/tokens.json', text);
  assert.equal((await trial(own, describedOf([CARD]), themed)).tokens, 0);
  assert.equal(kitText(own, 'json/tokens.json'), text);
  assert.deepEqual(tokensOf(own), PLAIN);

  const bare = npmProject([CARD]);
  assert.equal((await trial(bare, describedOf([CARD]), drawing().draw)).tokens, 0);
  assert.equal(kitText(bare, 'json/tokens.json'), '{}\n');
  assert.deepEqual(tokensOf(bare), PLAIN);

  const part = npmProject([CARD]);
  const { kits, kitWriter } = compileDeps(part, fakeCompiler());
  const named = { taking: new Set(['Card']), held: new Map<string, unknown>() };
  const deps = { kits, kitWriter, draw: themed, projectFiles: createProjectFiles };
  assert.equal((await trialKit(deps, part, KIT_ID, describedOf([CARD]), named)).tokens, 0);
  assert.equal(kitText(part, 'json/tokens.json'), '{}\n');
});
