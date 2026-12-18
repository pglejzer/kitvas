import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScenes, scenesIssues } from '../../../src/drafts/domain/scenes.ts';

const oven = { id: 'oven', label: 'The oven', at: 0, wait: 3 };
const day = { id: 'day', label: 'Loaves by hour', at: 2.5, wait: 4 };
const file = (scenes: unknown[], section = 'stage') => ({ schemaVersion: 1, section, scenes });
const SECTIONS = ['hero', 'stage'];

test('a good file parses to its section and scenes and has no problem', () => {
  const raw = file([oven, day]);
  assert.deepEqual(parseScenes(raw), { section: 'stage', scenes: [oven, day] });
  assert.deepEqual(scenesIssues(raw, SECTIONS), []);
});

test('a missing file has no problem and no scenes', () => {
  assert.deepEqual(scenesIssues(undefined, SECTIONS), []);
  assert.equal(parseScenes(undefined), null);
});

test('a file that breaks the schema is one problem and no scenes', () => {
  const cases: unknown[] = [
    null,
    'text',
    { ...file([oven]), schemaVersion: 2 },
    { ...file([oven]), extra: 1 },
    file([oven], ''),
    file([]),
    file(Array.from({ length: 13 }, (_, index) => ({ ...oven, id: `s${index}`, at: index }))),
    file([{ ...oven, extra: 1 }]),
    file([{ ...oven, id: 'Oven' }]),
    file([{ ...oven, label: '' }]),
    file([oven, oven]),
    file([oven, { ...day, at: 0 }]),
    file([day, oven]),
    file([{ ...oven, at: -1 }]),
    file([{ ...oven, at: 60.5 }]),
    file([{ ...oven, wait: 0.5 }]),
    file([{ ...oven, wait: 16 }]),
  ];
  for (const raw of cases) {
    assert.deepEqual(scenesIssues(raw, SECTIONS), [
      { path: 'scenes', key: 'draftIssue.scenesInvalid', params: {} },
    ]);
    assert.equal(parseScenes(raw), null);
  }
});

test('the limits themselves are allowed', () => {
  const raw = file([
    { ...oven, at: 0, wait: 1 },
    { ...day, at: 60, wait: 15 },
  ]);
  assert.deepEqual(scenesIssues(raw, SECTIONS), []);
  assert.equal(
    parseScenes(file(Array.from({ length: 12 }, (_, i) => ({ ...oven, id: `s${i}`, at: i })))) !==
      null,
    true,
  );
});

test('a section the layout does not have is a problem at its own path', () => {
  assert.deepEqual(scenesIssues(file([oven], 'missing'), SECTIONS), [
    { path: 'scenes.section', key: 'draftIssue.scenesSection', params: { section: 'missing' } },
  ]);
});
