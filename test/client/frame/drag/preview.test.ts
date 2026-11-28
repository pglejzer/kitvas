// What a drag shows on the page's own elements, by animations only: the dragged elements dimmed,
// and the elements of a move the page took out onto the board hidden (plan 31) until the answer.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dim, hide } from '../../../../client/frame/drag/motion/preview.ts';

type Seen = { looks: Keyframe[][]; cancelled: number };

/** An element that keeps the animations run on it, and how many of them were cancelled. */
function fake(): { element: Element; seen: Seen } {
  const seen: Seen = { looks: [], cancelled: 0 };
  const element = {
    animate(frames: Keyframe[], options: KeyframeAnimationOptions) {
      assert.deepEqual(options, { duration: 1, fill: 'forwards' });
      seen.looks.push(frames);
      return {
        cancel: () => {
          seen.cancelled += 1;
        },
      };
    },
  };
  return { element: element as unknown as Element, seen };
}

test('the elements of a move taken out of the page hide, each one, until the answer', () => {
  const one = fake();
  const two = fake();
  const show = hide([one.element, two.element]);
  for (const { seen } of [one, two]) {
    assert.deepEqual(seen.looks, [[{ display: 'none' }, { display: 'none' }]]);
    assert.equal(seen.cancelled, 0);
  }
  show();
  assert.deepEqual([one.seen.cancelled, two.seen.cancelled], [1, 1]);
  // An element that cannot animate is left as it is.
  hide([{} as unknown as Element])();
});

test('the dragged elements dim the same way, and the answer takes it back', () => {
  const one = fake();
  dim([one.element])();
  assert.deepEqual(one.seen.looks, [[{ opacity: 0.4 }, { opacity: 0.4 }]]);
  assert.equal(one.seen.cancelled, 1);
});
