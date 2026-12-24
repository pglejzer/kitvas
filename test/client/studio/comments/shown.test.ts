// The eye: the tab's kept choice, who hears a change, and a tab with no storage. The module reads
// the choice once, so these tests run in this order.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  commentsShown,
  onCommentsShown,
  showComments,
} from '../../../../client/studio/comments/shown.ts';

const stored = new Map([['kitvas.comments.shown', 'off']]);
let broken = false;
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem(key: string, value: string): void {
      if (broken) throw new Error('blocked');
      stored.set(key, value);
    },
  },
});

test('a page that loads again keeps the numbers off as the tab left them', () => {
  assert.equal(commentsShown(), false);
});

test('a change is kept for the tab and told once to who listens', () => {
  const heard: boolean[] = [];
  onCommentsShown((on) => heard.push(on));
  showComments(true);
  showComments(true);
  assert.deepEqual(heard, [true]);
  assert.equal(stored.get('kitvas.comments.shown'), 'on');
});

test('storage that throws leaves the choice to the page alone', () => {
  broken = true;
  showComments(false);
  assert.equal(commentsShown(), false);
});
