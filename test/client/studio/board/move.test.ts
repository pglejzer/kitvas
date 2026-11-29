import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { keysOf, MOVE_PX, type MoveDeps, mountMove } from '../../../../client/studio/board/move.ts';

/** A label as `mountMove` uses it: its events, focus and the pointer's capture. */
class FakeLabel extends EventTarget {
  readonly held = new Set<number>();
  readonly focus = (): void => undefined;
  setPointerCapture(id: number): void {
    this.held.add(id);
  }
  hasPointerCapture(id: number): boolean {
    return this.held.has(id);
  }
  releasePointerCapture(id: number): void {
    this.held.delete(id);
  }
}

const saved = {
  window: globalThis.window,
  requestAnimationFrame: globalThis.requestAnimationFrame,
  cancelAnimationFrame: globalThis.cancelAnimationFrame,
};
let frames: (() => void)[] = [];

beforeEach(() => {
  frames = [];
  Object.assign(globalThis, {
    window: new EventTarget(),
    requestAnimationFrame: (run: () => void) => frames.push(run),
    cancelAnimationFrame: () => undefined,
  });
});
afterEach(() => {
  Object.assign(globalThis, saved);
});

/** Runs the frames asked for so far. */
function frame(): void {
  const due = frames;
  frames = [];
  for (const run of due) run();
}

type Held = { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean };

function pointer(type: string, x: number, y: number, held: Held = {}, buttons = 1): Event {
  return Object.assign(new Event(type, { cancelable: true }), {
    pointerId: 1,
    button: 0,
    buttons,
    clientX: x,
    clientY: y,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    ...held,
  });
}

/** A label with `mountMove` on it, at zoom 2, and what its deps heard. */
function mounted(): { label: FakeLabel; heard: unknown[][]; stop: () => void } {
  const label = new FakeLabel();
  const heard: unknown[][] = [];
  const deps: MoveDeps = {
    zoom: () => 2,
    begin: () => heard.push(['begin']),
    step: (dx, dy, keys) => heard.push(['step', dx, dy, keys]),
    end: (dx, dy, keys) => heard.push(['end', dx, dy, keys]),
    cancel: () => heard.push(['cancel']),
    click: (add) => heard.push(['click', add]),
  };
  const stop = mountMove(label as unknown as HTMLElement, deps);
  return { label, heard, stop };
}

const NONE = { free: false, axis: false };

test('the keys of a move: Ctrl or Cmd move freely, Shift keeps one axis', () => {
  const plain = { ctrlKey: false, metaKey: false, shiftKey: false };
  assert.deepEqual(keysOf(plain), NONE);
  assert.deepEqual(keysOf({ ...plain, ctrlKey: true }), { free: true, axis: false });
  assert.deepEqual(keysOf({ ...plain, metaKey: true }), { free: true, axis: false });
  assert.deepEqual(keysOf({ ...plain, shiftKey: true }), { free: false, axis: true });
});

test('a drag tells its way in world pixels once a frame, with the keys the pointer last carried', () => {
  const { label, heard } = mounted();
  label.dispatchEvent(pointer('pointerdown', 10, 10));
  label.dispatchEvent(pointer('pointermove', 30, 10, { ctrlKey: true }));
  frame();
  label.dispatchEvent(pointer('pointermove', 30, 50, { metaKey: true }));
  label.dispatchEvent(pointer('pointermove', 40, 50, { shiftKey: true }));
  frame();
  label.dispatchEvent(pointer('pointerup', 40, 50, {}, 0));
  assert.deepEqual(heard, [
    ['begin'],
    ['step', 10, 0, { free: true, axis: false }],
    ['step', 15, 20, { free: false, axis: true }],
    ['end', 15, 20, { free: false, axis: true }],
  ]);
  assert.equal(label.held.size, 0);
});

test('Ctrl+click and Cmd+click on a label add to the selection, as Shift+click does', () => {
  const { label, heard } = mounted();
  for (const held of [{}, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
    label.dispatchEvent(pointer('pointerdown', 10, 10, held));
    // Less than the drag's distance is still a click.
    label.dispatchEvent(pointer('pointermove', 10 + MOVE_PX - 1, 10, held));
    label.dispatchEvent(pointer('pointerup', 10 + MOVE_PX - 1, 10, held, 0));
  }
  assert.deepEqual(heard, [
    ['click', false],
    ['click', true],
    ['click', true],
    ['click', true],
  ]);
});

test('Esc puts a drag back and nothing after it hears the key; the release does nothing more', () => {
  const { label, heard } = mounted();
  const later: string[] = [];
  label.dispatchEvent(pointer('pointerdown', 10, 10));
  label.dispatchEvent(pointer('pointermove', 40, 10));
  frame();
  window.addEventListener('keydown', () => later.push('heard'));
  const esc = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' });
  window.dispatchEvent(esc);
  label.dispatchEvent(pointer('pointerup', 40, 10, {}, 0));
  assert.deepEqual(heard, [['begin'], ['step', 15, 0, NONE], ['cancel']]);
  assert.equal(esc.defaultPrevented, true);
  assert.deepEqual(later, []);
});

test('a press whose pointer is already gone still starts and ends', () => {
  const { label, heard } = mounted();
  label.setPointerCapture = () => {
    throw new DOMException('No active pointer with the given id is found.', 'NotFoundError');
  };
  label.dispatchEvent(pointer('pointerdown', 10, 10));
  label.dispatchEvent(pointer('pointermove', 30, 10));
  frame();
  label.dispatchEvent(pointer('pointerup', 30, 10, {}, 0));
  assert.deepEqual(heard, [['begin'], ['step', 10, 0, NONE], ['end', 10, 0, NONE]]);
});

test('a move with no button down ends the drag where it is, and a stop cancels a drag', () => {
  const { label, heard, stop } = mounted();
  label.dispatchEvent(pointer('pointerdown', 10, 10));
  label.dispatchEvent(pointer('pointermove', 10, 30));
  label.dispatchEvent(pointer('pointermove', 10, 50, {}, 0));
  label.dispatchEvent(pointer('pointerdown', 10, 10));
  label.dispatchEvent(pointer('pointermove', 30, 10));
  stop();
  // The frame asked for before the end tells nothing.
  frame();
  assert.deepEqual(heard, [['begin'], ['end', 0, 10, NONE], ['begin'], ['cancel']]);
});
