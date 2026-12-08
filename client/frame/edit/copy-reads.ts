// What the frame reads of one drawn copy of an element, from the renderer's fiber of its node: the
// values the props had in that copy (a detached copy on the board writes them as literals), and
// the row of a list the copy is in (a change in that row only). Read only, once per ask; a node
// with no fiber reads nothing, and the page refuses as it did before.
//
// The functions import nothing at run time and take their bounds as an argument: the carry sweep
// hands `fiberOf`, `propsOf`, `outermost` and `readCopy` to a browser as they are written.

import type { CopyRead, ReadValue, RowEvidence } from '../../../src/shared/values/reads.ts';

/** The parts of the renderer's fiber the readers follow. */
export type Fiber = {
  key?: string | null;
  type?: unknown;
  memoizedProps?: unknown;
  return?: Fiber | null;
  child?: Fiber | null;
  sibling?: Fiber | null;
};

/** The bounds of `src/shared/values/reads.ts`, handed in. */
export type ReadBounds = {
  reads: number;
  text: number;
  child: number;
  slot: RegExp;
  key: RegExp;
  segment: RegExp;
  segments: number;
};

/** The fiber the renderer keeps on a drawn node; `null` for a node without one. */
export function fiberOf(element: unknown): Fiber | null {
  if (typeof element !== 'object' || element === null) return null;
  const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
  return key === undefined ? null : ((element as Record<string, unknown>)[key] as Fiber);
}

/** A fiber's props as an object; `null` when it has none. */
export function propsOf(fiber: Fiber | null | undefined): Record<string, unknown> | null {
  const props = fiber?.memoizedProps;
  return typeof props === 'object' && props !== null ? (props as Record<string, unknown>) : null;
}

/**
 * The outermost fiber that carries the same element id: a component that hands its id to its root
 * node holds the props the draft wrote.
 */
export function outermost(fiber: Fiber): Fiber {
  const id = propsOf(fiber)?.['data-ks'];
  let top = fiber;
  while (top.return && propsOf(top.return)?.['data-ks'] === id) top = top.return;
  return top;
}

/**
 * The values of the copy `element` and of everything inside it: each element id once, the
 * outermost fiber first. A prop gives its name, a child its index among the children; only a
 * string up to `text` long, a finite number, a boolean or `null` is read, at most `reads` of them.
 */
export function readCopy(element: unknown, bounds: ReadBounds): CopyRead[] {
  const start = fiberOf(element);
  if (start === null) return [];
  const top = outermost(start);
  const reads: CopyRead[] = [];
  const seen = new Set<string>();
  const fits = (value: unknown): value is ReadValue =>
    value === null ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && value.length <= bounds.text);
  const add = (id: string, slot: string | number, value: ReadValue): void => {
    if (reads.length < bounds.reads) reads.push({ id, slot, value });
  };
  const stack: Fiber[] = [top];
  for (let fiber = stack.pop(); fiber !== undefined; fiber = stack.pop()) {
    // Never beside the copy: its siblings are other elements.
    if (fiber !== top && fiber.sibling) stack.push(fiber.sibling);
    if (fiber.child) stack.push(fiber.child);
    const props = propsOf(fiber);
    const id = props?.['data-ks'];
    if (props === null || typeof id !== 'string' || seen.has(id)) continue;
    seen.add(id);
    for (const [slot, value] of Object.entries(props)) {
      if (slot === 'children') {
        const items: unknown[] = Array.isArray(value) ? value : [value];
        items.forEach((item, index) => {
          if (index <= bounds.child && fits(item)) add(id, index, item);
        });
      } else if (slot !== 'key' && slot !== 'ref' && slot !== 'data-ks') {
        if (bounds.slot.test(slot) && fits(value)) add(id, slot, value);
      }
    }
  }
  return reads;
}

/** The value at `path` of `props`, one property after the other. */
function valueAt(props: unknown, path: readonly string[]): unknown {
  let at = props;
  for (const name of path) {
    if (typeof at !== 'object' || at === null) return undefined;
    at = (at as Record<string, unknown>)[name];
  }
  return at;
}

const sameKey = (value: unknown, key: string): boolean =>
  (typeof value === 'string' || typeof value === 'number') && String(value) === key;

/**
 * The row of a list the copy `element` is in: the nearest fiber around it with a key, the first
 * chain of property names of that row's props that holds the key in every row of the same type
 * beside it, and the element id of the tag that draws the row. `null` when there is no such row,
 * its key names no class, or no chain within the bounds holds it.
 */
export function readRow(element: unknown, bounds: ReadBounds): RowEvidence | null {
  const start = fiberOf(element);
  let up: Fiber | null | undefined = start && outermost(start);
  while (up && (up.key === null || up.key === undefined)) up = up.return;
  const row = up;
  const props = propsOf(row);
  const caller = props?.['data-ks'];
  if (!row || typeof row.key !== 'string' || typeof caller !== 'string') return null;
  const key = row.key;
  if (!bounds.key.test(key)) return null;
  const rows: Fiber[] = [];
  for (let at: Fiber | null | undefined = row.return?.child ?? row; at; at = at.sibling) {
    if (at.type === row.type) rows.push(at);
  }
  const paths: string[][] = [];
  const walk = (value: unknown, path: string[]): void => {
    if (path.length > 0 && sameKey(value, key)) paths.push(path);
    if (path.length >= bounds.segments || typeof value !== 'object' || value === null) return;
    for (const [name, inner] of Object.entries(value)) {
      if (bounds.segment.test(name)) walk(inner, [...path, name]);
    }
  };
  walk(props, []);
  const read = paths.find((path) =>
    rows.every(
      (one) => typeof one.key === 'string' && sameKey(valueAt(propsOf(one), path), one.key),
    ),
  );
  return read === undefined ? null : { key, read, caller };
}
