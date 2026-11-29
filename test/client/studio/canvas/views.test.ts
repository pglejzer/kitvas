import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createJumps,
  freeName,
  jumped,
  MAX_SAVED,
  MAX_TRAIL,
  readSaved,
  type SavedView,
  stepBack,
  type View,
  writeSaved,
} from '../../../../client/studio/canvas/views.ts';

const at = (x: number, y = 0, zoom = 1): View => ({ x, y, zoom });

type Kept = Pick<Storage, 'getItem' | 'setItem'> & { kept: Map<string, string> };

/** A storage that keeps what is written; `broken` throws on every use, as one that is off. */
function storage(broken = false): Kept {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem(key) {
      if (broken) throw new Error('off');
      return kept.get(key) ?? null;
    },
    setItem(key, value) {
      if (broken) throw new Error('off');
      kept.set(key, value);
    },
  };
}

test('a jump pushes the view it leaves, at most 50, and the same view twice once', () => {
  assert.deepEqual(jumped([], at(1)), [at(1)]);
  assert.deepEqual(jumped([at(1)], at(2)), [at(1), at(2)]);
  assert.deepEqual(jumped([at(1), at(2)], at(2)), [at(1), at(2)]);
  const full = Array.from({ length: MAX_TRAIL }, (_, index) => at(index));
  const next = jumped(full, at(99));
  assert.equal(next.length, MAX_TRAIL);
  assert.deepEqual(next[0], at(1));
  assert.deepEqual(next[MAX_TRAIL - 1], at(99));
});

test('Back goes to the view before the last jump, and then the one before it', () => {
  const first = stepBack([at(1), at(2)]);
  assert.deepEqual(first, { trail: [at(1)], to: at(2) });
  assert.deepEqual(stepBack(first?.trail ?? []), { trail: [], to: at(1) });
  assert.equal(stepBack([]), null);
});

test('the canvas tells each jump before it moves, and Back is offered while there is a view', () => {
  let shown = at(0);
  const offered: boolean[] = [];
  const heard: View[] = [];
  const jumps = createJumps({
    view: () => shown,
    go: (to) => {
      shown = to;
    },
    canBack: (on) => offered.push(on),
  });
  jumps.onJump((from) => heard.push(from));
  jumps.jumping();
  shown = at(500, 20, 2);
  jumps.jumping();
  shown = at(900);
  assert.deepEqual(heard, [at(0), at(500, 20, 2)]);
  jumps.back();
  assert.deepEqual(shown, at(500, 20, 2));
  jumps.back();
  assert.deepEqual(shown, at(0));
  // Nothing more to go back to: Back changes nothing and is hidden.
  jumps.back();
  assert.deepEqual(shown, at(0));
  assert.deepEqual(offered, [true, true, true, false]);
});

test('saved views are kept per draft and read back the same', () => {
  const store = storage();
  const saved: SavedView[] = [
    { name: 'Pricing', x: 640.5, y: -1200, zoom: 0.5 },
    { name: 'View 2', x: 0, y: 0, zoom: 1 },
  ];
  writeSaved('pricing-page', saved, store);
  assert.ok(store.kept.has('kitvas.views.pricing-page'));
  assert.deepEqual(readSaved('pricing-page', store), saved);
  assert.deepEqual(readSaved('other-draft', store), []);
});

test('anything unreadable is no saved view, and storage that is off never throws', () => {
  const store = storage();
  for (const text of ['{', '"views"', '{"name":"A"}', 'null']) {
    store.kept.set('kitvas.views.a', text);
    assert.deepEqual(readSaved('a', store), [], text);
  }
  // A view that does not read is left out; the others stay.
  const bad = [
    { name: '', x: 0, y: 0, zoom: 1 },
    { name: 'x'.repeat(41), x: 0, y: 0, zoom: 1 },
    { name: 'No zoom', x: 0, y: 0 },
    { name: 'Zero', x: 0, y: 0, zoom: 0 },
    { name: 'Far', x: 'left', y: 0, zoom: 1 },
    'View',
    { name: 'Good', x: 10, y: 20, zoom: 2 },
  ];
  store.kept.set('kitvas.views.a', JSON.stringify(bad));
  assert.deepEqual(readSaved('a', store), [{ name: 'Good', x: 10, y: 20, zoom: 2 }]);
  const off = storage(true);
  assert.deepEqual(readSaved('a', off), []);
  writeSaved('a', [{ name: 'A', x: 0, y: 0, zoom: 1 }], off);
});

test('at most 20 views are kept, and only their place, zoom and name', () => {
  const store = storage();
  const many = Array.from({ length: MAX_SAVED + 3 }, (_, index) => ({
    name: `View ${index + 1}`,
    x: index,
    y: 0,
    zoom: 1,
    extra: '<b>',
  }));
  writeSaved('a', many, store);
  const read = readSaved('a', store);
  assert.equal(read.length, MAX_SAVED);
  assert.deepEqual(read[0], { name: 'View 1', x: 0, y: 0, zoom: 1 });
});

test('a new view is named with the first number no saved view has', () => {
  const nameOf = (n: number): string => `View ${n}`;
  assert.equal(freeName([], nameOf), 'View 1');
  const two = [
    { name: 'View 1', x: 0, y: 0, zoom: 1 },
    { name: 'View 3', x: 0, y: 0, zoom: 1 },
  ];
  assert.equal(freeName(two, nameOf), 'View 2');
});
