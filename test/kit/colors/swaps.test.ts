// The project's colour swaps: the files `colors.<theme>.json` of the additions folder, what of them
// is refused, and the variables each theme sets.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  type ColorSwap,
  layColors,
  swapValues,
  swapVar,
} from '../../../src/kit/domain/colors/swaps.ts';
import { loadKit } from '../../../src/kit/index.ts';
import { themedTiny } from '../../helpers/kit/kits.ts';
import { layeredStore, tempProject, writeText } from '../helpers/project-kit.ts';

const AT = '.kitvas/additions/tiny';
const theme = (id: string, added: boolean) => ({ id, label: id, added, attributes: {} });
const THEMES = {
  default: 'light',
  list: [theme('light', false), theme('dusk', true), theme('dark', true)],
};

/** `dark` is the design system's own theme here. */
const lay = (name: string, json: unknown) =>
  layColors({ [name]: json }, THEMES, new Set(['light', 'dusk']), AT);
const file = (swap: Record<string, unknown>) => ({
  schemaVersion: 1,
  swaps: [{ color: '#ffffff', role: 'ground', value: '#161616', ...swap }],
});

test('the name of a variable holds the role, the colour and the class', () => {
  const swap = { color: '#ffffff', role: 'ground' } as const;
  assert.equal(swapVar(swap), '--kit-swap-ground-ffffff');
  assert.equal(swapVar({ ...swap, at: '.toggle__knob' }), '--kit-swap-ground-ffffff-toggle__knob');
  assert.equal(swapVar({ ...swap, role: '--acme-surface' }), '--kit-swap---acme-surface-ffffff');
});

test('a theme sets every variable: one it has no own swap for takes its plain swap, else none', () => {
  const plain: ColorSwap = { color: '#ffffff', role: 'ground', value: '#161616' };
  const swaps = {
    dark: [plain, { ...plain, at: '.toggle__knob', value: '#f4f4f4' }],
    dim: [{ ...plain, value: '#333333' }],
    text: [{ ...plain, role: 'text' as const }],
  };
  assert.deepEqual(swapValues(swaps, 'dark'), [
    { name: '--kit-swap-ground-ffffff', value: '#161616' },
    { name: '--kit-swap-ground-ffffff-toggle__knob', value: '#f4f4f4' },
  ]);
  assert.deepEqual(swapValues(swaps, 'dim'), [
    { name: '--kit-swap-ground-ffffff', value: '#333333' },
    { name: '--kit-swap-ground-ffffff-toggle__knob', value: '#333333' },
  ]);
  assert.deepEqual(swapValues(swaps, 'text'), [
    { name: '--kit-swap-text-ffffff', value: '#161616' },
  ]);
  assert.deepEqual(swapValues(swaps, 'light'), []);
});

test('a file is read with its colours as hex', () => {
  assert.deepEqual(
    lay('colors.dark.json', file({ color: '#FFF', at: '.knob', value: 'rgb(0 0 0 / 50%)' })),
    {
      swaps: { dark: [{ color: '#ffffff', role: 'ground', at: '.knob', value: '#00000080' }] },
      issues: [],
    },
  );
});

test('a file with anything else in it is one issue and gives no swap', () => {
  const refused: [string, unknown, string][] = [
    ['colors.dark.json', null, 'kitIssue.swapsFile'],
    ['colors.dark.json', file({ role: 'ground; x' }), 'kitIssue.swapsFile'],
    ['colors.dark.json', file({ at: 'div' }), 'kitIssue.swapsFile'],
    ['colors.dark.json', file({ value: 'red; } body { display: none' }), 'kitIssue.swapsValue'],
    ['colors.dark.json', file({ color: 'paper' }), 'kitIssue.swapsValue'],
    ['colors.dim.json', file({}), 'kitIssue.swapsTheme'],
    ['colors.json', file({}), 'kitIssue.swapsTheme'],
    // The default theme, and a theme the design system has itself.
    ['colors.light.json', file({}), 'kitIssue.swapsTheme'],
    ['colors.dusk.json', file({}), 'kitIssue.swapsTheme'],
  ];
  for (const [name, json, key] of refused) {
    const { swaps, issues } = lay(name, json);
    assert.deepEqual(swaps, {}, name);
    assert.deepEqual(
      issues.map((issue) => [issue.path, issue.key]),
      [[`${AT}/${name}`, key]],
    );
  }
});

test('a loaded kit holds the swaps of the additions folder, and its hash covers them', () => {
  const dir = tempProject();
  const kits = layeredStore(dir, themedTiny());
  const add = (name: string, text: string): void =>
    writeText(join(dir, '.kitvas', 'additions', 'tiny', name), text);

  // Alone, the file has no theme to belong to.
  add('colors.dim.json', JSON.stringify(file({})));
  assert.deepEqual(
    loadKit(kits, 'tiny').issues.map((issue) => issue.key),
    ['kitIssue.swapsTheme'],
  );

  add('tokens.dim.json', '{}');
  const loaded = loadKit(kits, 'tiny');
  assert.deepEqual(loaded.issues, []);
  assert.deepEqual(loaded.swaps, {
    dim: [{ color: '#ffffff', role: 'ground', value: '#161616' }],
  });

  add('colors.dim.json', '{not json');
  const broken = loadKit(kits, 'tiny');
  assert.deepEqual(
    broken.issues.map((issue) => [issue.path, issue.key]),
    [[`${AT}/colors.dim.json`, 'kitIssue.swapsFile']],
  );
  assert.deepEqual(broken.swaps, {});
  assert.notEqual(broken.hash, loaded.hash);
});
