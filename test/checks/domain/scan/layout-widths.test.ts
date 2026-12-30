import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CHANGES_MAX,
  LayoutWidthsSchema,
  layoutChanges,
  type SeenElement,
} from '../../../../src/checks/domain/scan/layout-widths.ts';

const seen = (over: Partial<SeenElement> = {}): SeenElement => ({
  id: '0-0',
  kind: 'nav',
  text: 'Home Cart',
  shown: true,
  position: 'static',
  direction: 'row',
  columns: 1,
  ground: 'rgb(255, 255, 255)',
  type: '16px',
  area: 100,
  ...over,
});

test('each discrete value that differs is a change; a size is only told beside one', () => {
  assert.deepEqual(layoutChanges([seen()], [seen({ type: '20px', area: 400 })]), {
    elements: 0,
    changes: [],
  });
  const after = seen({
    position: 'fixed',
    direction: 'column',
    columns: 3,
    ground: 'rgb(0, 0, 0)',
    type: '20px',
  });
  const { elements, changes } = layoutChanges([seen()], [after]);
  assert.equal(elements, 1);
  assert.deepEqual(
    changes.map(({ change, before, after: now }) => [change, before, now]),
    [
      ['position', 'static', 'fixed'],
      ['direction', 'row', 'column'],
      ['columns', '1', '3'],
      ['ground', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)'],
    ],
  );
  assert.deepEqual(changes[0]?.text, { pageText: 'Home Cart' });
  assert.deepEqual(changes[0]?.type, { before: '16px', after: '20px' });
});

test('an element that comes or goes is one change, whatever else of it differs', () => {
  const away = seen({ shown: false, position: 'fixed', area: 0 });
  assert.deepEqual(
    layoutChanges([away], [seen()]).changes.map(({ change, before, after }) => [
      change,
      before,
      after,
    ]),
    [['shown', 'hidden', 'shown']],
  );
  // One that is on the page at one width only, and one hidden at both.
  const { changes } = layoutChanges(
    [seen({ position: 'fixed' }), seen({ ...away, id: '0-1' })],
    [],
  );
  assert.deepEqual(
    changes.map(({ change, before, after }) => [change, before, after]),
    [['hidden', 'shown, fixed', 'hidden']],
  );
});

test('an element the page drew anew is the same one by its kind and text', () => {
  assert.equal(layoutChanges([seen()], [seen({ id: '4-0' })]).elements, 0);
  const moved = layoutChanges([seen()], [seen({ id: '4-0', position: 'sticky' })]);
  assert.deepEqual(
    moved.changes.map(({ change }) => change),
    ['position'],
  );
  assert.equal(layoutChanges([seen()], [seen({ id: '4-0', text: 'Help' })]).elements, 2);
});

test('the largest elements come first and the list is cut, not the count', () => {
  const many = Array.from({ length: 30 }, (_, index) => seen({ id: `0-${index}`, area: index }));
  const { elements, changes } = layoutChanges(
    many,
    many.map((one) => ({ ...one, shown: false, area: 0, type: `${one.area}px` })),
  );
  assert.equal(elements, 30);
  assert.equal(changes.length, CHANGES_MAX);
  assert.equal(changes[0]?.type.after, '29px');
});

test('the schema takes what the comparison gives and no key of its own', () => {
  const { changes } = layoutChanges([seen()], [seen({ columns: 2 })]);
  assert.ok(LayoutWidthsSchema.safeParse({ widths: [{ width: 970, changes }] }).success);
  assert.ok(LayoutWidthsSchema.safeParse({ widths: [] }).success);
  assert.ok(!LayoutWidthsSchema.safeParse({ widths: [{ width: 970, changes, more: 1 }] }).success);
});
