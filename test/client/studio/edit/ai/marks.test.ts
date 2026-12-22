import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_NAME } from '../../../../../client/channel/edit-protocol.ts';
import {
  answeredIds,
  claudeMarks,
  talkAt,
  talkWords,
} from '../../../../../client/studio/edit/ai/marks.ts';
import type { Talk } from '../../../../../client/studio/edit/ai/talk/talk.ts';
import type { RequestStatus } from '../../../../../src/studio/api/requests/request-schemas.ts';

const node = (id: string, parent: string | null) => ({ id, parent, name: id, count: 1 });

const base = {
  editing: true,
  selection: [] as string[],
  talks: [] as Pick<Talk, 'state' | 'elements' | 'step' | 'team' | 'parts'>[],
  tree: [
    node('a', null),
    node('a/b', 'a'),
    node('a/b/c', 'a/b'),
    node('a/d', 'a'),
    node('e', null),
  ],
};

const say = (key: string, params?: Record<string, string | number>): string =>
  params ? `${key}:${Object.values(params).join(':')}` : key;

const talk = (state: Talk['state'], elements: string[], step = '') => ({
  state,
  elements,
  step,
  team: false,
  parts: [],
});

const team = (elements: string[], parts: Talk['parts'] = []) => ({
  ...talk('working', elements),
  team: true,
  parts,
});

const part = (
  title: string,
  state: Talk['parts'][number]['state'],
  ...elements: string[]
): Talk['parts'][number] => ({ title, state, elements, step: null });

const marksOf = (patch: Partial<typeof base>) => claudeMarks({ ...base, ...patch }, say);

const still = (id: string) => ({ id, motion: false, label: '', tone: 0 });

test('the selection alone is not marked', () => {
  assert.deepEqual(marksOf({ selection: ['a'] }), []);
});

test('only a talk at work has words; a waiting or changed one is a still ring', () => {
  const talks = [
    talk('working', ['a/b'], 'changing the page'),
    talk('waiting', ['a/d']),
    talk('choice', ['e']),
  ];
  assert.deepEqual(marksOf({ talks }), [
    { id: 'a/b', motion: true, label: 'ai.markStep:changing the page', tone: 0 },
    still('a/d'),
    still('e'),
  ]);
  assert.deepEqual(marksOf({ talks: [talk('working', ['a'])] }), [
    { id: 'a', motion: true, label: 'ai.markWorking', tone: 0 },
  ]);
});

test('no words on the frame of the talk the pill at the selection shows', () => {
  const talks = [talk('working', ['a'])];
  assert.deepEqual(marksOf({ talks, selection: ['a/b'] }), [
    { id: 'a', motion: true, label: '', tone: 0 },
  ]);
  // Edit off, or another selection: no pill, so the frame says it.
  const said = [{ id: 'a', motion: true, label: 'ai.markWorking', tone: 0 }];
  assert.deepEqual(marksOf({ talks, selection: ['a/b'], editing: false }), said);
  assert.deepEqual(marksOf({ talks, selection: ['e'] }), said);
});

test('several elements get one frame, on the nearest element that holds them all', () => {
  const on = (...elements: string[]) =>
    marksOf({ talks: [talk('waiting', elements)] }).map((mark) => mark.id);
  assert.deepEqual(on('a/b/c', 'a/d'), ['a']);
  assert.deepEqual(on('a/b', 'a/b/c'), ['a/b']);
  // Nothing holds two parts at the top of the page: each gets its own.
  assert.deepEqual(on('a', 'e'), ['a', 'e']);
});

test('one element once: the talk at work wins', () => {
  const marks = marksOf({ talks: [talk('waiting', ['a']), talk('working', ['a'])] });
  assert.deepEqual(marks, [{ id: 'a', motion: true, label: 'ai.markWorking', tone: 0 }]);
});

test('before the split a team is on its message, or on every section with the words once', () => {
  const sharing = (id: string, label: string) => ({ id, motion: true, label, tone: 0 });
  assert.deepEqual(marksOf({ talks: [team(['a/b'])] }), [sharing('a/b', 'ai.team.sharing')]);
  // A thing of the board is no part of the page.
  const tree = [...base.tree, node('board/Card:div', null)];
  assert.deepEqual(marksOf({ talks: [team([])], tree }), [
    sharing('a', 'ai.team.sharing'),
    sharing('e', ''),
  ]);
});

test('each part that has not ended has its own frame, colour and words, pill or not', () => {
  const parts = [
    part('Top', 'done', 'a/b'),
    { ...part('Prices', 'working', 'a/b/c', 'a/d'), step: 'changing' as const },
    part('Foot', 'waiting', 'e'),
  ];
  const marks = marksOf({ talks: [team(['a', 'e'], parts)], selection: ['a'] });
  assert.deepEqual(marks, [
    { id: 'a', motion: true, label: 'ai.team.mark:Prices:ai.step.changing', tone: 2 },
    { id: 'e', motion: true, label: 'ai.team.mark:Foot:ai.work.starts', tone: 3 },
  ]);
});

test('once every part ended the message is marked again, for the check of the whole', () => {
  const parts = [part('Top', 'done', 'a'), part('Foot', 'failed', 'e')];
  assert.deepEqual(marksOf({ talks: [team(['a', 'e'], parts)] }), [
    { id: 'a', motion: true, label: 'ai.team.closing', tone: 0 },
    { id: 'e', motion: true, label: '', tone: 0 },
  ]);
});

test('a team at work is said as sharing out, parts done of all, then the check', () => {
  const words = (...parts: Talk['parts'][number][]) => talkWords(team([], parts), say);
  assert.equal(words(), 'ai.team.sharing');
  assert.equal(
    words(part('a', 'done', 'a'), part('b', 'failed', 'e'), part('c', 'working', 'a')),
    'ai.team.parts:1:3',
  );
  assert.equal(words(part('a', 'done', 'a'), part('b', 'stopped', 'e')), 'ai.team.closing');
});

test('an element that left the page is marked on the nearest one around it', () => {
  const on = (...elements: string[]) =>
    marksOf({ talks: [talk('choice', elements)] }).map((mark) => mark.id);
  assert.deepEqual(on('a/b/gone'), ['a/b']);
  // Two levels gone.
  assert.deepEqual(on('a/gone/gone'), ['a']);
  // Its whole section is gone.
  assert.deepEqual(on('gone'), []);
  assert.deepEqual(on('gone/child'), []);
});

test('the pill finds the talk of an element that left from the one around it', () => {
  const at = (element: string, selection: string) =>
    talkAt([talk('choice', [element])], [selection], base.tree) !== null;
  assert.equal(at('a/b/gone', 'a/b'), true);
  assert.equal(at('a/gone/gone', 'a'), true);
  // Not from beside it, and nothing stands for a section that left.
  assert.equal(at('a/b/gone', 'a/d'), false);
  assert.equal(at('gone/child', 'a'), false);
});

test('a long label is cut to what the protocol takes', () => {
  const [mark] = claudeMarks({ ...base, talks: [talk('working', ['a'])] }, () =>
    'x'.repeat(MAX_NAME + 20),
  );
  assert.equal(mark?.label.length, MAX_NAME);
  assert.ok(mark?.label.endsWith('…'));
});

const listed = (status: RequestStatus, changed = false) => [
  { id: 'r', status, elements: ['a'], changed },
];

test('the elements of a request that was just answered flash', () => {
  assert.deepEqual(answeredIds(listed('taken'), listed('answered')), ['a']);
  assert.deepEqual(answeredIds(listed('waiting'), listed('answered')), ['a']);
  assert.deepEqual(answeredIds(listed('taken'), listed('failed')), []);
  assert.deepEqual(answeredIds(listed('taken'), listed('dropped')), []);
});

test('a change on the page is not flashed here', () => {
  assert.deepEqual(answeredIds(listed('taken'), listed('answered', true)), []);
});

test('a request first seen answered, or answered before, does not flash again', () => {
  assert.deepEqual(answeredIds([], listed('answered')), []);
  assert.deepEqual(answeredIds(listed('answered'), listed('answered')), []);
});
