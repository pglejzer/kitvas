import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import {
  fromMap,
  MAP_AWAKE_MS,
  MAP_SIZE,
  type Minimap,
  mapOf,
  mountMinimap,
  onMap,
} from '../../../../client/studio/canvas/minimap.ts';
import type { Box, Point } from '../../../../client/studio/canvas/zoom.ts';
import { SKIN_EDITOR_NAVIGATION } from '../../../../src/studio/pages/skin/editor/canvas/navigation.ts';

const box = (x: number, y: number, width: number, height: number): Box => ({ x, y, width, height });

test('the whole area fits in at most 200 by 140 pixels, keeping its shape', () => {
  assert.deepEqual(mapOf(box(-1000, -500, 4000, 2800)), { scale: 0.05, width: 200, height: 140 });
  // Wide: the width decides.
  const wide = mapOf(box(0, 0, 8000, 1000));
  assert.equal(wide.width, MAP_SIZE.width);
  assert.ok(wide.height < MAP_SIZE.height);
  // Tall: the height decides.
  const tall = mapOf(box(0, 0, 1000, 7000));
  assert.equal(tall.height, MAP_SIZE.height);
  assert.ok(tall.width < MAP_SIZE.width);
  assert.deepEqual(mapOf(box(0, 0, 0, 100)), { scale: 0, width: 0, height: 0 });
});

test('a box goes onto the map and a point of the map back into the world', () => {
  const area = box(-1000, -500, 4000, 2800);
  assert.deepEqual(onMap(box(0, 0, 1000, 700), area, 0.05), box(50, 25, 50, 35));
  assert.deepEqual(fromMap({ x: 50, y: 25 }, area, 0.05), { x: 0, y: 0 });
});

test('the map keeps clear of the zoom pill and under the bottom row', () => {
  const rule = /\n\.minimap \{([^}]*)\}/.exec(SKIN_EDITOR_NAVIGATION)?.[1] ?? '';
  assert.match(rule, /bottom: calc\(var\(--st-space-12\) \+ var\(--st-size-control\)/);
  assert.match(rule, /right: var\(--st-space-12\)/);
  // The zoom pill's menu opens upwards over it: the bottom row (layer 3) lies above.
  assert.match(rule, /z-index: 2;/);
});

// The map on a page made of `EventTarget`s.

class Part extends EventTarget {
  className = '';
  hidden = false;
  title = '';
  style: Record<string, string> = {};
  kids: Part[] = [];
  attrs = new Set<string>();
  setAttribute(name: string): void {
    this.attrs.add(name);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.attrs.add(name);
    else this.attrs.delete(name);
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  append(...nodes: Part[]): void {
    this.kids.push(...nodes);
  }
  replaceChildren(...nodes: Part[]): void {
    this.kids = nodes;
  }
  getBoundingClientRect() {
    return { left: 500, top: 300, width: 200, height: 140 };
  }
  setPointerCapture(): void {}
}

const AREA = box(-1000, -500, 4000, 2800);
const GLOBALS = ['document', 'requestAnimationFrame', 'cancelAnimationFrame'];
const saved = new Map<string, PropertyDescriptor | undefined>();
let frames: (() => void)[] = [];
let view = box(0, 0, 1000, 700);
let centred: Point[] = [];
let jumps = 0;
let ended = 0;
let scroll: Part;
let map: Part;
let minimap: Minimap;
/** How often the cards were read (their offsets: a layout read). */
let reads = 0;

beforeEach(() => {
  frames = [];
  view = box(0, 0, 1000, 700);
  centred = [];
  jumps = 0;
  ended = 0;
  reads = 0;
  const values: Record<string, unknown> = {
    // No texts block on this page: every text is its key.
    document: { createElement: () => new Part(), getElementById: () => null },
    requestAnimationFrame: (run: () => void) => frames.push(run),
    cancelAnimationFrame: () => undefined,
  };
  for (const name of GLOBALS) {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value: values[name], configurable: true });
  }
  const region = new Part();
  scroll = new Part();
  const world = {
    querySelectorAll: () => {
      reads += 1;
      return [];
    },
  };
  minimap = mountMinimap({
    region: region as unknown as HTMLElement,
    scroll: scroll as unknown as HTMLElement,
    world: world as unknown as HTMLElement,
    shown: () => true,
    area: () => AREA,
    things: () => [box(-500, 0, 100, 100), box(2000, 0, 100, 100)],
    view: () => view,
    jump: () => {
      jumps += 1;
    },
    centre: (at) => centred.push(at),
    ended: () => {
      ended += 1;
    },
  });
  map = region.kids[0] ?? new Part();
  minimap.draw();
  for (const run of frames.splice(0)) run();
  assert.equal(map.hidden, true, 'nothing moved yet');
  mock.timers.enable({ apis: ['setTimeout'] });
  moveView();
});

/** The view moves (a pan, a scroll, a zoom): the map follows in the next frame. */
function moveView(): void {
  scroll.dispatchEvent(new Event('scroll'));
  for (const run of frames.splice(0)) run();
}

afterEach(() => {
  mock.timers.reset();
  for (const name of GLOBALS) {
    const had = saved.get(name);
    if (had) Object.defineProperty(globalThis, name, had);
    else Reflect.deleteProperty(globalThis, name);
  }
});

/** A pointer event at a point of the map (the map's corner is at 500, 300 on the screen). */
function pointer(type: string, x: number, y: number, buttons = 1): void {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, { pointerId: 1, button: 0, buttons, clientX: 500 + x, clientY: 300 + y });
  map.dispatchEvent(event);
}

test('the map draws the area, the things outlined and the view framed', () => {
  assert.equal(map.hidden, false);
  assert.deepEqual(map.style, { width: '200px', height: '140px' });
  const [marks, frame] = map.kids;
  assert.equal(marks?.kids.length, 2);
  assert.equal(marks?.kids[0]?.className, 'minimap-mark minimap-thing');
  assert.equal(frame?.style.transform, 'translate(50px, 25px)');
});

test('a press beside the frame is a jump to there, and the drag carries the view on', () => {
  pointer('pointerdown', 150, 100);
  assert.equal(jumps, 1);
  assert.deepEqual(centred, [{ x: 2000, y: 1500 }]);
  assert.ok(scroll.attrs.has('data-panning'));
  pointer('pointermove', 160, 100);
  // One scroll a frame.
  assert.equal(centred.length, 1);
  for (const run of frames.splice(0)) run();
  assert.deepEqual(centred[1], { x: 2200, y: 1500 });
  pointer('pointerup', 160, 100, 0);
  assert.equal(ended, 1);
  assert.ok(!scroll.attrs.has('data-panning'));
});

test('a press on the frame carries it from where it was taken, and is no jump', () => {
  // The view's centre is 500, 350; the frame is taken at 200, 100.
  pointer('pointerdown', 60, 30);
  pointer('pointermove', 70, 30);
  for (const run of frames.splice(0)) run();
  assert.equal(jumps, 0);
  assert.deepEqual(centred, [{ x: 700, y: 350 }]);
});

test('the map shows while the view moves and goes a while after, unless the pointer is on it', () => {
  assert.equal(map.hidden, false);
  mock.timers.tick(MAP_AWAKE_MS - 100);
  moveView();
  mock.timers.tick(MAP_AWAKE_MS - 100);
  for (const run of frames.splice(0)) run();
  assert.equal(map.hidden, false, 'each move keeps it a while longer');
  mock.timers.tick(100);
  for (const run of frames.splice(0)) run();
  assert.equal(map.hidden, true);
  moveView();
  map.dispatchEvent(new Event('pointerenter'));
  mock.timers.tick(MAP_AWAKE_MS * 2);
  for (const run of frames.splice(0)) run();
  assert.equal(map.hidden, false, 'the pointer on it keeps it');
  map.dispatchEvent(new Event('pointerleave'));
  mock.timers.tick(MAP_AWAKE_MS);
  for (const run of frames.splice(0)) run();
  assert.equal(map.hidden, true);
});

test('a canvas draw while the map is hidden reads no card and makes no mark; it draws whole when it shows', () => {
  // The first draw found the scale while the map was hidden (`beforeEach`).
  assert.equal(reads, 1);
  mock.timers.tick(MAP_AWAKE_MS);
  for (const run of frames.splice(0)) run();
  assert.equal(map.hidden, true);
  const [marks] = map.kids;
  const drawn = marks?.kids;
  minimap.draw();
  for (const run of frames.splice(0)) run();
  assert.equal(reads, 1, 'no card is read');
  assert.equal(marks?.kids, drawn, 'no mark is made');
  // The view moves: the map shows, drawn whole.
  moveView();
  assert.equal(map.hidden, false);
  assert.equal(reads, 2);
  assert.notEqual(marks?.kids, drawn);
  assert.equal(marks?.kids.length, 2);
});
