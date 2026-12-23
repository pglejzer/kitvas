import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeFloating } from '../../../kits/kitvas-ui/tsx/shared/place/place.ts';

const view = { width: 400, height: 600 };
const panel = { width: 120, height: 200 };

test('goes below the anchor, from its start edge, when it fits', () => {
  const anchor = { left: 40, top: 100, right: 100, bottom: 130 };
  assert.deepEqual(placeFloating({ anchor, panel, view, align: 'start' }), {
    left: 40,
    top: 134,
    maxHeight: 600 - 130 - 4 - 16,
  });
});

test('goes above when below is too short and above has more room', () => {
  const anchor = { left: 40, top: 480, right: 100, bottom: 510 };
  const placed = placeFloating({ anchor, panel, view, align: 'start' });
  assert.equal(placed.top, 480 - 4 - 200);
  assert.equal(placed.maxHeight, 480 - 4 - 16);
});

test('stays below and shrinks when neither side fits and below has more room', () => {
  const anchor = { left: 40, top: 100, right: 100, bottom: 130 };
  const placed = placeFloating({
    anchor,
    panel: { width: 120, height: 900 },
    view,
    align: 'start',
  });
  assert.equal(placed.top, 134);
  assert.equal(placed.maxHeight, 450);
});

test('uses the anchor end edge when the start edge would leave the view', () => {
  const anchor = { left: 320, top: 100, right: 380, bottom: 130 };
  assert.equal(placeFloating({ anchor, panel, view, align: 'start' }).left, 260);
});

test('uses the anchor start edge when the end edge would leave the view', () => {
  const anchor = { left: 20, top: 100, right: 60, bottom: 130 };
  assert.equal(placeFloating({ anchor, panel, view, align: 'end' }).left, 20);
});

test('keeps a panel wider than either side inside the margins', () => {
  const anchor = { left: 200, top: 100, right: 260, bottom: 130 };
  const placed = placeFloating({
    anchor,
    panel: { width: 500, height: 50 },
    view,
    align: 'start',
  });
  assert.equal(placed.left, 16);
});
