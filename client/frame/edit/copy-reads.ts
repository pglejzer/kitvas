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
  depth: number;
  parts: number;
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
 * outermost fiber first. A prop gives its name, a child its index among the children, at most
 * `reads` of them. A value is read when code can write it: a string up to `text` long, a finite
 * number, a boolean, `null`, a list, a plain object, or an element whose type has a name (a tag,
 * or a component's `displayName` or `name`). Inside one, a part no code can write (a function, an
 * element without a name) or one `depth` deep is left out of an object and is `null` in a list;
 * a value of more than `parts` parts is not read at all.
 */
export function readCopy(element: unknown, bounds: ReadBounds): CopyRead[] {
  const start = fiberOf(element);
  if (start === null) return [];
  const top = outermost(start);
  const reads: CopyRead[] = [];
  const seen = new Set<string>();
  /** `value`, `depth` deep in the value it is a part of, which may hold `left.parts` more. */
  const held = (value: unknown, depth: number, left: { parts: number }): ReadValue | undefined => {
    left.parts -= 1;
    if (left.parts < 0) return undefined;
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    if (typeof value === 'string') return value.length <= bounds.text ? value : undefined;
    if (typeof value !== 'object' || depth >= bounds.depth) return undefined;
    const listed = (items: readonly unknown[]): ReadValue[] | undefined =>
      items.length > bounds.parts
        ? undefined
        : items.map((item) => held(item, depth + 1, left) ?? null);
    const named = (from: object): { [name: string]: ReadValue } => {
      const out: { [name: string]: ReadValue } = {};
      for (const [name, item] of Object.entries(from)) {
        const read =
          bounds.slot.test(name) && name !== 'data-ks' ? held(item, depth + 1, left) : undefined;
        if (read !== undefined) out[name] = read;
      }
      return out;
    };
    if (Array.isArray(value)) return listed(value);
    const { $$typeof, type, props } = value as Record<string, unknown>;
    if (typeof $$typeof !== 'symbol') {
      const proto: unknown = Object.getPrototypeOf(value);
      return proto === Object.prototype || proto === null ? { fields: named(value) } : undefined;
    }
    // An element: a tag is its own name, a component (a function or an object) says its own.
    const component =
      typeof type === 'function' || (typeof type === 'object' && type !== null)
        ? (type as { displayName?: unknown; name?: unknown })
        : {};
    const said = typeof component.displayName === 'string' ? component.displayName : component.name;
    const name = typeof type === 'string' ? type : said;
    if (typeof name !== 'string' || !bounds.segment.test(name)) return undefined;
    if (typeof props !== 'object' || props === null) return undefined;
    const { children, ...rest } = props as Record<string, unknown>;
    const kids = listed(
      Array.isArray(children) ? children : children === undefined ? [] : [children],
    );
    return kids === undefined ? undefined : { element: name, props: named(rest), children: kids };
  };
  const add = (id: string, slot: string | number, found: unknown): void => {
    const left = { parts: bounds.parts };
    const value = held(found, 0, left);
    if (value !== undefined && left.parts >= 0 && reads.length < bounds.reads) {
      reads.push({ id, slot, value });
    }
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
          if (index <= bounds.child) add(id, index, item);
        });
      } else if (slot !== 'key' && slot !== 'ref' && slot !== 'data-ks') {
        if (bounds.slot.test(slot)) add(id, slot, value);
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
