// What a starter reads of a member of the package's instance, as data: JSON values only, a signal
// read by calling it, and of a value that is no data as a whole only the fields asked of it; and,
// of a member the view calls with what no read can know, the calls the package's own drawing made.

import type * as Core from '@angular/core';
import type { ReferenceExample } from '../../src/kit/ports/package-reference.ts';
import { isRecord } from '../../src/shared/values/guards.ts';

type Read = ReferenceExample['reads'][number];

/** How many lists and objects a value may hold inside one another. */
const DEPTH = 4;
/** The segment of a field's path that stands for each item of a list. */
const EACH = '[]';
/** A member that is no data: it gets no entry. */
export const NONE = Symbol('none');

/**
 * A value as JSON data, at most `depth` lists and objects deep; NONE when it is none. A field that
 * holds undefined is left out, as JSON leaves it: null may mean something else to the view.
 */
function dataOf(value: unknown, depth: number): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : NONE;
  if (typeof value !== 'object' || depth === 0) return NONE;
  if (Array.isArray(value)) {
    const items = Array.from(value, (item: unknown) => dataOf(item, depth - 1));
    return items.includes(NONE) ? NONE : items;
  }
  const kind: unknown = Object.getPrototypeOf(value);
  if (kind !== Object.prototype && kind !== null) return NONE;
  const data: Record<string, unknown> = {};
  for (const [name, item] of Object.entries(value)) {
    if (item === undefined) continue;
    const inner = dataOf(item, depth - 1);
    if (inner === NONE) return NONE;
    data[name] = inner;
  }
  return data;
}

/** The items of an object that iterates (an array, a list a query keeps); null for any other. */
const listOf = (value: unknown): unknown[] | null =>
  typeof value === 'object' && value !== null && Symbol.iterator in value
    ? Array.from(value as Iterable<unknown>)
    : null;

/**
 * The asked fields of a value, each nested by its path (`paths`), a signal read by calling it: a
 * field that is no data is left out, and so is one that is undefined. `[]` in a path stands for
 * each item of a list, an array, or any other object that iterates when a path asks for its items:
 * the list keeps each item picked so, and a path without it asks nothing of a list. NONE when
 * nothing is.
 */
function fieldsIn(core: typeof Core, read: unknown, paths: string[][]): unknown {
  const value = core.isSignal(read) ? read() : read;
  if (paths.some((path) => path.length === 0)) return dataOf(value, DEPTH);
  const each = paths.flatMap(([first, ...rest]) => (first === EACH ? [rest] : []));
  const items = Array.isArray(value) || each.length > 0 ? listOf(value) : null;
  if (items !== null) {
    if (each.length === 0) return NONE;
    return items.map((item) => {
      const inner = fieldsIn(core, item, each);
      return inner === NONE ? null : inner;
    });
  }
  const record = isRecord(value) ? value : {};
  const picked: Record<string, unknown> = {};
  for (const name of new Set(paths.map(([first = '']) => first))) {
    if (record[name] === undefined) continue;
    const rest = paths.flatMap(([first, ...more]) => (first === name ? [more] : []));
    const inner = fieldsIn(core, record[name], rest);
    if (inner !== NONE) picked[name] = inner;
  }
  return Object.keys(picked).length === 0 ? NONE : picked;
}

/**
 * Only the asked fields of a value that is no data as a whole (`fieldsIn`); an object with none
 * that is data is an object with nothing in it.
 */
function pickedOf(core: typeof Core, value: object, fields: string[][]): unknown {
  const picked = fieldsIn(core, value, fields);
  return picked === NONE && !Array.isArray(value) ? {} : picked;
}

/** The calls kept of each watched member of an instance, by member, then by the call's arguments. */
const kept = new WeakMap<object, Record<string, Record<string, unknown>>>();
/** Each function that keeps the calls made of a member. */
const watching = new WeakSet<object>();

/**
 * Watches on `on` each member whose calls a read asks for (`calls`), before the framework's first
 * drawing calls it, ahead of any read: a class's prototype before an instance is made, for a
 * method, the class's own or one it inherits; or an instance made and not drawn yet, for a function
 * it holds as a field, set as it was made, that no prototype has. Each is covered on `on` by one
 * that calls it and keeps, for the instance called on, what it returned under its arguments as
 * JSON, where both are data; a later call with the same arguments replaces the earlier one. One
 * watched already stays as it is.
 */
export function watch(on: unknown, reads: Read[]): void {
  if (typeof on !== 'object' || on === null) return;
  for (const { member, calls } of reads) {
    if (calls !== true) continue;
    let own: unknown;
    try {
      own = Reflect.get(on, member);
    } catch {
      // A member that throws when it is read off an instance is no method.
      continue;
    }
    if (typeof own !== 'function' || watching.has(own)) continue;
    const method = own;
    const watched = function (this: object, ...args: unknown[]): unknown {
      const answer: unknown = Reflect.apply(method, this, args);
      try {
        const data = dataOf(answer, DEPTH);
        if (data !== NONE && dataOf(args, DEPTH) !== NONE) {
          const held = kept.get(this) ?? {};
          kept.set(this, held);
          const made = held[member] ?? {};
          held[member] = made;
          made[JSON.stringify(args)] = data;
        }
      } catch {
        // A call whose arguments or answer throw when they are read is no data.
      }
      return answer;
    };
    watching.add(watched);
    Reflect.defineProperty(on, member, { value: watched, writable: true, configurable: true });
  }
}

/**
 * One member of the instance as data; NONE when it is none. One whose calls are asked (`calls`) is
 * the calls kept of it on this instance (`watch`).
 */
export function memberOf(
  core: typeof Core,
  instance: object,
  { member, fields, args, calls }: Read,
): unknown {
  if (calls) return kept.get(instance)?.[member] ?? NONE;
  try {
    let value: unknown = Reflect.get(instance, member);
    if (args !== null) {
      if (typeof value !== 'function') return NONE;
      value = Reflect.apply(value, instance, args);
    } else if (core.isSignal(value)) {
      value = value();
    }
    const whole = dataOf(value, DEPTH);
    if (whole !== NONE || fields.length === 0 || typeof value !== 'object') return whole;
    return value === null ? NONE : pickedOf(core, value, fields);
  } catch {
    // A member that throws when it is read is no data.
    return NONE;
  }
}
