// The swap without the editor, as a guest's page uses it: no history, no selection, a page behind a
// tunnel. The editor's side of the same steps is in `edit/sync/live-frame.test.ts`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Frame } from '../../../../../client/studio/frames.ts';
import { frameAddress } from '../../../../../client/studio/live/swap/frame-address.ts';
import { createFrameSwaps } from '../../../../../client/studio/live/swap/frame-swaps.ts';
import { fakeClock } from '../../../../helpers/studio/fake-clock.ts';

const HASH = `#kitvas=${'c'.repeat(20)}&studio=443`;
const at = (version: number, live = ''): string =>
  `https://quiet-lake.trycloudflare.com/f/key1/draft/v${version}/html/index.html?state=default${live}${HASH}`;

function setup() {
  const clock = fakeClock();
  const frame: Frame = {
    role: 'current',
    channel: 'c'.repeat(20),
    element: { src: at(2) } as HTMLIFrameElement,
    ready: true,
  };
  const swaps: [number, string | undefined][] = [];
  const leaves: number[] = [];
  const made = createFrameSwaps({
    after: clock.after,
    swap: (_, live, script) => swaps.push([live, script]),
    leave: (_, live) => leaves.push(live),
    frames: () => [frame],
    address: ({ element }, build) => frameAddress(element.src, { ...build, state: 'default' }),
  });
  return { clock, frame, swaps, leaves, made };
}

test('a build of the version shown goes in place: the page, and so its scroll, stays', () => {
  const { clock, frame, swaps, made } = setup();
  made.take({ version: 2, script: 'aa' });
  assert.deepEqual(swaps, [[1, 'aa']]);
  made.ready(frame, 1);
  assert.equal(frame.element.src, at(2));
  assert.equal(frame.ready, true);
  assert.equal(clock.pending(), 0);
});

test('a second build while one is on its way goes in after it, and is the one waited for', () => {
  const { clock, frame, swaps, made } = setup();
  made.take({ version: 2, script: 'aa' });
  made.take({ version: 2, script: 'bb' });
  assert.deepEqual(swaps, [
    [1, 'aa'],
    [2, 'bb'],
  ]);
  made.swapped(frame, 1, 'failed');
  assert.equal(frame.element.src, at(2), 'the older build decides nothing any more');
  assert.equal(clock.pending(), 1, 'the newer one is still waited for');
  made.ready(frame, 2);
  assert.equal(clock.pending(), 0);
});

test('a swap that failed loads the page again at its scroll', () => {
  const { frame, made } = setup();
  made.take({ version: 2, script: 'aa' });
  made.swapped(frame, 1, 'failed', { x: 0, y: 740 });
  assert.equal(frame.element.src, `${at(2, '&live=1')}&scroll=0,740`);
  assert.equal(frame.ready, false);
});

test('another version is loaded once the page said where it is scrolled', () => {
  const { frame, swaps, leaves, made } = setup();
  made.take({ version: 3, script: 'cc' });
  assert.deepEqual([swaps, leaves], [[], [1]]);
  made.swapped(frame, 1, 'failed', { x: 0, y: 90 });
  assert.equal(frame.element.src, `${at(3, '&live=1')}&scroll=0,90`);
});

test('a card held by a gesture is asked for the same build again once it is free', () => {
  const { frame, swaps, made } = setup();
  made.take({ version: 2, script: 'aa' });
  made.swapped(frame, 1, 'held');
  made.swapped(frame, 1, 'free');
  assert.deepEqual(swaps, [
    [1, 'aa'],
    [1, 'aa'],
  ]);
});
