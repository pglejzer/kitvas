import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  dateName,
  monthGrid,
  monthName,
  monthOf,
  moveDate,
  shiftMonth,
} from '../../../kits/kitvas-ui/tsx/input/Calendar/calendar.ts';

test('a month that starts on a Monday begins its first week with the 1st', () => {
  const grid = monthGrid('2026-06');
  assert.equal(grid.length, 6);
  assert.ok(grid.every((week) => week.length === 7));
  assert.equal(grid[0]?.[0], '2026-06-01');
  assert.equal(grid[5]?.[6], '2026-07-12');
});

test('a month that starts on a Sunday begins with the Monday six days before', () => {
  const grid = monthGrid('2026-11');
  assert.equal(grid[0]?.[0], '2026-10-26');
  assert.equal(grid[0]?.[6], '2026-11-01');
});

test('a month at the end of a year shows the first days of the next one', () => {
  const grid = monthGrid('2026-12');
  assert.equal(grid[0]?.[0], '2026-11-30');
  assert.equal(grid[5]?.[6], '2027-01-10');
});

test('February of a leap year has its 29th, and an ordinary one does not', () => {
  assert.ok(monthGrid('2028-02').flat().includes('2028-02-29'));
  assert.ok(!monthGrid('2027-02').flat().includes('2027-02-29'));
});

test('days are added in UTC across months and years', () => {
  assert.equal(addDays('2026-12-30', 7), '2027-01-06');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('months shift across a year', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(monthOf('2026-12-18'), '2026-12');
});

test('arrows move a day or a week, across months', () => {
  assert.equal(moveDate('2026-12-31', 'ArrowRight'), '2027-01-01');
  assert.equal(moveDate('2026-03-01', 'ArrowLeft'), '2026-02-28');
  assert.equal(moveDate('2026-12-30', 'ArrowDown'), '2027-01-06');
  assert.equal(moveDate('2026-01-05', 'ArrowUp'), '2025-12-29');
});

test('Home and End go to the start and end of the week, which begins on Monday', () => {
  assert.equal(moveDate('2026-12-18', 'Home'), '2026-12-14');
  assert.equal(moveDate('2026-12-18', 'End'), '2026-12-20');
  assert.equal(moveDate('2026-12-20', 'Home'), '2026-12-14');
  assert.equal(moveDate('2026-12-14', 'End'), '2026-12-20');
});

test('Page Up and Page Down move a month and keep the day inside a shorter month', () => {
  assert.equal(moveDate('2026-01-31', 'PageDown'), '2026-02-28');
  assert.equal(moveDate('2028-03-31', 'PageUp'), '2028-02-29');
  assert.equal(moveDate('2026-12-18', 'PageDown'), '2027-01-18');
});

test('another key moves nothing', () => {
  assert.equal(moveDate('2026-12-18', 'a'), undefined);
});

test('a day and a month are named in full', () => {
  assert.equal(dateName('2026-12-18'), 'Friday, December 18, 2026');
  assert.equal(monthName('2026-12'), 'December 2026');
});
