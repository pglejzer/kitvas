import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arcs, groupParts, toneAt } from '../../../kits/kitvas-ui/tsx/display/DonutChart/round.ts';
import {
  daysModel,
  edgeOf,
  gridModel,
  moveFocus,
  stepOf,
  thin,
  topOf,
} from '../../../kits/kitvas-ui/tsx/display/Heatmap/cells.ts';

const part = (id: string, value: number) => ({ id, label: id, value });

test('parts come largest first and more than five end in one part for the rest', () => {
  const few = groupParts([part('a', 1), part('b', 3), part('c', 2)], 'Other');
  assert.deepEqual(
    few.map((one) => one.id),
    ['b', 'c', 'a'],
  );
  const many = groupParts(
    ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, index) => part(id, 10 - index)),
    'Rest',
  );
  assert.equal(many.length, 5);
  assert.deepEqual(many[4], { id: 'other', label: 'Rest', value: 6 + 5 + 4 });
});

test('four data colours in a fixed order, then the quiet one, never cycled', () => {
  assert.equal(toneAt(0), 'swatch-teal');
  assert.equal(toneAt(3), 'swatch-coral');
  assert.equal(toneAt(4), 'ink-mid');
  assert.equal(toneAt(9), 'ink-mid');
});

test('arcs run clockwise from the top and give up the gap between parts', () => {
  const [first, second] = arcs([75, 25], 100, 2);
  assert.equal(first?.dash, 73);
  assert.equal(first?.offset, -1);
  assert.equal(second?.dash, 23);
  assert.equal(second?.offset, -76);
});

test('a ring of one part has no gap and a part of 0 draws nothing', () => {
  const [only, none] = arcs([40, 0], 100, 2);
  assert.equal(only?.dash, 100);
  assert.equal(none?.dash, 0);
  assert.deepEqual(
    arcs([0, 0], 100, 2).map((arc) => arc.dash),
    [0, 0],
  );
});

test('a value is a step from 0 to the number of steps, and zero stays alone', () => {
  assert.equal(stepOf(0, 10, 5), 0);
  assert.equal(stepOf(1, 10, 5), 1);
  assert.equal(stepOf(5, 10, 5), 3);
  assert.equal(stepOf(10, 10, 5), 5);
  assert.equal(stepOf(3, 0, 5), 0);
});

test('days fill weeks as columns and weekdays as rows, ending at the latest date', () => {
  // 2026-06-03 is a Wednesday.
  const model = daysModel(
    [
      { date: '2026-05-27', value: 4 },
      { date: '2026-06-03', value: 9 },
      { date: '2026-06-03', value: 1 },
    ],
    2,
  );
  assert.equal(model.cells.length, 7);
  assert.equal(model.cells[0]?.length, 2);
  // Monday first: Wednesday is row 2 of the last column, and nothing stands after it.
  assert.equal(model.cells[2]?.[1]?.value, 10);
  assert.equal(model.cells[2]?.[0]?.value, 4);
  assert.equal(model.cells[3]?.[1], null);
  assert.equal(model.cells[0]?.[1]?.value, 0);
  assert.equal(topOf(model.cells), 10);
  assert.match(model.cells[2]?.[1]?.label ?? '', /Wed, Jun 3, 2026/);
  assert.deepEqual(model.rows, [null, 'Tue', null, 'Thu', null, 'Sat', null]);
});

test('months are named where they begin and never closer than three weeks', () => {
  const data = [{ date: '2026-12-20', value: 1 }];
  const { columns } = daysModel(data, 26);
  const shown = columns.flatMap((name, index) => (name ? [index] : []));
  assert.ok(shown.length >= 5);
  for (let i = 1; i < shown.length; i++) assert.ok((shown[i] ?? 0) - (shown[i - 1] ?? 0) >= 3);
  assert.equal(daysModel([], 26).cells.length, 0);
});

test('a grid takes a value for each pair of names and thins long column names', () => {
  const model = gridModel(['Mon', 'Tue'], ['Morning', 'Noon', 'Night'], [[1, 2, 3], [4]]);
  assert.equal(model.cells[0]?.[2]?.value, 3);
  assert.equal(model.cells[1]?.[1]?.value, 0);
  assert.equal(model.cells[1]?.[0]?.label, 'Tue, Morning');
  assert.deepEqual(model.columns, ['Morning', null, null]);
  assert.deepEqual(thin(['00', '01', '02']), ['00', '01', '02']);
});

test('arrow keys move among cells and stop at the edge and at a blank', () => {
  const cells = [
    [
      { label: 'a', value: 1 },
      { label: 'b', value: 1 },
    ],
    [{ label: 'c', value: 1 }, null],
  ];
  const start = { row: 0, column: 0 };
  assert.deepEqual(moveFocus('ArrowRight', start, cells), { row: 0, column: 1 });
  assert.deepEqual(moveFocus('ArrowDown', start, cells), { row: 1, column: 0 });
  assert.equal(moveFocus('ArrowUp', start, cells), start);
  assert.equal(moveFocus('ArrowDown', { row: 0, column: 1 }, cells).row, 0);
  assert.equal(moveFocus('a', start, cells), start);
});

test('a tooltip near either end of the chart is held inside it', () => {
  assert.equal(edgeOf(0, 20), 'start');
  assert.equal(edgeOf(10, 20), undefined);
  assert.equal(edgeOf(19, 20), 'end');
});
