import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  hourLabel,
  placeSlots,
  toHours,
} from '../../../kits/kitvas-ui/tsx/shared/time-grid/time-grid.ts';

test('a time becomes hours, minutes as a fraction', () => {
  assert.equal(toHours('08:00'), 8);
  assert.equal(toHours('9:30'), 9.5);
  assert.equal(toHours('13:15'), 13.25);
});

test('an hour label has no leading zero', () => {
  assert.equal(hourLabel(8), '8:00');
  assert.equal(hourLabel(17), '17:00');
});

test('top and height are in hours from the first hour shown', () => {
  const [placed] = placeSlots([{ id: 'a', start: '09:30', end: '11:00' }], 8);
  assert.deepEqual(placed, { id: 'a', top: 1.5, height: 1.5, lane: 0, lanes: 1 });
});

test('items that overlap share the width in lanes', () => {
  const placed = placeSlots(
    [
      { id: 'a', start: '09:00', end: '11:00' },
      { id: 'b', start: '10:00', end: '12:00' },
    ],
    8,
  );
  assert.deepEqual(
    placed.map((item) => [item.id, item.lane, item.lanes]),
    [
      ['a', 0, 2],
      ['b', 1, 2],
    ],
  );
});

test('items that only touch do not overlap and keep the whole width', () => {
  const placed = placeSlots(
    [
      { id: 'a', start: '09:00', end: '10:00' },
      { id: 'b', start: '10:00', end: '11:00' },
    ],
    8,
  );
  assert.deepEqual(
    placed.map((item) => [item.id, item.lane, item.lanes]),
    [
      ['a', 0, 1],
      ['b', 0, 1],
    ],
  );
});

test('a chain of overlaps reuses a lane that has ended and shares one width', () => {
  const placed = placeSlots(
    [
      { id: 'c', start: '10:00', end: '12:00' },
      { id: 'a', start: '08:00', end: '10:00' },
      { id: 'b', start: '09:00', end: '11:00' },
    ],
    8,
  );
  assert.deepEqual(
    placed.map((item) => [item.id, item.lane, item.lanes]),
    [
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 2],
    ],
  );
});

test('a separate group of items does not take the lanes of an earlier group', () => {
  const placed = placeSlots(
    [
      { id: 'a', start: '08:00', end: '10:00' },
      { id: 'b', start: '09:00', end: '10:00' },
      { id: 'c', start: '13:00', end: '14:00' },
    ],
    8,
  );
  assert.deepEqual(
    placed.map((item) => [item.id, item.lanes]),
    [
      ['a', 2],
      ['b', 2],
      ['c', 1],
    ],
  );
});
