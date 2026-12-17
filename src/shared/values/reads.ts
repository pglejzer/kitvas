// What the page reads from one drawn copy of an element: the values a part of a list row had in
// the row the person pressed, for a detached copy on the board, and the row's key, for a change in
// that row only. The frame sends them and is not trusted, and the server writes them into code only
// as literals or as a chain of property names, so both sides check every bound here. Pure values.

import { isRecord } from './guards.ts';

/**
 * A value a drawn copy had, as it can be written back as code: a plain value, a list, a plain
 * object (`fields`), or an element by the name of its type with its props and its children, and
 * what the page drew for it (`drawn`: its tags and texts, with no `drawn` of their own), which is
 * written where that name cannot come.
 */
export type ReadValue =
  | string
  | number
  | boolean
  | null
  | ReadValue[]
  | { fields: { [name: string]: ReadValue } }
  | {
      element: string;
      props: { [name: string]: ReadValue };
      children: ReadValue[];
      drawn?: ReadValue;
    };

/** One value of one drawn copy: `slot` names a prop, or is a child's index among its children. */
export type CopyRead = { id: string; slot: string | number; value: ReadValue };

/**
 * A literal a detached copy holds where its original read a name: the opening tag it is in, counted
 * among the copy's opening tags, the slot, the expression it took the place of and the value written.
 */
export type Recorded = {
  element: number;
  slot: string | number;
  expression: string;
  value: ReadValue;
};

/**
 * The row a drawn copy is in: the row's key, the chain of property names of the row's props that
 * holds that key in every drawn row, and the element id of the tag that draws the row.
 */
export type RowEvidence = { key: string; read: string[]; caller: string };

/** At most this many values one carry sends; the frame drops the rest. */
export const MAX_READS = 400;

/**
 * The longest expression a detached copy remembers: as long as a file the editor writes
 * (`MAX_FILE`), since a recorded expression is a part of the copied element, which the server
 * reads from such a file, of any length.
 */
export const MAX_EXPRESSION = 200_000;

/** At most this many literals one detached copy records. */
export const MAX_RECORDS = 20_000;

/**
 * The characters of all the strings one carry reads, together: a read becomes code in the thing's
 * source. A string longer than what is left is not read: it is left out, so a place that needs it
 * is written as `null`.
 */
export const MAX_READ_TEXT = 20_000;

/** A list, an object or an element may stand at most this deep inside one value. */
export const MAX_READ_DEPTH = 4;

/**
 * At most this many parts in one value: itself and every value inside it. What was drawn for an
 * element (`drawn`) is a value of its own, with bounds of its own, and no part of its element's.
 */
export const MAX_READ_PARTS = 60;

/** The highest index of a child a read may name. */
export const MAX_CHILD_SLOT = 200;

/** The name of a prop a read may name. */
export const SLOT_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;

/** The slot a detached copy records for a spread of its tag: `...` and the spread's index. */
export const SPREAD_SLOT = /^\.\.\.\d{1,2}$/;

/** A row's key a class may be named by. */
export const ROW_KEY = /^[A-Za-z0-9_-]{1,64}$/;

/** A name code can write as it is: one of a row's `read` chain, or an element's in a value. */
export const READ_SEGMENT = /^[A-Za-z_$][\w$]{0,63}$/;

/** At most this many property names in a row's `read` chain. */
export const MAX_READ_SEGMENTS = 4;

/**
 * The characters of the strings the values of `reads` hold, at any depth, but for what was drawn
 * for an element (`drawn`, a value with bounds of its own): what counts against `MAX_READ_TEXT`.
 * It uses nothing outside itself, so the carry sweep hands it to a browser.
 */
export function readText(reads: readonly { value: ReadValue }[]): number {
  const of = (value: ReadValue): number => {
    if (typeof value === 'string') return value.length;
    if (value === null || typeof value !== 'object') return 0;
    const all = (items: ReadValue[]): number =>
      items.reduce<number>((sum, one) => sum + of(one), 0);
    if (Array.isArray(value)) return all(value);
    if ('fields' in value) return all(Object.values(value.fields));
    return all(Object.values(value.props)) + all(value.children);
  };
  return reads.reduce((sum, read) => sum + of(read.value), 0);
}

/** Whether `value` is a read value within every bound, with nothing else in it. */
export function isReadValue(value: unknown): value is ReadValue {
  return fitsBounds(value, true);
}

/** `isReadValue`; `drawable`: an element in it may carry a `drawn` that carries none. */
function fitsBounds(value: unknown, drawable: boolean): boolean {
  let parts = 0;
  /** `one`, which stands `depth` deep. */
  function fits(one: unknown, depth: number): boolean {
    parts += 1;
    if (parts > MAX_READ_PARTS) return false;
    if (one === null || typeof one === 'boolean') return true;
    if (typeof one === 'number') return Number.isFinite(one);
    if (typeof one === 'string') return one.length <= MAX_READ_TEXT;
    if (typeof one !== 'object' || depth >= MAX_READ_DEPTH) return false;
    const listed = (items: unknown): boolean =>
      Array.isArray(items) && items.every((item) => fits(item, depth + 1));
    const named = (from: unknown): boolean =>
      isRecord(from) &&
      Object.entries(from).every(([name, item]) => SLOT_NAME.test(name) && fits(item, depth + 1));
    if (!isRecord(one)) return listed(one);
    const keys = Object.keys(one).length;
    if ('fields' in one) return keys === 1 && named(one.fields);
    const { element, props, children, drawn } = one;
    const drew = keys === 4 && drawable && 'drawn' in one && fitsBounds(drawn, false);
    return (
      (keys === 3 || drew) &&
      typeof element === 'string' &&
      READ_SEGMENT.test(element) &&
      named(props) &&
      listed(children)
    );
  }
  return fits(value, 0);
}
