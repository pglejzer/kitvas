// The talk with the AI tool as rules (`client/studio/edit/ai/talk/talk.ts`): which messages are
// open, what each is at, and which one the next words go on from.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  followingOf,
  stepOf,
  talksNow,
  talksOf,
  toolOf,
} from '../../../../../../client/studio/edit/ai/talk/talk.ts';
import { setAiName } from '../../../../../../client/studio/edit/texts.ts';
import type {
  Listening,
  RequestView,
} from '../../../../../../src/studio/api/requests/request-schemas.ts';
import { heard, nobody } from './message-setup.ts';

const CARD = 'sections/Hero:section/Card';
const TITLE = 'sections/Hero:section/Title';

const message = (id: string, over: Partial<RequestView> = {}): RequestView => ({
  id,
  kind: 'say',
  elements: [CARD],
  context: { width: null, state: null, option: null },
  text: 'Make it calmer',
  version: 1,
  at: '2026-12-22T10:00:00.000Z',
  status: 'answered',
  note: null,
  stale: false,
  answer: { kind: 'done', message: 'Calmer now.' },
  ai: { model: 'sonnet', effort: 'medium' },
  follows: null,
  images: [],
  steps: [],
  changed: true,
  decision: null,
  by: 'Painter',
  team: false,
  parts: [],
  ...over,
});
const states = (requests: readonly RequestView[]) =>
  talksOf(requests).map((talk) => [talk.id, talk.state]);

test('a message waits, is in work, or asks for a choice once it changed the page', () => {
  assert.deepEqual(
    states([
      message('c', { status: 'waiting', changed: false, answer: null, by: null }),
      message('b', { status: 'taken', answer: null }),
      message('a'),
      message('f', { status: 'failed', answer: { kind: 'failed', reason: 'Lost' } }),
    ]),
    [
      ['c', 'waiting'],
      ['b', 'working'],
      ['a', 'choice'],
      ['f', 'choice'],
    ],
  );
});

test('a message that waits while a tool listens is shown at work from the moment it is sent', () => {
  const requests = [
    message('c', { status: 'waiting', changed: false, answer: null }),
    message('a'),
  ];
  const shown = (listening: Listening) =>
    talksNow({ requests, listening }).map((talk) => [talk.id, talk.state]);
  assert.deepEqual(shown(heard), [
    ['c', 'working'],
    ['a', 'choice'],
  ]);
  assert.deepEqual(shown(nobody), [
    ['c', 'waiting'],
    ['a', 'choice'],
  ]);
});

test('a decided message, one that changed nothing and a request without `ai` are no talk', () => {
  assert.deepEqual(
    states([
      message('kept', { decision: 'kept' }),
      message('undone', { decision: 'undone' }),
      message('words', { changed: false }),
      message('old', { ai: null }),
      message('why', { ai: null, kind: 'why', status: 'waiting' }),
    ]),
    [],
  );
});

test('a message a later open or kept one goes on from is not listed; after an undo it is again', () => {
  const first = message('a');
  assert.deepEqual(states([message('b', { status: 'taken', follows: 'a' }), first]), [
    ['b', 'working'],
  ]);
  assert.deepEqual(states([message('b', { follows: 'a' }), first]), [['b', 'choice']]);
  assert.deepEqual(states([message('b', { follows: 'a', decision: 'kept' }), first]), []);
  assert.deepEqual(states([message('b', { follows: 'a', decision: 'undone' }), first]), [
    ['a', 'choice'],
  ]);
});

test('a talk at work says its last step; any other says none', () => {
  const steps: RequestView['steps'] = ['reading', 'changing'];
  assert.equal(stepOf(message('a', { status: 'taken', steps })), 'ai.step.changing');
  assert.equal(stepOf(message('a', { status: 'taken' })), '');
  assert.equal(stepOf(message('a', { steps })), '');
});

test('the tool is the one that took it, else the one that listens, else "AI"', () => {
  const waiting = message('a', { by: null });
  assert.equal(toolOf(message('a')), 'Painter');
  assert.equal(toolOf(waiting), 'ai.nobody');
  setAiName('Sculptor');
  assert.equal(toolOf(waiting), 'Sculptor');
  setAiName(null);
});

test('the next words go on from the newest choice that holds the first selected element', () => {
  const requests = [
    message('c', { elements: [TITLE] }),
    message('b', { elements: [TITLE, CARD] }),
    message('a'),
    message('w', { status: 'waiting', changed: false }),
  ];
  assert.equal(followingOf(requests, [CARD], [])?.id, 'b');
  assert.equal(followingOf(requests, [TITLE, CARD], [])?.id, 'c');
  assert.equal(followingOf(requests, ['sections/Hero:section'], []), null);
  assert.equal(followingOf(requests, [], []), null);
});

test('the next words go on from the element around one that left the page', () => {
  const root = 'sections/Hero:section';
  const tree = [{ id: root, parent: null, name: 'Hero', count: 1 }];
  assert.equal(followingOf([message('a')], [root], tree)?.id, 'a');
});
