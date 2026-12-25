// HTML's table model and the tags that hold no other of their kind, as React's check of DOM nesting
// enforces them, the tags of SVG, and the tags that fetch a file.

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

/**
 * `name` is the whole of `code` and drew `tag`, which stands only in certain others. React says so of
 * most such tags, not of all (`caption`), and HTML drops the tag.
 */
export const standsLoose = (name: string, code: string, tag: string | undefined): boolean =>
  tag !== undefined && PARENT_TAGS[tag] !== undefined && new RegExp(`^<${name}\\b`).test(code);

/** The tags of SVG that draw, only inside an `svg`. */
export const SVG_PARTS: ReadonlySet<string> = new Set([
  'circle',
  'ellipse',
  'g',
  'line',
  'path',
  'polygon',
  'polyline',
  'rect',
  'text',
]);

/** Tags whose element holds none of these tags, at any depth. */
export const INTERACTIVE: ReadonlySet<string> = new Set(['a', 'button']);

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
