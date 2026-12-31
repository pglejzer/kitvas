// `trialKit`, the providers of the project's root file: those the examples need stand around every
// page as the root nests them, the others are named and left out. The packages are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import type { RootAround } from '../../../../src/kit/domain/described/root-base.ts';
import { writeText } from '../../helpers/project-kit.ts';
import { asJson, kitText } from '../fixtures.ts';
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

const around = (name: string, from: string, open: string[] = []): RootAround => ({
  provider: { import: { from, name }, props: {}, bindings: {} },
  open,
});
const DATA = around('DataProvider', 'data-kit', ['DataProvider.client']);
const LOOK = around('LookProvider', '@looks/core');
const KEY = around('KeyProvider', 'key-server');

/** The kit's project with the packages of the root's providers installed. */
function projectOf(providers: Parameters<typeof npmProject>[1] = []): string {
  const project = npmProject([CARD, BADGE], providers);
  for (const { provider } of [DATA, LOOK, KEY]) {
    const name = provider.import.from;
    const path = join(project, 'node_modules', ...name.split('/'), 'package.json');
    writeText(path, JSON.stringify({ name, version: '2.0.0' }));
  }
  return project;
}

type Runtime = { packages: { name: string }[]; providers: { import: { name: string } }[] };
const runtimeOf = (project: string): Runtime =>
  (JSON.parse(kitText(project, 'kit.json')) as { runtime: Runtime }).runtime;

/** Every page needs the look, a badge the data too; the key's provider throws with no server. */
const needing = ({ code, providers }: Page) =>
  providers.includes('KeyProvider') ||
  !providers.includes('LookProvider') ||
  (code.includes('<Badge') && !providers.includes('DataProvider'))
    ? THREW
    : {};

test("the root's providers the examples need are kept in its order, with their packages; one that breaks them is named", async () => {
  const project = projectOf();
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    drawing(needing).draw,
    [KEY, DATA, LOOK],
  );
  const { packages, providers } = runtimeOf(project);
  assert.deepEqual(providers, [asJson(DATA.provider), asJson(LOOK.provider)]);
  assert.deepEqual(
    packages.map((one) => one.name),
    ['fixture-ui', 'react', 'data-kit', '@looks/core'],
  );
  assert.deepEqual(report.open, []);
  assert.deepEqual(report.providers, ['LookProvider', 'DataProvider']);
  assert.deepEqual(report.unset, ['DataProvider.client']);
  assert.deepEqual(report.left, ['KeyProvider']);
});

test("a package's provider goes where the root puts it, beside the source's own", async () => {
  const store = around('StoreProvider', 'fixture-ui');
  const project = projectOf([store.provider]);
  const report = await trial(
    project,
    describedOf([CARD]),
    drawing(({ providers }) => (providers.join() === 'LookProvider,StoreProvider' ? {} : THREW))
      .draw,
    [LOOK, store],
  );
  assert.deepEqual(runtimeOf(project).providers, [asJson(LOOK.provider), asJson(store.provider)]);
  assert.deepEqual(report.left, []);
});

test('a root whose providers no example needs leaves the kit with none, each named', async () => {
  const project = projectOf();
  const before = runtimeOf(project);
  const { calls, draw } = drawing();
  const report = await trial(project, describedOf([CARD, BADGE]), draw, [DATA, LOOK]);
  assert.deepEqual(runtimeOf(project), before);
  assert.ok(calls.every((call) => call.providers.length === 0));
  assert.deepEqual(report.left, ['DataProvider', 'LookProvider']);
});

test("a component that passes no mark on counts by what React made of it: an app's own takes none", async () => {
  const project = projectOf();
  const report = await trial(
    project,
    describedOf([CARD, BADGE]),
    drawing(({ providers }) =>
      providers.includes('LookProvider')
        ? { tags: {}, rendered: { Card: 'section', Badge: 'span' } }
        : THREW,
    ).draw,
    [LOOK],
  );
  assert.deepEqual(runtimeOf(project).providers, [asJson(LOOK.provider)]);
  assert.deepEqual(report.left, []);
});
