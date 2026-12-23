// The threads as strings: a touch pulls one, a pull past its slack lets it swing back, and a quick
// stroke misses none.

import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { playThreads } from '../../../../client/studio/share/threads.ts';

const OWN = 'M0 50H100';

/** A straight thread of 100 px at y 50, and what was written and run on it. */
class Path {
  d = OWN;
  readonly runs: unknown[] = [];
  getTotalLength(): number {
    return 100;
  }
  getPointAtLength(length: number): { x: number; y: number } {
    return { x: length, y: 50 };
  }
  getAttribute(): string {
    return this.d;
  }
  setAttribute(_name: string, value: string): void {
    this.d = value;
  }
  animate(frames: unknown): void {
    this.runs.push(frames);
  }
}

type Pointer = { clientX: number; clientY: number; timeStamp: number };

/** A stage whose drawing, at the window's corner, holds that one thread. */
function setup() {
  const line = new Path();
  const light = new Path();
  const group = {
    querySelector: (selector: string) => (selector === '.share-thread' ? line : light),
  };
  const drawing = {
    querySelectorAll: () => [group],
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  };
  const heard = new Map<string, (event: Pointer) => void>();
  playThreads({
    querySelector: () => drawing,
    addEventListener: (type: string, listener: (event: Pointer) => void) =>
      heard.set(type, listener),
  } as unknown as HTMLElement);
  const move = (x: number, y: number, time = 0): void =>
    heard.get('pointermove')?.({ clientX: x, clientY: y, timeStamp: time });
  return { line, light, heard, move };
}

const heights = (d: string): number[] =>
  [...d.matchAll(/[ML] \S+ (\S+)/g)].map((match) => Number(match[1]));

let still = false;
let frames: ((time: number) => void)[] = [];
const run = (time: number): void => {
  const due = frames;
  frames = [];
  for (const frame of due) frame(time);
};

const names = ['matchMedia', 'requestAnimationFrame'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  const standIns = {
    matchMedia: () => ({ matches: still }),
    requestAnimationFrame: (frame: (time: number) => void) => frames.push(frame),
  };
  for (const name of names) {
    Object.defineProperty(globalThis, name, { configurable: true, value: standIns[name] });
  }
});
after(() => {
  for (const [index, name] of names.entries()) {
    const old = had[index];
    if (old) Object.defineProperty(globalThis, name, old);
    else Reflect.deleteProperty(globalThis, name);
  }
});
beforeEach(() => {
  still = false;
  frames = [];
});

test('a touched thread is pulled with the pointer, its far end stays, one light runs', () => {
  const { line, light, move } = setup();
  move(10, 55);
  run(16);
  const pulled = heights(line.d);
  assert.equal(pulled[2], 55);
  assert.ok((pulled.at(-1) ?? 0) < 51);
  assert.equal(light.d, line.d);
  assert.deepEqual(light.runs, [[{ strokeDashoffset: -2 / 21 }, { strokeDashoffset: -1.1 }]]);
  assert.equal(frames.length, 0, 'a held thread that rests asks for no frame');
});

test('past its slack it slips off, swings and ends on its own line', () => {
  const { line, move } = setup();
  move(10, 50);
  move(10, 60);
  run(16);
  move(10, 90, 100);
  run(100);
  assert.ok((heights(line.d)[2] ?? 0) > 50);
  run(225);
  assert.ok((heights(line.d)[2] ?? 50) < 50, 'it swings past its line');
  run(1700);
  assert.equal(line.d, OWN);
  assert.equal(frames.length, 0);
});

test('a quick stroke catches a thread between two events', () => {
  const { line, light, move } = setup();
  move(50, 20);
  move(50, 80);
  run(16);
  assert.equal(light.runs.length, 1);
  assert.ok((heights(line.d)[10] ?? 0) > 50);
});

test('under reduced motion nothing listens', () => {
  still = true;
  assert.equal(setup().heard.size, 0);
});
