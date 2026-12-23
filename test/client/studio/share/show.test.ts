// What the host's page says of its screen: nothing while it compares versions.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSayer, type Screen, showOf } from '../../../../client/studio/share/show.ts';
import type { Show } from '../../../../src/shared/values/share.ts';

const SCREEN: Screen = {
  compare: false,
  version: '3',
  state: 'filled',
  width: '1280',
  view: undefined,
  choice: { columns: '2' },
  cards: '2',
};

test('the screen is the version, state, options, width and cards', () => {
  assert.deepEqual(showOf(SCREEN), {
    version: 3,
    state: 'filled',
    choice: { columns: '2' },
    width: 1280,
    cards: 2,
  });
  assert.equal(showOf({ ...SCREEN, view: '1000' })?.width, 1000);
  assert.equal(showOf({ ...SCREEN, cards: undefined })?.cards, 1);
});

test('comparing says no show, and leaving the compare says one', () => {
  const said: Show[] = [];
  const sayer = createSayer((show) => said.push(show));
  sayer.say(showOf(SCREEN));
  sayer.say(showOf(SCREEN));
  assert.equal(said.length, 1);
  sayer.say(showOf({ ...SCREEN, compare: true }));
  sayer.say(showOf({ ...SCREEN, compare: true, version: '2' }));
  assert.equal(said.length, 1);
  sayer.say(showOf(SCREEN));
  assert.equal(said.length, 2);
});

test('a change is said, and a connection that opens again hears it all again', () => {
  const said: Show[] = [];
  const sayer = createSayer((show) => said.push(show));
  sayer.say(showOf(SCREEN));
  sayer.say(showOf({ ...SCREEN, state: 'empty' }));
  sayer.again(showOf({ ...SCREEN, state: 'empty' }));
  assert.deepEqual(
    said.map((show) => show.state),
    ['filled', 'empty', 'empty'],
  );
});
