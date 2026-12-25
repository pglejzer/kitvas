// Redraws run inside Vue's own queue, all that wait in one go, so that `nextTick` and a
// `flush: 'post'` watcher see the changed page.

import { flushSync } from 'react-dom';
import { nextTick, shallowRef, watch } from 'vue';
import { reader } from './reads.ts';

/** Vue's own limit for a job that keeps asking for itself. */
const LIMIT = 100;

const waiting = new Set<() => void>();
/** How often each ran in this flush. */
const ran = new Map<() => void, number>();

/** Whether `run` may run once more in this flush; `name` is for the error. */
export function mayRun(run: () => void, name: string): boolean {
  if (ran.size === 0) void nextTick().finally(() => ran.clear());
  const times = (ran.get(run) ?? 0) + 1;
  ran.set(run, times);
  if (times <= LIMIT) return true;
  console.error(new Error(`${name} was stopped: it asks for itself without an end.`));
  return false;
}

/** Vue's queue of what runs once all of a draw is in the page, such as the `mounted` hooks. */
const after: (() => void)[] = [];
let isDrawing = false;

function runAfter(): void {
  for (const job of after.splice(0)) {
    try {
      job();
    } catch (error) {
      // As in Vue, what is in the page stays there.
      reportError(error);
    }
  }
}

/**
 * Runs `job` when all of this draw is in the page and has its refs: a child's `mounted` hook may
 * read an element around it, which React hands over after the child. Outside React's own work, so
 * a hook may draw something of its own at once.
 */
export function afterDraw(job: () => void): void {
  if (after.length === 0 && !isDrawing) queueMicrotask(runAfter);
  after.push(reader.held?.(job) ?? job);
}

/** Has React draw what `run` asks for at once, and runs what waits for it. */
export function drawNow(run: () => void): void {
  isDrawing = true;
  flushSync(run);
  isDrawing = false;
  runAfter();
}

// A new object each time: a change that is made without a read, which would be tracked.
const asked = shallowRef({});
const settled = shallowRef({});

// A watcher with no instance is a job of Vue's queue. The second step takes the redraws behind
// the watchers that wait already, which Vue runs before it draws.
watch(asked, () => {
  settled.value = {};
});
watch(settled, () => {
  const runs = [...waiting];
  waiting.clear();
  drawNow(() => {
    for (const run of runs) if (mayRun(run, run.name)) run();
  });
});

/** The name of `run` is the component's, for the error. */
export function queueRedraw(run: () => void): void {
  waiting.add(run);
  asked.value = {};
}
