// `describeSource` and the theme sheet: a package whose own sheets read custom properties that none
// sets takes the declared sheet of a neighbour package that sets them (`neighbours`, the installed
// packages beside the source), unless it declares a sheet of its own. `Described.unset` counts the
// names left unset. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeSource } from '../../../../src/compile/app/describe-source.ts';
import { exported, fakeSource, readOf } from '../../fixtures/react-facts.ts';

const read = async () => readOf([exported('Button', { doc: 'The Button.', signatures: [[]] })]);

const manifest = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    dependencies: { react: '^19.0.0' },
    exports: { '.': { types: './index.d.ts' } },
    ...extra,
  });

/** A source whose shipped sheet reads two names and sets none. */
const reader = (extra: Record<string, unknown> = {}) =>
  fakeSource('fixture-ui', '2.1.0', {
    'package.json': manifest(extra),
    'lib/a.css': '.a { color: var(--k-fg); background: var(--k-bg); }',
  });

const theme = (sheet = ':root { --k-fg: red; --k-bg: white; }') =>
  fakeSource('theme-pack', '3.0.0', {
    'package.json': JSON.stringify({ style: 'index.css' }),
    'index.css': sheet,
  });

test('an npm source with names unset and no sheet of its own takes the neighbour sheet that sets them', async () => {
  const described = await describeSource({
    source: reader(),
    kind: 'npm',
    read,
    neighbours: [theme()],
  });
  assert.deepEqual(described?.styles, ['theme-pack/index.css']);
  assert.equal(described?.unset, 0);
});

test('names left unset are counted when no neighbour sets them, and the sheet list stays empty', async () => {
  const described = await describeSource({
    source: reader(),
    kind: 'npm',
    read,
    neighbours: [theme(':root { --k-zzz: 1; }')],
  });
  assert.deepEqual(described?.styles, []);
  assert.equal(described?.unset, 2);
});

test('a source that declares a sheet of its own keeps it, whatever the neighbours set', async () => {
  const own = fakeSource('fixture-ui', '2.1.0', {
    'package.json': manifest({
      exports: { '.': { types: './index.d.ts' }, './own.css': './own.css' },
    }),
    'own.css': '.a { color: var(--k-fg); }',
  });
  const described = await describeSource({
    source: own,
    kind: 'npm',
    read,
    neighbours: [theme()],
  });
  assert.deepEqual(described?.styles, ['fixture-ui/own.css']);
});

test('a source whose sheets set what they read has nothing unset and takes no neighbour sheet', async () => {
  const whole = fakeSource('fixture-ui', '2.1.0', {
    'package.json': manifest(),
    'lib/a.css': ':root { --k-fg: red; } .a { color: var(--k-fg); }',
  });
  const described = await describeSource({
    source: whole,
    kind: 'npm',
    read,
    neighbours: [theme()],
  });
  assert.deepEqual(described?.styles, []);
  assert.equal(described?.unset, 0);
});

test('a repo source never takes a neighbour sheet', async () => {
  const folder = fakeSource('src/ui', '', {
    'Button.tsx': '',
    'a.css': '.a { color: var(--k-fg); }',
  });
  const described = await describeSource({
    source: folder,
    kind: 'repo',
    read,
    neighbours: [theme()],
  });
  assert.deepEqual(described?.styles, []);
});
