// HTML's table model, as React's check of DOM nesting enforces it, and the tags that fetch a file.

/** The tags an element may stand in, the first preferred. */
export const PARENT_TAGS: Readonly<Record<string, readonly string[]>> = {
  td: ['tr'],
  th: ['tr'],
  tr: ['tbody', 'thead', 'tfoot'],
  thead: ['table'],
  tbody: ['table'],
  tfoot: ['table'],
  caption: ['table'],
  colgroup: ['table'],
  col: ['colgroup'],
};

/** Tags whose element fetches the file its `src` names. */
export const FETCHES: ReadonlySet<string> = new Set(['img']);

/** Tags that hold elements only, never text. */
export const NO_TEXT: ReadonlySet<string> = new Set([
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'colgroup',
]);
