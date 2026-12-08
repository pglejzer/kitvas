// What the page reads from one drawn copy of an element: the values a part of a list row had in
// the row the person pressed, for a detached copy on the board, and the row's key, for a change in
// that row only. The frame sends them and is not trusted, and the server writes them into code only
// as literals or as a chain of property names, so both sides check every bound here. Pure values.

/** A value a drawn copy had, as it can be written back as a literal. */
export type ReadValue = string | number | boolean | null;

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

/** A longer string is not read: it is left out, so a place that needs it is refused. */
export const MAX_READ_TEXT = 500;

/** The highest index of a child a read may name. */
export const MAX_CHILD_SLOT = 200;

/** The longest expression a detached copy remembers. */
export const MAX_EXPRESSION = 2000;

/** The name of a prop a read may name. */
export const SLOT_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;

/** A row's key a class may be named by. */
export const ROW_KEY = /^[A-Za-z0-9_-]{1,64}$/;

/** One property name of a row's `read` chain. */
export const READ_SEGMENT = /^[A-Za-z_$][\w$]{0,63}$/;

/** At most this many property names in a row's `read` chain. */
export const MAX_READ_SEGMENTS = 4;
