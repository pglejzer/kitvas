// The comments as plain data: the open ones counted, one changed, and what a sent text waits for.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  changed,
  isFull,
  numbered,
  openCount,
  sameElement,
  withComment,
  written,
} from '../../../../client/studio/comments/model.ts';
import { MAX_COMMENTS } from '../../../../src/shared/values/share.ts';
import { comment, reply } from '../../../helpers/studio/fake-comments-page.ts';

const ids = (list: readonly { id: string }[]) => list.map((one) => one.id);

test('the count of open comments leaves the done ones out', () => {
  assert.equal(openCount([comment('a'), comment('b', { done: true }), comment('c')]), 2);
  assert.equal(openCount([]), 0);
});

test('a comment changes in its place, a new one goes first and a removed one leaves', () => {
  const list = [comment('b'), comment('a')];
  const edited = withComment(list, 'a', comment('a', { text: 'new words' }));
  assert.deepEqual(ids(edited), ['b', 'a']);
  assert.equal(edited[1]?.text, 'new words');
  assert.deepEqual(ids(withComment(list, 'c', comment('c'))), ['c', 'b', 'a']);
  assert.deepEqual(ids(withComment(list, 'b', null)), ['a']);
  assert.deepEqual(ids(list), ['b', 'a']);
});

test('a comment is numbered by its place counted from the oldest, the done ones too', () => {
  const list = [comment('c'), comment('b', { done: true }), comment('a')];
  assert.deepEqual(
    numbered(list).map(({ n, comment: one }) => [one.id, n]),
    [
      ['c', 3],
      ['b', 2],
      ['a', 1],
    ],
  );
});

test('two refs are one element by their id and copy, and nothing is no element', () => {
  assert.equal(sameElement({ id: 'a' }, { id: 'a', item: 0 }), true);
  assert.equal(sameElement({ id: 'a', item: 1 }, { id: 'a' }), false);
  assert.equal(sameElement({ id: 'a' }, { id: 'b' }), false);
  assert.equal(sameElement(null, null), false);
  assert.equal(sameElement({ id: 'a' }, null), false);
});

test('a draft is full once comments and replies together reach the limit', () => {
  const replies = Array.from({ length: MAX_COMMENTS - 2 }, (_, index) => reply(`r${index}`));
  assert.equal(isFull([comment('a', { replies })]), false);
  assert.equal(isFull([comment('a', { replies }), comment('b')]), true);
});

test('a written text has arrived once a new entry of your own holds exactly it', () => {
  const before = [comment('a', { mine: true, text: 'again' })];
  const arrived = written(before, 'again');
  assert.equal(arrived(before), false);
  assert.equal(arrived([comment('b', { text: 'again' }), ...before]), false);
  assert.equal(arrived([comment('b', { mine: true, text: 'other' }), ...before]), false);
  assert.equal(arrived([comment('b', { mine: true, text: 'again' }), ...before]), true);
});

test('a written reply is looked for among the replies of its comment alone', () => {
  const arrived = written([comment('a'), comment('b')], 'yes', 'a');
  const mine = reply('r', { mine: true, text: 'yes' });
  assert.equal(arrived([comment('a'), comment('b', { replies: [mine] })]), false);
  assert.equal(arrived([comment('a', { replies: [mine] }), comment('b')]), true);
});

test('a changed text has arrived once that very entry holds it', () => {
  const arrived = changed('a', 'new words');
  assert.equal(arrived([comment('a'), comment('b', { text: 'new words' })]), false);
  assert.equal(arrived([comment('a', { text: 'new words' })]), true);
  const inner = changed('a', 'new words', 'r');
  assert.equal(inner([comment('a', { text: 'new words', replies: [reply('r')] })]), false);
  assert.equal(inner([comment('a', { replies: [reply('r', { text: 'new words' })] })]), true);
});
