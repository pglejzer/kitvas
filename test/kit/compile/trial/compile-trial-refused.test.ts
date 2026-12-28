// `trialKit` asks the package's types about the examples it keeps: one they refuse gives way to the
// next that drew, unless nothing else did. The browser and the types are fakes that answer from the
// codes; the package and its components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../src/compile/index.ts';
import type { DrawnExample } from '../../../../src/kit/ports/draw.ts';
import {
  describedOf,
  drawing,
  examplesOf,
  npmProject,
  type Page,
  piece,
  trial,
} from './trial-fixtures.ts';

/** A component whose full example adds `attrs`. */
const withFull = (name: string, attrs: string): DescribedComponent => ({
  ...piece(name, name),
  full: { title: 'Default', code: `<${name}${attrs}>${name}</${name}>`, imports: [name] },
});

const GAUGE = withFull('Gauge', ' rows={[0]} size={0}');
const SHELF = withFull('Shelf', ' rows={[0]}');
const NOTE = piece('Note', 'Note words');

/** The box of a gauge or a shelf is empty until a prop fills it. */
const emptyAtRest = ({ code }: Page): Partial<DrawnExample> => ({
  blank: code.includes('={') ? [] : ['Gauge', 'Shelf'],
});

const codesOf = (project: string, name: string): string[] =>
  examplesOf(project, name).map((one) => one.code);

/** The trial of `components`, whose package's types refuse `rejects`. */
async function tried(components: DescribedComponent[], rejects: string[]) {
  const project = npmProject(components);
  const { draw, typed } = drawing(emptyAtRest, [], rejects);
  const report = await trial(project, describedOf(components), draw);
  return { project, report, typed };
}

const ROWS = '<Gauge rows={[0]}>Gauge</Gauge>';
const SIZE = '<Gauge size={0}>Gauge</Gauge>';

test('a kept example the types refuse gives way to the next that drew, which is asked too', async () => {
  const { project, report, typed } = await tried([GAUGE, NOTE], [ROWS]);
  const note = '<Note>Note words</Note>';
  assert.deepEqual(codesOf(project, 'Gauge'), [SIZE]);
  assert.deepEqual(codesOf(project, 'Note'), [note]);
  assert.deepEqual(typed, [
    [ROWS, note],
    [SIZE, note],
  ]);
  assert.deepEqual(report.open, []);
});

test('what the types take is asked once and stays', async () => {
  const { project, typed } = await tried([GAUGE, NOTE], []);
  assert.deepEqual(codesOf(project, 'Gauge'), [ROWS]);
  assert.equal(typed.length, 1);
});

test('a component whose every example is refused keeps the one it had, and is not open', async () => {
  const kept = '<Shelf rows={[0]}>Shelf</Shelf>';
  const { project, report } = await tried(
    [SHELF],
    [kept, '<Shelf>Shelf</Shelf>', '<Shelf><button type="button">Shelf</button></Shelf>'],
  );
  assert.deepEqual(codesOf(project, 'Shelf'), [kept]);
  assert.deepEqual(report.open, []);
});

test('one with a single example is asked once, refused or not', async () => {
  const only = '<Note>Note words</Note>';
  const { project, report, typed } = await tried([NOTE], [only]);
  assert.deepEqual(codesOf(project, 'Note'), [only]);
  assert.equal(typed.length, 1);
  assert.deepEqual(report.open, []);
});
