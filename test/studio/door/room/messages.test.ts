// What a pointer may say of the element under it: an element's own fields and two shares, on a
// card's place alone.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guestMessage } from '../../../../src/studio/door/room/messages.ts';

const card = { on: 'card', width: 390, x: 1, y: 2 };
const over = { id: 'sections/Hero:section/Link', item: 2, x: 0, y: 1 };
const pointer = (at: unknown) => guestMessage(JSON.stringify({ type: 'pointer', at }));

test("a card's place with the element under the pointer passes whole", () => {
  const at = { ...card, over };
  assert.deepEqual(pointer(at), { type: 'pointer', at });
});

test('an odd share, field or id refuses the whole pointer', () => {
  const odd = [{ x: 1.5 }, { y: -0.1 }, { x: '0' }, { z: 1 }, { id: 'x"],*' }, { item: -1 }];
  for (const part of odd) {
    assert.equal(pointer({ ...card, over: { ...over, ...part } }), null, JSON.stringify(part));
  }
});

test('a place in a thing or on the board takes no element', () => {
  assert.equal(pointer({ on: 'thing', name: 'Card2', x: 1, y: 2, over }), null);
  assert.equal(pointer({ on: 'board', x: 1, y: 2, over }), null);
});
