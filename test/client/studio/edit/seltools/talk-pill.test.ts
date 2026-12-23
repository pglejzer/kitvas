// Which talk the pill at the element shows, in which state, and when it goes before variants.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { talkAt } from '../../../../../client/studio/edit/ai/marks.ts';
import type { Work } from '../../../../../client/studio/edit/ai/talk/at-work.ts';
import type { Talk } from '../../../../../client/studio/edit/ai/talk/talk.ts';
import { createTalkPill, talkSince } from '../../../../../client/studio/edit/seltools/talk-pill.ts';
import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';
import { standing } from '../../../frame/fake-page.ts';
import { heard, message, nobody } from '../ai/talk/message-setup.ts';

const tree = [
  { id: 'card', parent: null, name: 'Card', count: 1 },
  { id: 'card/row', parent: 'card', name: 'Row', count: 1 },
  { id: 'card/row/word', parent: 'card/row', name: 'Word', count: 1 },
  { id: 'foot', parent: null, name: 'Foot', count: 1 },
];

const talk = (id: string, state: Talk['state'], ...elements: string[]): Talk => ({
  id,
  state,
  elements,
  step: '',
  by: 'AI',
  team: false,
  parts: [],
});

test('the talk of the selected element shows, in its state', () => {
  for (const state of ['waiting', 'working', 'choice'] as const) {
    assert.equal(talkAt([talk('a', state, 'card')], ['card'], tree)?.state, state);
  }
});

test('a selected child of a talk element shows that talk', () => {
  assert.equal(talkAt([talk('a', 'choice', 'card')], ['card/row/word'], tree)?.id, 'a');
});

test('only the first selected element counts, and a parent of a talk element shows none', () => {
  const talks = [talk('a', 'choice', 'card/row')];
  assert.equal(talkAt(talks, ['card'], tree), null);
  assert.equal(talkAt(talks, ['foot', 'card/row'], tree), null);
  assert.equal(talkAt(talks, [], tree), null);
});

test('a talk at work shows before a newer one, else the newest', () => {
  const waiting = talk('new', 'waiting', 'card');
  const choice = talk('old', 'choice', 'card');
  assert.equal(talkAt([waiting, choice], ['card'], tree)?.id, 'new');
  assert.equal(talkAt([waiting, talk('run', 'working', 'card')], ['card'], tree)?.id, 'run');
});

const request = (id: string, patch: Partial<RequestView> = {}): RequestView => ({
  id,
  kind: 'say',
  elements: ['card'],
  context: { width: null, state: null, option: null },
  text: 'Make it stand out',
  version: 2,
  at: '2026-11-24T10:00:00.000Z',
  status: 'answered',
  note: null,
  stale: false,
  answer: null,
  ai: { model: 'sonnet', effort: 'medium' },
  follows: null,
  images: [],
  steps: [],
  changed: false,
  decision: null,
  by: null,
  team: false,
  parts: [],
  ...patch,
});

test('a talk newer than the variants goes before them, an older undecided change does not', () => {
  // Newest first: the message sent after the variants, the variants, the change before them.
  const requests = [
    request('after', { status: 'taken' }),
    request('variants'),
    request('before', { changed: true }),
  ];
  assert.equal(talkSince(requests, 'variants', ['card/row'], tree), true);
  assert.equal(talkSince(requests.slice(1), 'variants', ['card/row'], tree), false);
  assert.equal(talkSince(requests, 'variants', ['foot'], tree), false);
});

/** A node the pill makes: it keeps what is set on it; nothing is ever heard. */
const node = () => ({
  textContent: '',
  title: '',
  hidden: false,
  disabled: false,
  setAttribute: () => undefined,
  addEventListener: () => undefined,
  append: () => undefined,
});

/** The pill of a change nobody decided on: itself, then its words, Stop, Keep, Undo and "What to fix". */
function choicePill(work: Work): ReturnType<typeof node>[] {
  const made: ReturnType<typeof node>[] = [];
  const document = {
    createElement: () => {
      const one = node();
      made.push(one);
      return one;
    },
    getElementById: () => null,
  };
  const none = () => undefined;
  standing({ document }, () => {
    const pill = createTalkPill({ stop: none, keep: none, undo: none, fix: none });
    pill.render(talk('a', 'choice', 'card'), work);
  });
  return made;
}

test('after a change the pill still says whose it is', () => {
  const words = choicePill({ requests: [], listening: heard })[1];
  assert.deepEqual([words?.textContent, words?.hidden], ['ai.markChoice', false]);
});

test('"What to fix" is off while nobody listens; Keep and Undo too while a message is at work', () => {
  const off = (work: Work): [boolean, string][] =>
    choicePill(work)
      .slice(3)
      .map((one) => [one.disabled, one.title]);
  const on = [false, ''];
  assert.deepEqual(off({ requests: [], listening: heard }), [on, on, on]);
  assert.deepEqual(off({ requests: [], listening: nobody }), [on, on, [true, 'ai.status.connect']]);
  const rest = [true, 'ai.atWork'];
  assert.deepEqual(off({ requests: [message()], listening: heard }), [rest, rest, rest]);
});
