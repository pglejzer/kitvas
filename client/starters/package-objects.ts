// The plain objects a package exports, each as its leaves that are strings: where a package that
// keeps its theme in its code holds it. It runs in the check's offline page.

import type { ExportedObject } from '../../src/kit/index.ts';
import { isRecord } from '../../src/shared/values/guards.ts';
import { isComponent } from './vue-facts.ts';

/** An object written as one: no class instance, and nothing React or Vue draws. */
function isPlain(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  return !('$$typeof' in value) && !isComponent('', value);
}

/** Every object in `root` is read once, at its shortest path, so one that holds itself ends. */
function leavesOf(root: Record<string, unknown>): ExportedObject {
  const leaves: ExportedObject = [];
  const met = new Set<unknown>([root]);
  const queue: { path: string[]; value: Record<string, unknown> }[] = [{ path: [], value: root }];
  for (const { path, value } of queue) {
    for (const [key, held] of Object.entries(value)) {
      if (typeof held === 'string') {
        leaves.push({ path: [...path, key], value: held });
      } else if (isPlain(held) && !met.has(held)) {
        met.add(held);
        queue.push({ path: [...path, key], value: held });
      }
    }
  }
  return leaves;
}

export const objectsOf = (modules: { exports: Record<string, unknown> }[]): ExportedObject[] =>
  modules
    .flatMap(({ exports }) => Object.values(exports).filter(isPlain).map(leavesOf))
    .filter((leaves) => leaves.length > 0);
