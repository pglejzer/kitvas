import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { MOVE_PX } from '../../../../client/studio/board/move.ts';
import {
  drags,
  isGround,
  keepsSpace,
  mountPan,
  panScroll,
  panView,
} from '../../../../client/studio/canvas/pan.ts';

/** An element of the canvas by its data attributes. */
const part = (dataset: Record<string, string>): unknown => ({ dataset });

test('the ground is the scroller, the sizer, the world and the board host, and nothing else', () => {
  for (const canvas of ['scroll', 'sizer', 'world']) assert.ok(isGround(part({ canvas })), canvas);
  assert.ok(isGround(part({ board: '[]' })));
  // A thing's figure, its label, a card, the width handle, the shield, a pill: none.
  for (const dataset of [{ thing: 'Card' }, {}, { canvas: 'handle' }, { canvas: 'shield' }]) {
    assert.ok(!isGround(part(dataset)), JSON.stringify(dataset));
  }
  for (const target of [null, undefined, 'world', 7, {}, { dataset: null }]) {
    assert.ok(!isGround(target), String(target));
  }
});

test('a press drags once it has gone MOVE_PX, and the scroll follows it from the press', () => {
  const from = { x: 100, y: 100 };
  assert.ok(!drags(from, { x: 100 + MOVE_PX, y: 100 }));
  assert.ok(!drags(from, { x: 103, y: 102 }));
  assert.ok(drags(from, { x: 100 + MOVE_PX + 1, y: 100 }));
  assert.deepEqual(panScroll({ x: 500, y: 300 }, from, { x: 130, y: 80 }), { x: 470, y: 320 });
});

test('Space shows the shield and the open hand; a drag the closed one', () => {
  assert.deepEqual(panView({ page: false, frame: false, dragging: false }), {
    shield: false,
    cursor: null,
  });
  assert.deepEqual(panView({ page: true, frame: false, dragging: false }), {
    shield: true,
    cursor: 'grab',
  });
  assert.deepEqual(panView({ page: false, frame: false, dragging: true }), {
    shield: true,
    cursor: 'grabbing',
  });
  assert.ok(keepsSpace({ tagName: 'input' }));
  assert.ok(!keepsSpace({ tagName: 'DIV' }));
});

// The pan on a scroller made of an `EventTarget`: what it scrolls and when.

/** The parts of the scroller the pan touches; it is the ground itself. */
class Scroller extends EventTarget {
  dataset = { canvas: 'scroll' };
  scrollLeft = 500;
  scrollTop = 300;
  writes: [number, number][] = [];
  attrs = new Set<string>();
  toggleAttribute(name: string, on: boolean): boolean {
    if (on) this.attrs.add(name);
    else this.attrs.delete(name);
    return on;
  }
  setPointerCapture(): void {}
  scrollTo(x: number, y: number): void {
    this.writes.push([x, y]);
  }
}

type Fake = {
  scroll: Scroller;
  writes: [number, number][];
  attrs: Set<string>;
  ended: number;
  frames: (() => void)[];
};

let fake: Fake;
const saved = new Map<string, PropertyDescriptor | undefined>();
const GLOBALS = ['document', 'window', 'requestAnimationFrame', 'cancelAnimationFrame'];

beforeEach(() => {
  const frames: (() => void)[] = [];
  const scroll = new Scroller();
  fake = { scroll, writes: scroll.writes, attrs: scroll.attrs, ended: 0, frames };
  const values: Record<string, unknown> = {
    document: new EventTarget(),
    window: new EventTarget(),
    requestAnimationFrame: (run: () => void) => frames.push(run),
    cancelAnimationFrame: (id: number) => {
      frames[id - 1] = () => undefined;
    },
  };
  for (const name of GLOBALS) {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value: values[name], configurable: true });
  }
  mountPan(fake.scroll as unknown as HTMLElement, null, () => {
    fake.ended += 1;
  });
});

afterEach(() => {
  for (const name of GLOBALS) {
    const had = saved.get(name);
    if (had) Object.defineProperty(globalThis, name, had);
    else Reflect.deleteProperty(globalThis, name);
  }
});

/** A pointer event at `x`, `y` on the scroller, or on `target` inside it. */
function pointer(type: string, x: number, y: number, fields: Record<string, unknown> = {}): Event {
  const event = new Event(type, { cancelable: true });
  const { target, ...rest } = fields;
  Object.assign(event, { pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: y, ...rest });
  if (target !== undefined) Object.defineProperty(event, 'target', { value: target });
  fake.scroll.dispatchEvent(event);
  return event;
}

/** Runs the frames asked for so far. */
function frame(): void {
  for (const run of fake.frames.splice(0)) run();
}

/** Dispatches a click; `false` when something kept it from the others. */
const click = (): boolean => fake.scroll.dispatchEvent(new Event('click', { cancelable: true }));

test('a plain press on the empty board pans once it has gone MOVE_PX, one scroll a frame', () => {
  pointer('pointerdown', 100, 100);
  pointer('pointermove', 102, 101);
  frame();
  assert.deepEqual(fake.writes, []);
  assert.ok(!fake.attrs.has('data-panning'));
  pointer('pointermove', 110, 100);
  assert.ok(fake.attrs.has('data-panning'));
  // Nothing is written until the frame.
  assert.deepEqual(fake.writes, []);
  frame();
  assert.deepEqual(fake.writes, [[490, 300]]);
  // Two moves in one frame are one write, from where the press began.
  pointer('pointermove', 120, 90);
  pointer('pointermove', 130, 80);
  frame();
  assert.deepEqual(fake.writes, [
    [490, 300],
    [470, 320],
  ]);
  pointer('pointerup', 130, 80, { buttons: 0 });
  assert.ok(!fake.attrs.has('data-panning'));
  assert.equal(fake.ended, 1);
  // The click the pan ends with is its own, once.
  assert.equal(click(), false);
  assert.equal(click(), true);
});

test('a press that did not move is a click for the ground, and no pan', () => {
  pointer('pointerdown', 100, 100);
  pointer('pointermove', 101, 102);
  pointer('pointerup', 101, 102, { buttons: 0 });
  frame();
  assert.deepEqual(fake.writes, []);
  assert.equal(fake.ended, 0);
  assert.equal(click(), true);
});

test('a press on a thing, a label, a card or a control, or one another hand took, never pans', () => {
  const others: unknown[] = [
    part({ thing: 'Card' }),
    part({}),
    part({ canvas: 'handle' }),
    { tagName: 'BUTTON', dataset: {} },
  ];
  for (const target of others) {
    pointer('pointerdown', 100, 100, { target });
    pointer('pointermove', 200, 200, { target });
    frame();
    pointer('pointerup', 200, 200, { target, buttons: 0 });
  }
  // Shift in Edit: the selection rectangle prevented the press's default first.
  const taken = new Event('pointerdown', { cancelable: true });
  taken.preventDefault();
  Object.assign(taken, { pointerId: 1, button: 0, buttons: 1, clientX: 100, clientY: 100 });
  fake.scroll.dispatchEvent(taken);
  pointer('pointermove', 200, 200);
  frame();
  assert.deepEqual(fake.writes, []);
  assert.equal(fake.ended, 0);
});

test('the middle button pans from the press, and a release nobody heard ends it where it is', () => {
  pointer('pointerdown', 100, 100, { button: 1, buttons: 4 });
  assert.ok(fake.attrs.has('data-panning'));
  pointer('pointermove', 101, 100, { buttons: 4 });
  frame();
  assert.deepEqual(fake.writes, [[499, 300]]);
  // Let go outside the window: the next move has no button.
  pointer('pointermove', 150, 100, { buttons: 0 });
  assert.ok(!fake.attrs.has('data-panning'));
  assert.equal(fake.ended, 1);
});

test('a press on the empty board takes the keys from a panel control, so the board hears them', () => {
  class Control {
    blurred = 0;
    blur(): void {
      this.blurred += 1;
    }
  }
  const tile = new Control();
  const had = Object.getOwnPropertyDescriptor(globalThis, 'HTMLElement');
  Object.defineProperty(globalThis, 'HTMLElement', { value: Control, configurable: true });
  Object.defineProperty(fake.scroll, 'ownerDocument', { value: { activeElement: tile } });
  try {
    pointer('pointerdown', 100, 100, { target: { dataset: { canvas: 'card' } } });
    assert.equal(tile.blurred, 0, 'a press on a card leaves it');
    pointer('pointerup', 100, 100);
    pointer('pointerdown', 100, 100);
    assert.equal(tile.blurred, 1);
  } finally {
    if (had) Object.defineProperty(globalThis, 'HTMLElement', had);
    else Reflect.deleteProperty(globalThis, 'HTMLElement');
  }
});
