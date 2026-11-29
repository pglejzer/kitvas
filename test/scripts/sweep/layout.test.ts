import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Box, type Control, crosses, layoutProblems } from '../../../scripts/sweep/layout.ts';

const box = (x: number, y: number, width = 40, height = 24): Box => ({ x, y, width, height });
const control = (index: number, at: Box, more: Partial<Control> = {}): Control => ({
  index,
  label: `c${index}`,
  box: at,
  hit: true,
  within: [],
  over: false,
  ...more,
});
const view = { width: 390, height: 844 };

test('boxes cross only by more than 2 px both ways', () => {
  assert.equal(crosses(box(0, 0), box(37, 0)), true);
  assert.equal(crosses(box(0, 0), box(38, 0)), false);
  assert.equal(crosses(box(0, 0), box(10, 22)), false);
});

test('two hit controls that cross overlap, unless one holds the other or one is not hit', () => {
  const a = control(0, box(0, 0));
  const crossing = layoutProblems({
    controls: [a, control(1, box(20, 0))],
    view,
    scrollWidth: 390,
  });
  assert.equal(crossing[0]?.rule, 'overlap');
  assert.deepEqual(
    layoutProblems({
      controls: [a, control(1, box(20, 0), { within: [0] })],
      view,
      scrollWidth: 390,
    }),
    [],
  );
  assert.deepEqual(
    layoutProblems({
      controls: [a, control(1, box(20, 0), { hit: false })],
      view,
      scrollWidth: 390,
    }),
    [],
  );
});

test('a hit control that leaves the window is outside, and a wider document scrolls sideways', () => {
  const out = layoutProblems({ controls: [control(0, box(370, 0))], view, scrollWidth: 390 });
  assert.equal(out[0]?.rule, 'outside');
  assert.equal(layoutProblems({ controls: [], view, scrollWidth: 391 })[0]?.rule, 'side-scroll');
});

test('an open menu or a panel over the canvas covers what lies under it without overlapping it', () => {
  const under = control(0, box(0, 0));
  const menu = control(1, box(20, 0), { over: true });
  assert.deepEqual(layoutProblems({ controls: [under, menu], view, scrollWidth: 390 }), []);
  const other = control(2, box(30, 0), { over: true });
  assert.equal(
    layoutProblems({ controls: [menu, other], view, scrollWidth: 390 })[0]?.rule,
    'overlap',
  );
});

test('a control below the fold is in a scroller, not outside the window', () => {
  assert.deepEqual(
    layoutProblems({ controls: [control(0, box(10, 830))], view, scrollWidth: 390 }),
    [],
  );
});
