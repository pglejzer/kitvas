// A card that is to load another page (the first change of a session starts a version) is asked
// where it is scrolled first, so the new page opens there.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TAB } from '../../../../../client/studio/edit/sync/tab.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import {
  LEAVE_ANSWER_MS,
  SWAP_ANSWER_MS,
} from '../../../../../client/studio/live/swap/frame-swaps.ts';
import {
  addCards,
  build,
  editState,
  FRAME,
  HERO,
  loaded,
  setup,
  source,
} from './live-frame-setup.ts';

/** An editor whose first change of the session started version 3, which is built now. */
function changed(env = setup()) {
  env.store.set({ edit: editState(3) });
  env.live.hear(build(3));
  return env;
}

test('the first change of a session asks the ready frame to leave and loads it at its scroll', () => {
  const { store, element, frame, swaps, leaves, live } = setup();
  const builds = store.get().builds;
  store.set({ edit: editState(3) });
  live.hear(build(3));
  assert.deepEqual(leaves, [[frame, 1]]);
  assert.deepEqual(swaps, []);
  assert.equal(element.src, FRAME, 'not loaded before it answers');
  live.swapped(frame, 1, 'failed', { x: 0, y: 1305 });
  assert.equal(element.src, `${loaded(FRAME, 1, 3)}&scroll=0,1305`);
  assert.equal(frame.ready, false);
  assert.equal(store.get().builds, builds, 'the card is loading until its page says ready');
  live.ready(frame);
  assert.equal(store.get().builds, builds + 1);
});

test('a frame that does not answer in time is loaded without a scroll', () => {
  const { clock, element, frame, live } = changed();
  clock.advance(LEAVE_ANSWER_MS - 1);
  assert.equal(element.src, FRAME);
  clock.advance(1);
  assert.equal(element.src, loaded(FRAME, 1, 3));
  live.swapped(frame, 1, 'failed', { x: 0, y: 9 });
  assert.equal(element.src, loaded(FRAME, 1, 3), 'a late answer loads nothing again');
});

test('a frame sent to another page while it was asked is not loaded over', () => {
  const { clock, element, frame, leaves } = changed();
  assert.deepEqual(leaves, [[frame, 1]]);
  // The timeline shows an older version in the card.
  const older = FRAME.replace('/v2/', '/v1/');
  element.src = older;
  frame.ready = false;
  clock.advance(LEAVE_ANSWER_MS);
  assert.equal(element.src, older);
});

test('a frame that is not ready is not asked: it loads the new version at once', () => {
  const env = setup();
  env.frame.ready = false;
  changed(env);
  assert.deepEqual(env.leaves, []);
  assert.equal(env.element.src, loaded(FRAME, 1, 3));
});

test('a card that left holds the cards off screen until its page says ready, or 30 s', () => {
  for (const ready of [true, false]) {
    const env = setup();
    const [far] = addCards(env, 0) as [Frame];
    changed(env);
    env.live.swapped(env.frame, 1, 'failed', { x: 0, y: 0 });
    assert.deepEqual(env.leaves, [[env.frame, 1]], 'its page is still loading');
    if (ready) env.live.ready(env.frame);
    else env.clock.advance(SWAP_ANSWER_MS);
    assert.deepEqual(env.leaves.at(-1), [far, 1]);
  }
});

test("a build that comes while a thing's card is leaving moves that card too", () => {
  const env = setup();
  const [card] = addCards(env, 400) as [Frame];
  env.io.thingOf = (one) => (one === card ? 'Card1' : null);
  env.io.things = () => ['Card1'];
  changed(env);
  // A section alone changed: no thing's card would take this build, but this one has not left yet.
  env.live.hear(source({ version: 3, files: { [HERO]: '"new"' }, by: 'editor', tab: TAB }));
  env.live.hear(build(3));
  assert.deepEqual(env.leaves.slice(2), [
    [env.frame, 2],
    [card, 2],
  ]);
});
