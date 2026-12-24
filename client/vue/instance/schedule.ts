// Redraws run inside Vue's own queue, all that wait in one go, so that `nextTick` and a
// `flush: 'post'` watcher see the changed page.

import { flushSync } from 'react-dom';
import { nextTick, shallowRef, watch } from 'vue';

/** Vue's own limit for a job that keeps asking for itself. */
const LIMIT = 100;

const waiting = new Set<() => void>();
/** How often each ran in this flush. */
const ran = new Map<() => void, number>();

// A new object each time: a change that is made without a read, which would be tracked.
const asked = shallowRef({});
const settled = shallowRef({});

// A watcher with no instance is a job of Vue's queue. The second step takes the redraws behind
// the watchers that wait already, which Vue runs before it draws.
watch(asked, () => {
  settled.value = {};
});
watch(settled, () => {
  if (ran.size === 0) void nextTick().finally(() => ran.clear());
  const runs = [...waiting];
  waiting.clear();
  flushSync(() => {
    for (const run of runs) {
      const times = (ran.get(run) ?? 0) + 1;
      ran.set(run, times);
      if (times <= LIMIT) run();
      else console.error(new Error(`${run.name} was stopped: its redraws never end.`));
    }
  });
});

/** The name of `run` is the component's, for the error. */
export function queueRedraw(run: () => void): void {
  waiting.add(run);
  asked.value = {};
}
