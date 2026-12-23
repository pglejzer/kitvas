// The comments on a guest's page, over stand-ins for the panel and the numbers on the page: the
// list, what goes out, the button's count and what stops at the end.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CommentsIo } from '../../../../client/studio/comments/comments.ts';
import { mountGuestComments } from '../../../../client/studio/guest/comments.ts';
import type { CommentView, ElementRef } from '../../../../src/shared/values/share.ts';

const comment = (id: string, more: Partial<CommentView> = {}): CommentView => ({
  id,
  by: 'Anna',
  tone: 1,
  mine: false,
  at: '2026-12-01T10:00:00.000Z',
  text: 'Bigger, please.',
  edited: false,
  element: null,
  gone: false,
  done: false,
  thumbs: { count: 0, mine: false },
  replies: [],
  ...more,
});

type PageIo = Parameters<Parameters<typeof mountGuestComments>[0]['page']>[0];

function setup(wide = true, leaves = true) {
  const attributes = new Map<string, string>();
  const count = { textContent: '' };
  let press: () => void = () => undefined;
  const button = {
    querySelector: () => count,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    addEventListener: (_type: string, listener: () => void) => {
      press = listener;
    },
  };
  const slot = { hidden: true };
  const shown: string[][] = [];
  const numbers: string[][] = [];
  const may: string[] = [];
  const onPage: string[] = [];
  const revealed: ElementRef[] = [];
  const said: unknown[] = [];
  const ids = (list: readonly CommentView[]) => list.map((one) => one.id);
  let io: CommentsIo | undefined;
  let pageIo: PageIo | undefined;
  const comments = mountGuestComments({
    slot: slot as unknown as HTMLElement,
    button: button as unknown as HTMLButtonElement,
    wide,
    panel(given) {
      io = given;
      return {
        show: (list) => void shown.push(ids(list)),
        on: () => undefined,
        may: (what) => void may.push(what),
        reveal: (element) => void revealed.push(element),
      };
    },
    page(given) {
      pageIo = given;
      return {
        show: (list) => void numbers.push(ids(list)),
        may: (what) => void onPage.push(what),
        add: () => undefined,
      };
    },
    say(message) {
      said.push(message);
      return leaves;
    },
    go: () => undefined,
  });
  assert.ok(io && pageIo);
  return {
    comments,
    io,
    pageIo,
    slot,
    attributes,
    count,
    shown,
    numbers,
    may,
    onPage,
    revealed,
    said,
    press: () => press(),
  };
}

test('the panel and the page get the whole list, then one comment changed, added and removed', () => {
  const { comments, shown, numbers } = setup();
  comments.hear({ type: 'comments', comments: [comment('b'), comment('a')] });
  comments.hear({ type: 'comment', id: 'a', comment: comment('a', { text: 'Smaller.' }) });
  comments.hear({ type: 'comment', id: 'c', comment: comment('c') });
  comments.hear({ type: 'comment', id: 'b', comment: null });
  assert.deepEqual(shown, [
    ['b', 'a'],
    ['b', 'a'],
    ['c', 'b', 'a'],
    ['c', 'a'],
  ]);
  assert.deepEqual(numbers, shown);
});

test('an act of the panel or the page goes to the room, and one that did not leave is false', async () => {
  const act = { act: 'add', text: 'Hi', element: null } as const;
  const sent = setup();
  assert.equal(await sent.io.act(act), true);
  assert.equal(await sent.pageIo.act(act), true);
  assert.deepEqual(sent.said, [
    { type: 'comment', act },
    { type: 'comment', act },
  ]);
  assert.equal(await setup(true, false).io.act(act), false);
  assert.equal(sent.io.host, false);
  assert.equal(sent.pageIo.host, false);
});

test('the button counts the comments that are not done, and its name says it', () => {
  const { comments, count, attributes } = setup();
  comments.hear({ type: 'comments', comments: [comment('a'), comment('b', { done: true })] });
  assert.equal(count.textContent, '1');
  assert.equal(attributes.get('aria-label'), 'comments.title, comments.count');
  comments.hear({ type: 'comments', comments: [] });
  assert.equal(count.textContent, '');
});

test('the panel is open at first on a wide page alone, and the numbers stand with it closed', () => {
  assert.equal(setup(true).slot.hidden, false);
  const { comments, slot, attributes, numbers, press } = setup(false);
  comments.hear({ type: 'comments', comments: [comment('a')] });
  assert.equal(slot.hidden, true);
  assert.equal(attributes.get('aria-expanded'), 'false');
  assert.deepEqual(numbers.at(-1), ['a']);
  press();
  assert.equal(slot.hidden, false);
  assert.equal(attributes.get('aria-expanded'), 'true');
  press();
  assert.equal(slot.hidden, true);
  assert.deepEqual(numbers, [['a']]);
});

test('a press on a number of a phone opens the list at the element', () => {
  const { pageIo, slot, attributes, revealed } = setup(false);
  pageIo.open({ id: 'Card:div', item: 2 });
  assert.equal(slot.hidden, false);
  assert.equal(attributes.get('aria-expanded'), 'true');
  assert.deepEqual(revealed, [{ id: 'Card:div', item: 2 }]);
});

test('after the end both parts only read and no number stays', () => {
  const { comments, may, onPage, numbers, slot } = setup();
  comments.hear({ type: 'comments', comments: [comment('a')] });
  comments.end();
  assert.deepEqual(may, ['write', 'read']);
  assert.deepEqual(onPage, ['write', 'read']);
  assert.deepEqual(numbers.at(-1), []);
  assert.equal(slot.hidden, false);
});
