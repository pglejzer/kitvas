// The ask bar's model and the rules of what is typed (redesign spec goal 10; plan 19, task T3;
// Review Focus 4): the modes, the chip, what is sent, and what Enter does.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_REQUEST_TEXT } from '../../../../../client/studio/edit/ai/requests.ts';
import {
  askModel,
  gateAsk,
  isSendKey,
  wordsToSend,
} from '../../../../../client/studio/edit/ask/model.ts';
import { initialState } from '../../../../../client/studio/edit/store.ts';
import type {
  Listening,
  RequestView,
} from '../../../../../src/studio/api/requests/request-schemas.ts';
import { heard, message, nobody } from '../ai/talk/message-setup.ts';

const say = (key: string, params?: Record<string, string | number>): string =>
  params ? `${key}:${JSON.stringify(params)}` : key;

const tree = [
  { id: 'hero', parent: null, name: 'Hero', count: 1 },
  { id: 'hero/btn', parent: 'hero', name: 'Buy now', count: 1, cls: 'button' },
  { id: 'hero/h1', parent: 'hero', name: '', count: 1 },
];

function state(patch: Partial<ReturnType<typeof initialState>>) {
  return { ...initialState('shop'), listening: heard, tree, ...patch };
}

test('outside Edit the bar is off', () => {
  assert.equal(askModel(state({ on: false, selection: ['hero'] }), say).mode, 'off');
});

test('an older version being viewed hides the bar', () => {
  assert.equal(askModel(state({ on: true, viewing: 2, selection: ['hero'] }), say).mode, 'viewing');
});

test('nothing selected: select mode, no chip, and the placeholder says to select', () => {
  const model = askModel(state({ on: true }), say);
  assert.equal(model.mode, 'select');
  assert.equal(model.chip, null);
  assert.equal(model.placeholder, 'ask.placeholder.select');
});

test('several agents need no selection: ready, about the whole page', () => {
  const whole = askModel(state({ on: true, team: true }), say);
  assert.deepEqual(whole, {
    mode: 'ready',
    chip: 'ai.team.whole',
    placeholder: 'ask.placeholder.team',
  });
  const picked = askModel(state({ on: true, team: true, selection: ['hero/btn'] }), say);
  assert.equal(picked.chip, 'Button');
  assert.equal(picked.placeholder, 'ask.placeholder.ready');
});

test('one selected element: ready, the chip is its layer name', () => {
  const model = askModel(state({ on: true, selection: ['hero/btn'] }), say);
  assert.equal(model.mode, 'ready');
  assert.equal(model.chip, 'Button');
  assert.equal(model.placeholder, 'ask.placeholder.ready');
});

test('several selected elements: the chip counts them', () => {
  const model = askModel(state({ on: true, selection: ['hero', 'hero/btn', 'hero/h1'] }), say);
  assert.equal(model.mode, 'ready');
  assert.equal(model.chip, 'ask.chip.many:{"n":3}');
});

test('nobody listens: the bar is closed whatever is selected, with no chip', () => {
  for (const goesOn of [false, true]) {
    const model = askModel(
      state({ on: true, selection: ['hero'], listening: nobody }),
      say,
      goesOn,
    );
    assert.deepEqual(model, {
      mode: 'closed',
      chip: null,
      placeholder: 'ask.placeholder.closed',
    });
  }
  assert.equal(askModel(state({ on: true, listening: nobody }), say).mode, 'closed');
});

test('a message at work: working, also when its tool was not heard since', () => {
  const requests = [message()];
  const model = askModel(state({ on: true, selection: ['hero/btn'], requests }), say);
  assert.equal(model.mode, 'working');
  assert.equal(model.placeholder, 'ask.placeholder.working');
  assert.equal(askModel(state({ on: true, requests, listening: nobody }), say).mode, 'working');
});

test('Preview and an older version come before what the tool does', () => {
  const requests = [message()];
  assert.equal(askModel(state({ on: false, requests }), say).mode, 'off');
  assert.equal(askModel(state({ on: true, viewing: 2, requests }), say).mode, 'viewing');
  assert.equal(askModel(state({ on: true, viewing: 2, listening: nobody }), say).mode, 'viewing');
});

test('a button that asks is off with its reason while nothing can be sent, and comes back', () => {
  const after = (requests: RequestView[], listening: Listening) => {
    const button = { disabled: false, title: 'Ask' };
    gateAsk(button as HTMLButtonElement, { requests, listening });
    return button;
  };
  assert.deepEqual(after([], nobody), { disabled: true, title: 'ai.status.connect' });
  assert.deepEqual(after([message()], heard), { disabled: true, title: 'ai.atWork' });
  assert.deepEqual(after([message()], nobody), { disabled: true, title: 'ai.atWork' });
  const over = [message({ status: 'answered' })];
  assert.deepEqual(after(over, heard), { disabled: false, title: 'Ask' });
});

test('while a talk goes on, the chip and the placeholder say so', () => {
  const model = askModel(state({ on: true, selection: ['hero/btn'] }), say, true);
  assert.equal(model.chip, 'ask.chip.goesOn:{"name":"Button"}');
  assert.equal(model.placeholder, 'ask.placeholder.fix');
});

test('only spaces sends nothing', () => {
  assert.equal(wordsToSend(''), null);
  assert.equal(wordsToSend('   \n\t '), null);
});

test('words are trimmed and sent as they are', () => {
  assert.deepEqual(wordsToSend('  make it bigger  '), { words: 'make it bigger', cut: false });
});

test('1,200 pasted characters are cut at the request limit and say so', () => {
  const prepared = wordsToSend('a'.repeat(1_200));
  assert.equal(MAX_REQUEST_TEXT, 1_000);
  assert.equal(prepared?.words.length, 1_000);
  assert.equal(prepared?.cut, true);
});

test('exactly the limit is not cut', () => {
  assert.equal(wordsToSend('b'.repeat(1_000))?.cut, false);
});

test('Enter sends, except during an IME composition', () => {
  assert.equal(isSendKey({ key: 'Enter' }), true);
  assert.equal(isSendKey({ key: 'Enter', isComposing: true }), false);
  assert.equal(isSendKey({ key: 'Enter', keyCode: 229 }), false);
  assert.equal(isSendKey({ key: 'a' }), false);
});
