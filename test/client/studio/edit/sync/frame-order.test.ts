import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameOrder, takesNow } from '../../../../../client/studio/edit/sync/frame-order.ts';

const card = (name: string, area: number, selected = false) => ({ name, area, selected });
const names = (items: { name: string }[]): string[] => items.map((item) => item.name);

test('the selection card goes first, even when only partly visible', () => {
  const order = frameOrder([card('big', 900), card('mine', 10, true), card('mid', 300)]);
  assert.deepEqual(names(order), ['mine', 'big', 'mid']);
});

test('visible cards go by visible area, the biggest first', () => {
  const order = frameOrder([card('a', 100), card('b', 500), card('c', 250)]);
  assert.deepEqual(names(order), ['b', 'c', 'a']);
});

test('off-screen cards go last, in their own order', () => {
  const order = frameOrder([card('x', 0), card('a', 5), card('y', 0), card('z', 0)]);
  assert.deepEqual(names(order), ['a', 'x', 'y', 'z']);
});

test('without a selection the visible area alone decides', () => {
  assert.deepEqual(names(frameOrder([card('a', 1), card('b', 2)])), ['b', 'a']);
});

test('when every card is off screen only the selection card takes the build now', () => {
  const items = [card('a', 0), card('mine', 0, true), card('b', 0)];
  assert.deepEqual(names(frameOrder(items)), ['mine', 'a', 'b']);
  assert.deepEqual(names(items.filter(takesNow)), ['mine']);
  assert.deepEqual(names([card('a', 0), card('b', 0)].filter(takesNow)), []);
});
