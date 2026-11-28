// An unchanged kit is not parsed or laid again: the same kit and tokens come back; a changed file
// gives a new result with the new values.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createFolderKitStore } from '../../src/kit/adapters/folder-store.ts';
import { type FlatToken, formatTokenValue, loadKit } from '../../src/kit/index.ts';
import { copyKit, FIXTURE_KITS, srgb, themedTiny, tinyKitJson } from '../helpers/kit/kits.ts';
import { star } from './helpers/additions.ts';
import { layeredStore, tempProject, writeText } from './helpers/project-kit.ts';

const tokenAt = (tokens: readonly FlatToken[], path: string): string | undefined => {
  const found = tokens.find((token) => token.path.join('.') === path);
  return found === undefined ? undefined : formatTokenValue(found);
};

test('two loads of an unchanged kit give the same kit and tokens', () => {
  const store = createFolderKitStore(themedTiny());
  const first = loadKit(store, 'tiny');
  const second = loadKit(store, 'tiny');
  assert.equal(second.kit, first.kit);
  assert.equal(second.tokens, first.tokens);
  assert.equal(second.themes, first.themes);
  assert.equal(second.themeTokens, first.themeTokens);
  assert.equal(second.hash, first.hash);
});

test('a changed kit.json gives a new kit', () => {
  const root = copyKit('tiny');
  const store = createFolderKitStore(root);
  const first = loadKit(store, 'tiny');
  writeFileSync(
    join(root, 'tiny', 'kit.json'),
    JSON.stringify({ ...tinyKitJson(), name: 'Tiny again' }),
  );
  const second = loadKit(store, 'tiny');
  assert.equal(first.kit.name, 'Tiny');
  assert.equal(second.kit.name, 'Tiny again');
  assert.notEqual(second.hash, first.hash);
});

test('a changed token file gives new tokens', () => {
  const root = copyKit('tiny');
  const file = join(root, 'tiny', 'json', 'tokens.json');
  const store = createFolderKitStore(root);
  const first = loadKit(store, 'tiny');
  const changed = JSON.parse(readFileSync(file, 'utf8')) as { color: { ink: { $value: unknown } } };
  changed.color.ink.$value = srgb(1, 0, 0);
  writeFileSync(file, JSON.stringify(changed));
  const second = loadKit(store, 'tiny');
  assert.equal(tokenAt(first.tokens, 'color.ink'), '#1d2025');
  assert.equal(tokenAt(second.tokens, 'color.ink'), '#ff0000');
});

test('a changed theme file gives new theme tokens', () => {
  const root = themedTiny();
  const store = createFolderKitStore(root);
  const first = loadKit(store, 'tiny');
  writeFileSync(
    join(root, 'tiny', 'json', 'tokens.dark.json'),
    JSON.stringify({ color: { ink: { $value: srgb(1, 1, 1) } } }),
  );
  const second = loadKit(store, 'tiny');
  assert.equal(tokenAt(first.themeTokens.dark ?? [], 'color.ink'), '#cccccc');
  assert.equal(tokenAt(second.themeTokens.dark ?? [], 'color.ink'), '#ffffff');
});

test('a changed addition gives a new result; an unchanged one keeps the old', () => {
  const project = tempProject();
  const kits = layeredStore(project, FIXTURE_KITS);
  const additions = join(project, '.kitvas', 'additions', 'tiny');
  const huge = (value: number) =>
    JSON.stringify({ space: { huge: { $value: { value, unit: 'px' } } } });
  writeText(join(additions, 'tokens.json'), huge(64));
  const first = loadKit(kits, 'tiny');
  assert.equal(loadKit(kits, 'tiny').tokens, first.tokens);
  assert.equal(tokenAt(first.tokens, 'space.huge'), '64px');

  writeText(join(additions, 'tokens.json'), huge(80));
  assert.equal(tokenAt(loadKit(kits, 'tiny').tokens, 'space.huge'), '80px');

  writeText(
    join(additions, 'additions.json'),
    JSON.stringify({ schemaVersion: 1, components: [star()] }),
  );
  assert.ok(loadKit(kits, 'tiny').additions.includes('Star'));
  assert.ok(!first.additions.includes('Star'));
});
