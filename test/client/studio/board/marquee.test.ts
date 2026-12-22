import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { mountMarquee, touchedBy } from '../../../../client/studio/board/marquee.ts';

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
});

test('the rectangle picks every thing whose figure it touches, touching is enough', () => {
  const figures = [
    { name: 'Card', box: box(100, 100, 50, 50) },
    { name: 'Badge', box: box(140, 140, 200, 20) },
    { name: 'Far', box: box(400, 400, 50, 50) },
    // Edge on edge is no touch; a hidden figure has no size.
    { name: 'Edge', box: box(160, 100, 20, 20) },
    { name: 'Hidden', box: box(120, 120, 0, 0) },
  ];
  assert.deepEqual(touchedBy(box(90, 90, 70, 70), figures), ['Card', 'Badge']);
  assert.deepEqual(touchedBy(box(0, 0, 10, 10), figures), []);
});

// The rectangle on a scroller made of an `EventTarget`.

type Drawn = {
  className: string;
  style: Record<string, string>;
  removed: boolean;
  remove(): void;
};

let mode = 'edit';
/** The screen's `data-held` while a message is at work. */
let held: string | undefined;
/** The layer's `--canvas-zoom`; none is 1. */
let zoom = '';
let picked: string[][] = [];
let drawn: Drawn[] = [];
let frames: (() => void)[] = [];
/** The things whose figures are marked `data-touched` now. */
let touched = new Set<string>();

/** The parts of the scroller the rectangle touches; it is the ground, in the mode set above. */
class Scroller extends EventTarget {
  dataset = { canvas: 'scroll' };
  attrs = new Set<string>();
  closest(): { dataset: { mode: string; held: string | undefined } } {
    return { dataset: { mode, held } };
  }
  setPointerCapture(): void {}
  setAttribute(name: string): void {
    this.attrs.add(name);
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
}

let scroll = new Scroller();
let stop: () => void = () => undefined;
const saved = new Map<string, PropertyDescriptor | undefined>();
const GLOBALS = ['document', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'];

/** The things' boxes in world pixels, the layer's own; its corner is at 10, 20 on the screen. */
const BOXES = new Map([
  ['Card', { x: 90, y: 80, width: 50, height: 50 }],
  ['Far', { x: 390, y: 380, width: 50, height: 50 }],
]);

/** A thing's figure: it takes the mark, and nothing measures it. */
const figure = (name: string) => ({
  name,
  element: {
    toggleAttribute(attribute: string, on: boolean): boolean {
      assert.equal(attribute, 'data-touched');
      if (on) touched.add(name);
      else touched.delete(name);
      return on;
    },
  } as unknown as HTMLElement,
});
const FIGURES = [figure('Card'), figure('Far')];

beforeEach(() => {
  mode = 'edit';
  zoom = '';
  picked = [];
  drawn = [];
  frames = [];
  touched = new Set();
  scroll = new Scroller();
  const layer = {
    getBoundingClientRect: () => box(10, 20, 0, 0),
    append: (child: Drawn) => drawn.push(child),
  };
  const values: Record<string, unknown> = {
    document: {
      createElement: (): Drawn => ({
        className: '',
        style: {},
        removed: false,
        remove() {
          this.removed = true;
        },
      }),
    },
    getComputedStyle: () => ({ getPropertyValue: () => zoom }),
    requestAnimationFrame: (run: () => void) => frames.push(run),
    cancelAnimationFrame: () => undefined,
  };
  for (const name of GLOBALS) {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value: values[name], configurable: true });
  }
  stop = mountMarquee({
    scroll: scroll as unknown as HTMLElement,
    layer: layer as unknown as HTMLElement,
    boxes: () => BOXES,
    figures: () => FIGURES,
    pick: (names) => picked.push([...names]),
  });
});

afterEach(() => {
  stop();
  for (const name of GLOBALS) {
    const had = saved.get(name);
    if (had) Object.defineProperty(globalThis, name, had);
    else Reflect.deleteProperty(globalThis, name);
  }
});

/** A pointer event on the empty board; `false` when its default was prevented. */
function pointer(
  type: string,
  x: number,
  y: number,
  fields: Record<string, unknown> = {},
): boolean {
  const event = new Event(type, { cancelable: true });
  const held = { pointerId: 1, button: 0, buttons: 1, shiftKey: true };
  Object.assign(event, { ...held, clientX: x, clientY: y, ...fields });
  return scroll.dispatchEvent(event);
}

const click = (): boolean => scroll.dispatchEvent(new Event('click', { cancelable: true }));

test('Shift and a drag on the empty board in Edit draws the rectangle and picks what it touches', () => {
  // The press is the rectangle's: the pan finds its default prevented.
  assert.equal(pointer('pointerdown', 90, 90), false);
  pointer('pointermove', 93, 92);
  assert.equal(drawn.length, 0);
  pointer('pointermove', 160, 160);
  assert.equal(drawn.length, 1);
  for (const run of frames.splice(0)) run();
  // In the layer's pixels, from its corner at 10, 20.
  const style = { transform: 'translate(80px, 70px)', width: '70px', height: '70px' };
  assert.deepEqual(drawn[0]?.style, style);
  pointer('pointerup', 160, 160, { buttons: 0 });
  assert.deepEqual(picked, [['Card']]);
  assert.equal(drawn[0]?.removed, true);
  // The click the drag ends with never reaches the ground, which would clear what was picked.
  assert.equal(click(), false);
});

test('a Shift press that does not move stays a click, and nothing is picked', () => {
  pointer('pointerdown', 90, 90);
  pointer('pointerup', 91, 91, { buttons: 0 });
  assert.deepEqual(picked, []);
  assert.equal(click(), true);
});

test('no rectangle without Shift, in Preview, while held, off the empty board, or cancelled', () => {
  assert.equal(pointer('pointerdown', 90, 90, { shiftKey: false }), true);
  pointer('pointermove', 300, 300, { shiftKey: false });
  pointer('pointerup', 300, 300, { shiftKey: false, buttons: 0 });
  mode = 'preview';
  assert.equal(pointer('pointerdown', 90, 90), true);
  mode = 'edit';
  held = '';
  assert.equal(pointer('pointerdown', 90, 90), true);
  held = undefined;
  const label = { dataset: {} };
  const onLabel = new Event('pointerdown', { cancelable: true });
  Object.assign(onLabel, { pointerId: 1, button: 0, shiftKey: true, clientX: 90, clientY: 90 });
  Object.defineProperty(onLabel, 'target', { value: label });
  assert.equal(scroll.dispatchEvent(onLabel), true);
  pointer('pointerdown', 90, 90);
  pointer('pointermove', 500, 500);
  pointer('pointercancel', 500, 500, { buttons: 0 });
  assert.equal(drawn.length, 1);
  assert.equal(drawn[0]?.removed, true);
  assert.deepEqual(picked, []);
});

/** Where world point `x`, `y` is on the screen at `scale`: the layer's corner is at 10, 20. */
const onScreen = (x: number, y: number, scale: number): [number, number] => [
  10 + x * scale,
  20 + y * scale,
];

/** Draws the frames asked for so far. */
const draw = (): void => {
  for (const run of frames.splice(0)) run();
};

for (const scale of [1, 0.1, 4]) {
  test(`at zoom ${scale} the things the rectangle touches are marked while it is pulled, and unmarked when it leaves them or ends`, () => {
    zoom = String(scale);
    pointer('pointerdown', ...onScreen(80, 70, scale));
    pointer('pointermove', ...onScreen(150, 140, scale));
    draw();
    assert.deepEqual([...touched], ['Card']);
    // Pulled back off the card: it is unmarked.
    pointer('pointermove', ...onScreen(85, 75, scale));
    draw();
    assert.deepEqual([...touched], []);
    pointer('pointermove', ...onScreen(500, 500, scale));
    draw();
    assert.deepEqual([...touched], ['Card', 'Far']);
    pointer('pointerup', ...onScreen(500, 500, scale), { buttons: 0 });
    assert.deepEqual([...touched], []);
  });

  test(`at zoom ${scale} the release picks exactly the things marked`, () => {
    zoom = String(scale);
    const ends: [number, number][] = [
      [150, 140],
      [500, 500],
      [85, 75],
    ];
    const marks: string[][] = [];
    for (const [x, y] of ends) {
      pointer('pointerdown', ...onScreen(80, 70, scale));
      pointer('pointermove', ...onScreen(500, 500, scale));
      pointer('pointermove', ...onScreen(x, y, scale));
      draw();
      marks.push([...touched]);
      pointer('pointerup', ...onScreen(x, y, scale), { buttons: 0 });
    }
    assert.deepEqual(marks, [['Card'], ['Card', 'Far'], []]);
    // The last rectangle touched nothing, and picked nothing.
    assert.deepEqual(picked, marks.slice(0, 2));
  });
}
