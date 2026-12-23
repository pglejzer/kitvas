import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  hourOf,
  marksOf,
  nextSlot,
  percentOf,
  sidesOf,
  toneAt,
} from '../../../kits/kitvas-ui/tsx/input/SlotGrid/slots.ts';

const GROUNDS = [
  { from: '07:00', to: '09:18', tone: 'dark' as const },
  { from: '09:18', to: '15:12', tone: 'light' as const },
  { from: '15:12', to: '16:05', tone: 'dusk' as const },
  { from: '16:05', to: '22:00', tone: 'dark' as const },
];

test('a time becomes its full hour and a place on the axis in per cent', () => {
  assert.equal(hourOf('20:00'), 20);
  assert.equal(hourOf('09:30'), 9);
  assert.equal(percentOf('07:00', 7, 22), 0);
  assert.equal(percentOf('14:30', 7, 22), 50);
  assert.equal(percentOf('22:00', 7, 22), 100);
});

test('the tone of an hour is the ground under its middle, light when none covers it', () => {
  assert.equal(toneAt(GROUNDS, 9.5), 'light');
  assert.equal(toneAt(GROUNDS, 8.5), 'dark');
  assert.equal(toneAt(GROUNDS, 15.5), 'dusk');
  assert.equal(toneAt(GROUNDS, 21.5), 'dark');
  assert.equal(toneAt([], 12.5), 'light');
  assert.equal(toneAt(GROUNDS, 22.5), 'light');
});

test('a flag stands on the side of its time that has more room', () => {
  assert.deepEqual(sidesOf(['09:18', '13:40', '15:12', '16:05'], 7, 22), [
    'after',
    'before',
    'before',
    'after',
  ]);
  assert.deepEqual(sidesOf(['21:30'], 7, 22), ['before']);
  assert.deepEqual(sidesOf(['07:30'], 7, 22), ['after']);
});

test('the marks of a slot are the own ones first, then the free, then the taken', () => {
  assert.deepEqual(
    marksOf(5, 3, 2).map((mark) => mark.kind),
    ['yours', 'yours', 'free', 'taken', 'taken'],
  );
  assert.deepEqual(
    marksOf(4, 4, 0).map((mark) => mark.kind),
    ['free', 'free', 'free', 'free'],
  );
  assert.equal(new Set(marksOf(6, 2, 0).map((mark) => mark.key)).size, 6);
});

const ROWS = ['a', 'b', 'c'];
const SLOTS = [
  { id: 'a9', row: 'a', at: '09:00', left: 4 },
  { id: 'a10', row: 'a', at: '10:00', left: 0 },
  { id: 'a11', row: 'a', at: '11:00', left: 3 },
  { id: 'a12', row: 'a', at: '12:00', left: 4 },
  { id: 'b9', row: 'b', at: '09:00', left: 0 },
  { id: 'b11', row: 'b', at: '11:00', left: 2 },
  { id: 'c9', row: 'c', at: '09:00', left: 6 },
  { id: 'c10', row: 'c', at: '10:00', left: 6 },
];

const go = (id: string, key: string, turned = false, need = 2) => {
  const slot = SLOTS.find((candidate) => candidate.id === id);
  assert.ok(slot);
  return nextSlot(SLOTS, ROWS, slot, key, need, turned)?.id;
};

test('along the row an arrow skips the slots that cannot be pressed and stops at the end', () => {
  assert.equal(go('a9', 'ArrowRight'), 'a11');
  assert.equal(go('a11', 'ArrowLeft'), 'a9');
  assert.equal(go('a12', 'ArrowRight'), undefined);
  assert.equal(go('a9', 'ArrowLeft'), undefined);
});

test('across the rows an arrow takes the same hour of the next row that can be pressed', () => {
  assert.equal(go('a11', 'ArrowDown'), 'b11');
  assert.equal(go('a9', 'ArrowDown'), 'c9');
  assert.equal(go('c9', 'ArrowUp'), 'a9');
  assert.equal(go('a12', 'ArrowDown'), undefined);
});

test('on a turned grid the keys swap their axes', () => {
  assert.equal(go('a9', 'ArrowDown', true), 'a11');
  assert.equal(go('a11', 'ArrowUp', true), 'a9');
  assert.equal(go('a11', 'ArrowRight', true), 'b11');
  assert.equal(go('c9', 'ArrowLeft', true), 'a9');
});

test('Home and End go to the first and the last slot of the row that can be pressed', () => {
  assert.equal(go('a11', 'Home'), 'a9');
  assert.equal(go('a9', 'End'), 'a12');
  assert.equal(go('b11', 'Home'), 'b11');
  assert.equal(go('c9', 'Enter'), undefined);
});

test('a slot that is too full for two can still be reached when one place is wanted', () => {
  assert.equal(go('a9', 'ArrowDown', false, 1), 'c9');
  assert.equal(go('a11', 'ArrowDown', false, 1), 'b11');
  assert.equal(go('a9', 'ArrowRight', false, 1), 'a11');
});
