// Vue's `watch` and `watchEffect`, whose jobs wait here when a component made them: one that is
// given new props runs its watchers before it draws. Vue's own queue can not be asked for them.

import {
  ErrorCodes,
  shallowRef,
  watch as vueWatch,
  watchEffect as vueWatchEffect,
  type WatchOptions,
} from 'vue';
import { current, guarded, type Instance } from './instance.ts';
import { mayRun } from './schedule.ts';

type Job = () => void;

const waiting = new Map<Instance, Set<Job>>();

export function runWatchers(inst: Instance): void {
  const jobs = waiting.get(inst) ?? new Set<Job>();
  // One that asks for another, or for itself, puts it at the end of the same set.
  for (const job of jobs) {
    jobs.delete(job);
    if (mayRun(job, 'A watcher')) guarded(job, inst, ErrorCodes.SCHEDULER);
  }
  waiting.delete(inst);
}

const asked = shallowRef({});
// A watcher with no instance is a job of Vue's queue. As there, a parent's come before a child's.
vueWatch(asked, () => {
  while (waiting.size > 0) {
    const [first] = [...waiting.keys()].sort((a, b) => a.uid - b.uid);
    if (first) runWatchers(first);
  }
});

/** Vue hands the job of a `sync` watcher to the scheduler it is given. */
function ownRule(rule: WatchOptions | undefined): WatchOptions | undefined {
  const inst = current();
  if (inst === null || (rule?.flush ?? 'pre') !== 'pre') return rule;
  const scheduler = (job: Job, isFirst: boolean): void => {
    if (isFirst) {
      job();
      return;
    }
    const jobs = waiting.get(inst) ?? new Set();
    waiting.set(inst, jobs.add(job));
    asked.value = {};
  };
  return { ...rule, flush: 'sync', scheduler } as WatchOptions;
}

export const watch = ((source: () => unknown, run: Job, rule?: WatchOptions) =>
  vueWatch(source, run, ownRule(rule))) as typeof vueWatch;

export const watchEffect: typeof vueWatchEffect = (run, rule) => vueWatchEffect(run, ownRule(rule));
