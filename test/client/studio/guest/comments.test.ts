// The comments on a guest's page, over stand-ins for the panel and the marks: the list, what goes
// out, the button's count and what stops at the end.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CommentsIo } from '../../../../client/studio/comments/comments.ts';
import { mountGuestComments } from '../../../../client/studio/guest/comments.ts';
import type { CommentView } from '../../../../src/shared/values/share.ts';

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
  const marked: (string[] | null)[] = [];
  const may: string[] = [];
  const said: unknown[] = [];
  const ids = (list: readonly CommentView[]) => list.map((one) => one.id);
  let io: CommentsIo | undefined;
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
      };
    },
    marks: { show: (list) => void marked.push(list === null ? null : ids(list)) },
    say(message) {
      said.push(message);
      return leaves;
    },
    go: () => undefined,
  });
  assert.ok(io);
  return { comments, io, slot, attributes, count, shown, marked, may, said, press: () => press() };
}

test('the panel gets the whole list, then one comment changed, added and removed', () => {
  const { comments, shown } = setup();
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
});

test('an act goes to the room, and one that did not leave answers false', async () => {
  const act = { act: 'add', text: 'Hi', element: null } as const;
  const sent = setup();
  assert.equal(await sent.io.act(act), true);
  assert.deepEqual(sent.said, [{ type: 'comment', act }]);
  assert.equal(await setup(true, false).io.act(act), false);
  assert.equal(sent.io.host, false);
});

test('the button counts the comments that are not done, and its name says it', () => {
  const { comments, count, attributes } = setup();
  comments.hear({ type: 'comments', comments: [comment('a'), comment('b', { done: true })] });
  assert.equal(count.textContent, '1');
  assert.equal(attributes.get('aria-label'), 'comments.title, comments.count');
  comments.hear({ type: 'comments', comments: [] });
  assert.equal(count.textContent, '');
});

test('the panel is open at first on a wide page alone, and the marks show only while open', () => {
  assert.equal(setup(true).slot.hidden, false);
  const { comments, slot, attributes, marked, press } = setup(false);
  comments.hear({ type: 'comments', comments: [comment('a')] });
  assert.equal(slot.hidden, true);
  assert.equal(attributes.get('aria-expanded'), 'false');
  assert.equal(marked.at(-1), null);
  press();
  assert.equal(slot.hidden, false);
  assert.equal(attributes.get('aria-expanded'), 'true');
  assert.deepEqual(marked.at(-1), ['a']);
  press();
  assert.equal(marked.at(-1), null);
});

test('after the end the panel only reads and no mark comes back', () => {
  const { comments, may, marked, slot, press } = setup();
  comments.hear({ type: 'comments', comments: [comment('a')] });
  comments.end();
  assert.deepEqual(may, ['write', 'read']);
  assert.equal(marked.at(-1), null);
  press();
  press();
  assert.equal(slot.hidden, false);
  assert.equal(marked.at(-1), null);
});
