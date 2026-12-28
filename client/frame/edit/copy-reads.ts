// What the frame reads of one drawn copy of an element, from the renderer's fiber of its node: the
// values the props had in that copy (a detached copy on the board writes them as literals), and
// the row of a list the copy is in (a change in that row only), and the values of the props of
// the ancestors around it in its own file (a thing stands it in them). Read only, once per ask; a
// node with no fiber reads nothing, and the page refuses as it did before.
//
// The functions import nothing at run time and take their bounds as an argument: the carry sweep
// hands `fiberOf`, `propsOf`, `outermost`, `readValue`, `addRead` and `readCopy` to a browser as
// they are written.

import type { CopyRead, ReadValue, RowEvidence } from '../../../src/shared/values/reads.ts';

/** The parts of the renderer's fiber the readers follow. */
export type Fiber = {
  key?: string | null;
  type?: unknown;
  elementType?: unknown;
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

/**
 * A fiber's props as an object, those the draft wrote where a Vue component draws the element
 * (`Drawing` of `client/vue/draw/draw.ts`); `null` when it has none.
 */
export function propsOf(fiber: Fiber | null | undefined): Record<string, unknown> | null {
  const props = fiber?.memoizedProps;
  if (typeof props !== 'object' || props === null) return null;
  const own = props as Record<string, unknown>;
  return (own['data-ks-written'] as Record<string, unknown> | undefined) ?? own;
}

/**
 * The outermost fiber that carries the same element id: a component that hands its id to its root
 * node holds the props the draft wrote. What the component draws in between may carry none; the
 * nearest fiber with another id is another element.
 */
export function outermost(fiber: Fiber): Fiber {
  const id = propsOf(fiber)?.['data-ks'];
  let top = fiber;
  for (let at = fiber.return; at; at = at.return) {
    const carried = propsOf(at)?.['data-ks'];
    if (carried === id) top = at;
    else if (carried !== undefined) break;
  }
  return top;
}

/**
 * One read of values: its bounds, the fiber whose subtree drew them, the fibers of that subtree
 * in the order drawn (found at the first element with no name), those an element took, and the
 * characters of strings the call it is a part of may still read (`text` of the bounds at first).
 */
export type Reading = {
  bounds: ReadBounds;
  top: Fiber;
  drawn?: Fiber[];
  taken: Set<Fiber>;
  left: { text: number };
};

/**
 * `value` as code can write it, `depth` deep in the value it is a part of, which may hold
 * `left.parts` more: a string no longer than `at.left.text`, which it then takes from it (one
 * that is longer takes nothing), a finite number, a boolean, `null`, a list, a
 * plain object, or an element. An element whose type has a name (a tag, or a component's
 * `displayName` or `name`, read through a wrapper's `type` or `render`) is that name, its props
 * and its children, and for a component what its fiber drew (`drawn`, read as a value of its own
 * with parts and characters of its own, left off when it does not fit); a fragment is the list of its children; one with no name is what its fiber
 * drew: its tags, a text its string, several a list (a component inside gives what it drew). A
 * part no code can write (a function, an element with no name never drawn) or one `depth` deep is
 * left out of an object and is `null` in a list; a value of more than `parts` parts is not read.
 */
export function readValue(
  value: unknown,
  depth: number,
  left: { parts: number },
  at: Reading,
): ReadValue | undefined {
  const { bounds } = at;
  left.parts -= 1;
  if (left.parts < 0) return undefined;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string') {
    if (value.length > at.left.text) return undefined;
    at.left.text -= value.length;
    return value;
  }
  if (typeof value !== 'object' || depth >= bounds.depth) return undefined;
  const listed = (items: readonly unknown[]): ReadValue[] | undefined =>
    items.length > bounds.parts
      ? undefined
      : items.map((item) => readValue(item, depth + 1, left, at) ?? null);
  const named = (from: object): { [name: string]: ReadValue } => {
    const out: { [name: string]: ReadValue } = {};
    for (const [name, item] of Object.entries(from)) {
      const read =
        bounds.slot.test(name) && name !== 'data-ks'
          ? readValue(item, depth + 1, left, at)
          : undefined;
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
  if (typeof props !== 'object' || props === null) return undefined;
  const { children, ...rest } = props as Record<string, unknown>;
  const items = Array.isArray(children) ? children : children === undefined ? [] : [children];
  // A fragment draws its children.
  if (typeof type === 'symbol') return listed(items);
  // A tag is its own name; a component (a function or an object) says its own, or the one inside.
  let name: unknown = typeof type === 'string' ? type : undefined;
  let wrapped = type;
  while (
    name === undefined &&
    (typeof wrapped === 'function' || (typeof wrapped === 'object' && wrapped !== null))
  ) {
    const said = wrapped as { displayName?: unknown; name?: unknown };
    const own = typeof said.displayName === 'string' ? said.displayName : said.name;
    const inside = wrapped as { type?: unknown; render?: unknown };
    if (typeof own === 'string' && own !== '') name = own;
    else wrapped = inside.type ?? inside.render;
  }
  /** The fiber the page drew this element by: found by its props, else by its type, once each. */
  const fiberFor = (): Fiber | undefined => {
    if (at.drawn === undefined) {
      const found: Fiber[] = [];
      const stack: Fiber[] = [at.top];
      for (let fiber = stack.pop(); fiber !== undefined; fiber = stack.pop()) {
        found.push(fiber);
        if (fiber !== at.top && fiber.sibling) stack.push(fiber.sibling);
        if (fiber.child) stack.push(fiber.child);
      }
      at.drawn = found;
    }
    const fiber =
      at.drawn.find((one) => propsOf(one) === props) ??
      at.drawn.find((one) => !at.taken.has(one) && one.elementType === type);
    if (fiber !== undefined) at.taken.add(fiber);
    return fiber;
  };
  /** What `drew` drew, `deep` deep: a text, an element of a tag, or else what its children drew. */
  const drawnBy = (drew: Fiber, deep: number): unknown[] => {
    const own = drew.memoizedProps;
    if (typeof own === 'string') return [own];
    const tag = typeof drew.type === 'string';
    if (tag && deep >= bounds.depth) return [null];
    const inner: unknown[] = [];
    for (let child = drew.child; child && inner.length <= bounds.parts; child = child.sibling) {
      inner.push(...drawnBy(child, tag ? deep + 1 : deep));
    }
    if (!tag) return inner;
    const kept = typeof own === 'object' && own !== null ? own : {};
    return [{ $$typeof, type: drew.type, props: { ...kept, children: inner } }];
  };
  const asOne = (made: unknown[]): unknown => (made.length === 1 ? made[0] : made);
  if (typeof name === 'string' && bounds.segment.test(name)) {
    const kids = listed(items);
    if (kids === undefined) return undefined;
    const read = { element: name, props: named(rest), children: kids };
    // A component's name the place may not bind: what the page drew for it comes beside it, a
    // value of its own with budgets of its own, so the value reads as it would without it.
    const fiber = typeof type === 'string' ? undefined : fiberFor();
    const made = fiber === undefined ? [] : drawnBy(fiber, 0);
    if (made.length === 0) return read;
    const room = { parts: bounds.parts };
    const own = { ...at, left: { text: bounds.text } };
    const drawn = readValue(asOne(made), 0, room, own);
    return drawn === undefined || room.parts < 0 ? read : { ...read, drawn };
  }
  if (typeof type === 'string') return undefined;
  // No name code can write: what the page drew for it, found by its props, else by its type.
  const fiber = fiberFor();
  if (fiber === undefined) return undefined;
  const made = drawnBy(fiber, depth);
  // Read in this value's place: it is not a part of its own.
  left.parts += 1;
  return readValue(asOne(made), depth, left, at);
}

/** Adds the read of `found` to `reads`: a child's index, or a prop's name code can write. */
export function addRead(
  reads: CopyRead[],
  id: string,
  slot: string | number,
  found: unknown,
  at: Reading,
): void {
  const unwritten = (name: string): boolean =>
    name === 'key' || name === 'ref' || name === 'data-ks' || !at.bounds.slot.test(name);
  if (typeof slot === 'string' && unwritten(slot)) return;
  const left = { parts: at.bounds.parts };
  const value = readValue(found, 0, left, at);
  if (value !== undefined && left.parts >= 0 && reads.length < at.bounds.reads) {
    reads.push({ id, slot, value });
  }
}

/**
 * The values of the copy `element` and of everything inside it (`readValue`): each element id
 * once, the outermost fiber first. A prop gives its name, a child its index among the children
 * (a list code computes is one child), at most `reads` of them, whose strings hold at most `text` characters together.
 */
export function readCopy(element: unknown, bounds: ReadBounds): CopyRead[] {
  const start = fiberOf(element);
  if (start === null) return [];
  const top = outermost(start);
  const at: Reading = { bounds, top, taken: new Set(), left: { text: bounds.text } };
  const reads: CopyRead[] = [];
  const seen = new Set<string>();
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
        // The renderer freezes the children code writes one by one; a list it is handed is one child.
        const items = Array.isArray(value) && Object.isFrozen(value) ? value : [value];
        items.forEach((item, index) => {
          if (index <= bounds.child) addRead(reads, id, index, item, at);
        });
      } else addRead(reads, id, slot, value, at);
    }
  }
  return reads;
}

/**
 * The values of the props of the ancestors of the copy `element` in its own file (an id with the
 * same part before `:`), as the draft wrote them on the outermost fiber of each id: nearest
 * first, each id once, its children not (they are the path to the copy), at most `reads`, whose
 * strings hold at most `text` characters together.
 */
export function readAround(element: unknown, bounds: ReadBounds): CopyRead[] {
  const start = fiberOf(element);
  const id = propsOf(start)?.['data-ks'];
  if (start === null || typeof id !== 'string') return [];
  const file = id.split(':')[0];
  const reads: CopyRead[] = [];
  const seen = new Set([id]);
  const left = { text: bounds.text };
  for (let up = outermost(start).return; up; up = up.return) {
    const around = propsOf(up)?.['data-ks'];
    if (typeof around !== 'string' || seen.has(around) || around.split(':')[0] !== file) continue;
    seen.add(around);
    const top = outermost(up);
    const at: Reading = { bounds, top, taken: new Set(), left };
    for (const [slot, value] of Object.entries(propsOf(top) ?? {})) {
      if (slot !== 'children') addRead(reads, around, slot, value, at);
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
