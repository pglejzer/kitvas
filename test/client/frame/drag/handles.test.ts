import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ScaleStep } from '../../../../client/channel/structure-protocol.ts';
import {
  createGuides,
  distances,
  labelOf,
  nearestStep,
} from '../../../../client/frame/drag/handles/guides.ts';
import {
  candidatesFor,
  MAGNET,
  propertyOf,
  pxAfter,
  reachOf,
  resolve,
  type Scales,
  snapTo,
  tracksOf,
} from '../../../../client/frame/drag/handles/magnet.ts';

type Box = { left: number; top: number; width: number; height: number };

const step = (scale: string, name: string, px: number): ScaleStep => ({
  name,
  var: `--kit-${scale}-${name}`,
  px,
});

const SPACE = [
  step('space', 'xs', 4),
  step('space', 'sm', 8),
  step('space', 'md', 16),
  step('space', 'lg', 24),
];
const SIZE = [step('size', 'sm', 320), step('size', 'md', 480), step('size', 'lg', 640)];
const SCALES: Scales = { space: SPACE, size: SIZE };

const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  width,
  height,
});
const labels = (property: string, extras = {}): string[] =>
  candidatesFor(property, SCALES, extras).map((candidate) => candidate.label);

// The magnet.

test('the nearest step is found, the earlier of two equally near', () => {
  const candidates = candidatesFor('gap', SCALES);
  assert.equal(snapTo(11, candidates)?.label, 'sm');
  assert.equal(snapTo(13, candidates)?.label, 'md');
  assert.equal(snapTo(12, candidates)?.label, 'sm');
  assert.equal(snapTo(500, candidates)?.label, 'lg');
  assert.equal(snapTo(12, []), undefined);
});

test('a step holds the handle only within the reach of the magnet', () => {
  const candidates = candidatesFor('gap', SCALES);
  assert.equal(snapTo(10, candidates, 2)?.label, 'sm');
  assert.equal(snapTo(14, candidates, 2)?.label, 'md');
  // Three pixels from the nearest step: free.
  assert.equal(snapTo(11, candidates, 2), undefined);
  assert.equal(snapTo(500, candidates, 6), undefined);
  // Of two steps within reach the nearer one holds.
  assert.equal(snapTo(7, candidates, 6)?.label, 'sm');
  assert.equal(snapTo(5, candidates, 6)?.label, 'xs');
});

test('a held value is the step token, previewed as its variable, named with its pixels', () => {
  assert.equal(MAGNET, 6);
  assert.deepEqual(resolve(15, false, candidatesFor('padding-top', SCALES)), {
    value: { token: '--kit-space-md' },
    css: 'var(--kit-space-md)',
    label: 'md · 16px',
  });
});

test('away from every step the handle follows the pointer: the value is its pixels', () => {
  const candidates = candidatesFor('gap', SCALES);
  // 40 is 16 px past the largest step.
  assert.deepEqual(resolve(40.4, false, candidates), {
    value: { raw: '40px' },
    css: '40px',
    label: '40px',
  });
  // With a short reach also between two steps.
  assert.deepEqual(resolve(12, false, candidates, 2).value, { raw: '12px' });
  assert.deepEqual(resolve(12, false, candidates, 4).value, { token: '--kit-space-sm' });
});

test('Shift switches the magnet off: the value is the raw rounded pixels', () => {
  const candidates = candidatesFor('gap', SCALES);
  assert.deepEqual(resolve(15.4, true, candidates), {
    value: { raw: '15px' },
    css: '15px',
    label: '15px',
  });
  assert.deepEqual(resolve(16, true, candidates).value, { raw: '16px' });
  assert.deepEqual(resolve(-5, true, candidates).value, { raw: '0px' });
});

test('a kit without a scale gives raw pixels', () => {
  assert.deepEqual(resolve(10, false, []).value, { raw: '10px' });
});

test('the magnet reaches 6 px on the screen, and all the way for a property a prop covers', () => {
  const none = new Set<string>();
  assert.equal(reachOf('gap', none), 6);
  // The canvas at 50 %: 6 px on the screen are 12 of the element's.
  assert.equal(reachOf('gap', none, 2), 12);
  assert.equal(reachOf('gap', none, 0.5), 3);
  const stepped = new Set(['gap']);
  assert.equal(reachOf('gap', stepped, 2), Number.POSITIVE_INFINITY);
  assert.equal(reachOf('padding-top', stepped), 6);
  // A `gap` prop has no value between two steps: the nearest one holds wherever the pointer is.
  const candidates = candidatesFor('gap', SCALES);
  assert.deepEqual(resolve(40, false, candidates, reachOf('gap', stepped)).value, {
    token: '--kit-space-lg',
  });
  assert.deepEqual(resolve(40, false, candidates, reachOf('gap', none)).value, { raw: '40px' });
});

test('100% and auto are offered for a width only', () => {
  const extras = { auto: 200, full: 900 };
  assert.deepEqual(labels('width', extras), ['sm', 'md', 'lg', 'auto', '100%']);
  assert.deepEqual(labels('height', extras), ['sm', 'md', 'lg']);
  assert.deepEqual(labels('padding-left', extras), ['xs', 'sm', 'md', 'lg']);
  assert.deepEqual(labels('gap', extras), ['xs', 'sm', 'md', 'lg']);
  // Not measured: not offered.
  assert.deepEqual(labels('width'), ['sm', 'md', 'lg']);
});

test('a width is held by 100% and by auto where it comes near them', () => {
  const candidates = candidatesFor('width', SCALES, { auto: 200, full: 900 });
  assert.deepEqual(resolve(897, false, candidates), {
    value: { raw: '100%' },
    css: '100%',
    label: '100% · 900px',
  });
  assert.deepEqual(resolve(203, false, candidates).value, { raw: 'auto' });
  assert.deepEqual(resolve(323, false, candidates).value, { token: '--kit-size-sm' });
  // Twenty pixels short of the full width: free.
  assert.deepEqual(resolve(880, false, candidates).value, { raw: '880px' });
  assert.deepEqual(resolve(897, true, candidates).value, { raw: '897px' });
});

test('sizes are held by the size scale, padding and gap by the space scale', () => {
  const tokens = (property: string): string[] =>
    candidatesFor(property, SCALES).map((candidate) =>
      'token' in candidate.value ? candidate.value.token : candidate.value.raw,
    );
  assert.equal(tokens('width')[0], '--kit-size-sm');
  assert.equal(tokens('height')[0], '--kit-size-sm');
  assert.equal(tokens('padding-block')[0], '--kit-space-xs');
  assert.equal(tokens('gap')[0], '--kit-space-xs');
});

test('the corner changes width and height, every other handle one property', () => {
  assert.deepEqual(tracksOf({ kind: 'size', axis: 'both', sign: 1 }), [
    { property: 'width', axis: 'x', sign: 1 },
    { property: 'height', axis: 'y', sign: 1 },
  ]);
  assert.deepEqual(tracksOf({ kind: 'padding-bottom', axis: 'y', sign: -1 }), [
    { property: 'padding-bottom', axis: 'y', sign: -1 },
  ]);
});

test('Alt moves both sides of a padding together', () => {
  assert.equal(propertyOf('padding-top', true), 'padding-block');
  assert.equal(propertyOf('padding-bottom', true), 'padding-block');
  assert.equal(propertyOf('padding-left', true), 'padding-inline');
  assert.equal(propertyOf('padding-right', true), 'padding-inline');
  assert.equal(propertyOf('padding-top', false), 'padding-top');
  assert.equal(propertyOf('gap', true), 'gap');
  assert.equal(propertyOf('width', true), 'width');
});

test('a drag changes the value along its axis, pixel for pixel, and never under zero', () => {
  const width = { property: 'width', axis: 'x', sign: 1 } as const;
  assert.equal(pxAfter(300, width, { x: 10, y: 0 }, { x: 50, y: 80 }), 340);
  assert.equal(pxAfter(300, width, { x: 10, y: 0 }, { x: 11, y: 0 }), 301);
  const low = { property: 'padding-bottom', axis: 'y', sign: -1 } as const;
  assert.equal(pxAfter(16, low, { x: 0, y: 100 }, { x: 0, y: 90 }), 26);
  assert.equal(pxAfter(16, low, { x: 0, y: 100 }, { x: 0, y: 130 }), 0);
});

// The distance guides.

test('the nearest space step names a distance', () => {
  assert.equal(nearestStep(20, SPACE)?.name, 'md');
  assert.equal(nearestStep(21, SPACE)?.name, 'lg');
  assert.equal(nearestStep(21, []), undefined);
  assert.equal(labelOf(30, SPACE), '30px · lg');
  assert.equal(labelOf(7.6, []), '8px');
});

test('the distance to a box on the right and on the left', () => {
  const from = box(0, 0, 100, 50);
  assert.deepEqual(distances(from, box(130, 10, 40, 20)), [
    { axis: 'x', px: 30, from: { x: 100, y: 20 }, to: { x: 130, y: 20 } },
  ]);
  assert.deepEqual(distances(from, box(-60, 0, 40, 50)), [
    { axis: 'x', px: 20, from: { x: -20, y: 25 }, to: { x: 0, y: 25 } },
  ]);
});

test('the distance to a box above and below', () => {
  const from = box(0, 0, 100, 50);
  assert.deepEqual(distances(from, box(0, -40, 100, 30)), [
    { axis: 'y', px: 10, from: { x: 50, y: -10 }, to: { x: 50, y: 0 } },
  ]);
  assert.deepEqual(distances(from, box(20, 80, 50, 10)), [
    { axis: 'y', px: 30, from: { x: 45, y: 50 }, to: { x: 45, y: 80 } },
  ]);
});

test('a box on a diagonal gives both distances, drawn from the middle of the selected box', () => {
  assert.deepEqual(distances(box(0, 0, 100, 50), box(120, 70, 10, 10)), [
    { axis: 'x', px: 20, from: { x: 100, y: 25 }, to: { x: 120, y: 25 } },
    { axis: 'y', px: 20, from: { x: 50, y: 50 }, to: { x: 50, y: 70 } },
  ]);
});

test('a box inside another gives its inset on every side', () => {
  const parent = box(0, 0, 200, 100);
  assert.deepEqual(distances(box(20, 10, 60, 30), parent), [
    { axis: 'x', px: 20, from: { x: 0, y: 25 }, to: { x: 20, y: 25 } },
    { axis: 'x', px: 120, from: { x: 80, y: 25 }, to: { x: 200, y: 25 } },
    { axis: 'y', px: 10, from: { x: 50, y: 0 }, to: { x: 50, y: 10 } },
    { axis: 'y', px: 60, from: { x: 50, y: 40 }, to: { x: 50, y: 100 } },
  ]);
  // The same from the parent to its child.
  assert.deepEqual(
    distances(parent, box(20, 10, 60, 30)).map((measure) => measure.px),
    [20, 120, 10, 60],
  );
  // An edge on the parent's edge has no inset to show.
  assert.deepEqual(
    distances(box(0, 10, 60, 30), parent).map((measure) => measure.px),
    [140, 10, 60],
  );
});

test('boxes that cross are measured between their edges on each side', () => {
  assert.deepEqual(distances(box(0, 0, 100, 100), box(50, 50, 100, 100)), [
    { axis: 'x', px: 50, from: { x: 0, y: 75 }, to: { x: 50, y: 75 } },
    { axis: 'x', px: 50, from: { x: 100, y: 75 }, to: { x: 150, y: 75 } },
    { axis: 'y', px: 50, from: { x: 75, y: 0 }, to: { x: 75, y: 50 } },
    { axis: 'y', px: 50, from: { x: 75, y: 100 }, to: { x: 75, y: 150 } },
  ]);
});

test('touching boxes and the same box give no distance', () => {
  assert.deepEqual(distances(box(0, 0, 100, 50), box(100, 0, 50, 50)), []);
  assert.deepEqual(distances(box(0, 0, 100, 50), box(0, 0, 100, 50)), []);
});

/** The part of an element the guides use: a box, `closest`, and the overlay's own parts. */
class Fake {
  classes = new Set<string>();
  style: Record<string, string> = {};
  textContent = '';
  rect: Box;
  constructor(rect: Box = box(0, 0, 0, 0)) {
    this.rect = rect;
  }
  get className(): string {
    return [...this.classes].join(' ');
  }
  set className(value: string) {
    this.classes = new Set(value.split(' '));
  }
  classList = {
    toggle: (name: string, force: boolean): void => {
      if (force) this.classes.add(name);
      else this.classes.delete(name);
    },
  };
  getBoundingClientRect(): Box {
    return this.rect;
  }
  closest(): Fake {
    return this;
  }
  setAttribute(): void {}
  attachShadow(): Fake {
    return this;
  }
  append(): void {}
  remove(): void {}
}

test('with the third copy of a list selected, the distances are measured from the third copy', () => {
  const rows = [box(0, 0, 100, 20), box(0, 20, 100, 20), box(0, 40, 100, 20), box(0, 70, 100, 20)];
  const copies = rows.map((rect) => new Fake(rect));
  const parts: Fake[] = [];
  const saved = ['document', 'scrollX', 'scrollY'].map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  );
  const stand = (name: string, value: unknown): void => {
    Object.defineProperty(globalThis, name, { value, configurable: true });
  };
  stand('document', {
    createElement: () => {
      const created = new Fake();
      parts.push(created);
      return created;
    },
    body: new Fake(),
    elementsFromPoint: () => [copies[3]],
  });
  stand('scrollX', 0);
  stand('scrollY', 0);
  try {
    const guides = createGuides();
    const third = copies[2];
    const fourth = { x: 50, y: 80 };
    if (!third) throw new Error('no third copy');
    // `Fake` has the parts of an `Element` the guides read, and no more.
    guides.measure(third as unknown as Element, fourth, []);
    const shown = parts.filter((part) => part.classes.has('label') && !part.classes.has('off'));
    // 10 px from the third row to the fourth; the first row is 50 px away.
    assert.deepEqual(
      shown.map((part) => part.textContent),
      ['10px'],
    );
    guides.dispose();
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
