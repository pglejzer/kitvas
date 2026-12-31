import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitLibrary, type LibraryKit, originOf } from '../../../src/studio/views/kit-library.ts';

const kit = (id: string, more: Partial<LibraryKit> = {}): LibraryKit => ({
  id,
  name: id,
  origin: 'package',
  drafts: 0,
  problem: false,
  ...more,
});

const KITS: LibraryKit[] = [
  kit('delta', { drafts: 2 }),
  kit('alpha', { drafts: 2, origin: 'code' }),
  kit('busy', { drafts: 5, problem: true }),
  kit('mine', { drafts: 1, origin: 'builtin' }),
  kit('zulu', { origin: 'design' }),
  kit('broken', { origin: null, problem: true }),
];

const library = (query = '', kits: readonly LibraryKit[] = KITS) =>
  kitLibrary(kits, new URLSearchParams(query), 'mine');

const ids = (kits: readonly LibraryKit[]): string[] => kits.map((item) => item.id);
const rows = (links: readonly { key: string; href: string; count: number; current: boolean }[]) =>
  links.map((link) => [link.key, link.href, link.count, link.current]);

test('the project kit stands alone, the others by the most drafts, then the name', () => {
  const { chosen, used, unused, others } = library();
  assert.deepEqual(ids(chosen), ['mine']);
  assert.deepEqual(ids(used), ['busy', 'alpha', 'delta']);
  assert.deepEqual(ids(unused), ['broken', 'zulu']);
  assert.deepEqual(ids(others), []);
});

test('the kits a filter leaves out are kept apart for the search', () => {
  const { chosen, used, unused, others } = library('show=drafts&from=package');
  assert.deepEqual(ids([...chosen, ...used, ...unused]), ['busy', 'delta']);
  assert.deepEqual(ids(others), ['alpha', 'mine', 'broken', 'zulu']);
});

test('the views count every kit, the sources the kits the view leaves', () => {
  const all = library();
  assert.deepEqual(rows(all.views), [
    ['all', '/kit', 6, true],
    ['drafts', '/kit?show=drafts', 4, false],
    ['problems', '/kit?show=problems', 2, false],
  ]);
  assert.deepEqual(rows(all.origins), [
    ['package', '/kit?from=package', 2, false],
    ['code', '/kit?from=code', 1, false],
    ['design', '/kit?from=design', 1, false],
    ['builtin', '/kit?from=builtin', 1, false],
  ]);
  const withDrafts = library('show=drafts');
  assert.deepEqual(ids(withDrafts.unused), []);
  assert.deepEqual(
    withDrafts.origins.map((link) => link.key),
    ['package', 'code', 'builtin'],
    'a source with no kit in the view is left out',
  );
});

test('a chosen source keeps the view and leads back without it; a view link drops it', () => {
  const chosen = library('show=drafts&from=design');
  assert.deepEqual(ids([...chosen.used, ...chosen.unused]), []);
  assert.deepEqual(rows(chosen.origins).at(2), ['design', '/kit?show=drafts', 0, true]);
  assert.deepEqual(rows(chosen.views), [
    ['all', '/kit', 6, false],
    ['drafts', '/kit?show=drafts', 4, true],
    ['problems', '/kit?show=problems', 2, false],
  ]);
  assert.equal(library('from=code').views[0]?.current, false, '"All" is current only without it');
  assert.equal(library('from=code').origins[0]?.href, '/kit?from=package');
});

test('unknown values count as not given, and "To check" is only there with problems', () => {
  const unknown = library('show=nope&from=nope');
  assert.equal(unknown.views[0]?.current, true);
  assert.equal(unknown.others.length, 0);
  const fine = library('show=problems', [kit('a')]);
  assert.deepEqual(
    fine.views.map((link) => [link.key, link.current]),
    [
      ['all', true],
      ['drafts', false],
    ],
  );
});

test('a compiled package counts as a package, other code as project code', () => {
  const code = { type: 'code' as const, styles: [], urls: [] };
  assert.equal(originOf({ ...code, package: 'some-package' }), 'package');
  assert.equal(originOf({ ...code, path: 'src' }), 'code');
  assert.equal(originOf({ type: 'figma', url: 'https://www.figma.com/design/x' }), 'design');
});
