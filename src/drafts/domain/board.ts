// The board of a version (plan 30): the things it keeps beside its page. The values and limits are
// in `src/shared/values/board.ts`, which the studio's page and the frame import too; this file
// reads the board file and changes a `Board` as a value. Nothing here touches a file.

import {
  type Board,
  HOME_GAP,
  HOME_NAME,
  isReadValue,
  kebab,
  MAX_BOX,
  MAX_CHILD_SLOT,
  MAX_EXPRESSION,
  MAX_HOME_NAMES,
  MAX_LIST_DEPTH,
  MAX_LIST_PLACE,
  MAX_PLACE,
  MAX_RECORDS,
  MAX_THINGS,
  type ReadValue,
  SLOT_NAME,
  SPREAD_SLOT,
  THING_NAME,
  type Thing,
  thingOf,
  z,
} from '../../shared/index.ts';
import { serializeJson } from './draft.ts';

const place = z.number().int().min(-MAX_PLACE).max(MAX_PLACE);
const width = z.number().int().min(1).max(MAX_BOX);
const gap = z.string().regex(HOME_GAP);

export const ThingSchema = z.strictObject({
  name: z.string().regex(THING_NAME),
  x: place,
  y: place,
  box: width,
  card: width,
  home: z
    .strictObject({
      anchor: z.string().min(1).max(200),
      place: z.enum(['before', 'after', 'first', 'last']),
      // As an edit op's `path` (ADR 0060): a place in each list.
      path: z.array(z.number().int().min(0).max(MAX_LIST_PLACE)).max(MAX_LIST_DEPTH).optional(),
      // The whitespace the element left with, on its side of the element (plan 31).
      gap: z.union([z.strictObject({ before: gap }), z.strictObject({ after: gap })]).optional(),
      // The names its page's kit import held when its leaving took one out (plan 32).
      imported: z.array(z.string().regex(HOME_NAME)).min(1).max(MAX_HOME_NAMES).optional(),
    })
    .optional(),
  variant: z
    .strictObject({
      request: z.string().min(1).max(100),
      index: z.number().int().min(0).max(99),
    })
    .optional(),
  // A detached copy (its element was a part of a list row): the original and the literals it holds.
  origin: z
    .strictObject({
      id: z.string().min(1).max(200),
      reads: z
        .array(
          z.strictObject({
            element: z.number().int().min(0),
            slot: z.union([
              z.string().regex(SLOT_NAME),
              z.string().regex(SPREAD_SLOT),
              z.number().int().min(0).max(MAX_CHILD_SLOT),
            ]),
            expression: z.string().min(1).max(MAX_EXPRESSION),
            value: z.custom<ReadValue>(isReadValue),
          }),
        )
        .max(MAX_RECORDS),
    })
    .optional(),
  // The element it holds when it stands in that element's ancestors (plan 47).
  held: z.string().min(1).max(200).optional(),
  fit: z.literal(true).optional(),
});

// Two names that differ only in case would share a file on a case-insensitive disk.
const lowerNames = (things: readonly { name: string }[]): Set<string> =>
  new Set(things.map((thing) => thing.name.toLowerCase()));

const BoardSchema = z.strictObject({
  schemaVersion: z.literal(1),
  things: z
    .array(ThingSchema)
    .max(MAX_THINGS)
    .refine((things) => lowerNames(things).size === things.length),
});

export const EMPTY_BOARD: Board = { schemaVersion: 1, things: [] };

/** The board of a file's parsed text; anything unreadable is the empty board. */
export function readBoard(value: unknown): Board {
  const parsed = BoardSchema.safeParse(value);
  return parsed.success
    ? { schemaVersion: 1, things: parsed.data.things.map(thingOf) }
    : EMPTY_BOARD;
}

/** The board of a file's text; the empty board for a missing file and for text that is not JSON. */
export function parseBoard(text: string | undefined): Board {
  if (text === undefined) return EMPTY_BOARD;
  try {
    return readBoard(JSON.parse(text));
  } catch {
    // Text that is not JSON reads as the empty board, as a file that does not read does.
    return EMPTY_BOARD;
  }
}

export const boardText = (board: Board): string => serializeJson(board);

/** The two files of a thing, as paths inside the version. */
export const thingFiles = (name: string): { tsx: string; scss: string } => ({
  tsx: `src/tsx/board/${name}.tsx`,
  scss: `src/scss/board/${kebab(name)}.scss`,
});

/**
 * A new thing's component: it returns a root with nothing in it. Only here is that root the file's
 * first element: a carry may write a statement with JSX above it, an edit may wrap it (ADR 0104).
 */
export const thingTsx = (name: string): string =>
  [`export function ${name}() {`, `  return <div className="${kebab(name)}"></div>;`, '}', ''].join(
    '\n',
  );

export const thingScss = (name: string): string => `.${kebab(name)} {\n}\n`;

/** `board-full`: 30 things lie there already; `invalid`: the name is not a name, or is taken. */
export type BoardRefusal = 'board-full' | 'invalid';

export function addThing(board: Board, thing: Thing): Board | BoardRefusal {
  if (!ThingSchema.safeParse(thing).success) return 'invalid';
  if (lowerNames(board.things).has(thing.name.toLowerCase())) return 'invalid';
  if (board.things.length >= MAX_THINGS) return 'board-full';
  return { schemaVersion: 1, things: [...board.things, thing] };
}

/** `null` for a name the board lacks. */
export function placeThing(board: Board, name: string, x: number, y: number): Board | null {
  if (!board.things.some((thing) => thing.name === name)) return null;
  return {
    schemaVersion: 1,
    things: board.things.map((thing) => (thing.name === name ? { ...thing, x, y } : thing)),
  };
}

/** The thing without its variant mark; `null` for a name the board lacks. */
export function unmarkThing(board: Board, name: string): Board | null {
  if (!board.things.some((thing) => thing.name === name)) return null;
  return {
    schemaVersion: 1,
    things: board.things.map((thing) => {
      if (thing.name !== name) return thing;
      const unmarked = { ...thing };
      delete unmarked.variant;
      return unmarked;
    }),
  };
}

/**
 * The board with each thing's home naming its anchor as an edit renamed it (`renames`: old id to
 * new, ADR 0052): an element that leaves its parent changes the ids of the siblings after it. The
 * original of a detached copy and the held element follow alike. `null` when none was renamed.
 */
export function renameHomes(board: Board, renames: Readonly<Record<string, string>>): Board | null {
  let renamed = false;
  const renamedOf = (id: string | undefined): string | undefined =>
    id !== undefined && Object.hasOwn(renames, id) ? renames[id] : undefined;
  const things = board.things.map((thing) => {
    const { home, origin } = thing;
    const anchor = renamedOf(home?.anchor);
    const id = renamedOf(origin?.id);
    const held = renamedOf(thing.held);
    if (anchor === undefined && id === undefined && held === undefined) return thing;
    renamed = true;
    return {
      ...thing,
      ...(home === undefined || anchor === undefined ? {} : { home: { ...home, anchor } }),
      ...(origin === undefined || id === undefined ? {} : { origin: { ...origin, id } }),
      ...(held === undefined ? {} : { held }),
    };
  });
  return renamed ? { schemaVersion: 1, things } : null;
}

/**
 * The thing `name` with `home` in place of its own, or with none (`null`); `null` for a name the
 * board lacks.
 */
export function rehome(
  board: Board,
  name: string,
  home: NonNullable<Thing['home']> | null,
): Board | null {
  if (!board.things.some((thing) => thing.name === name)) return null;
  return {
    schemaVersion: 1,
    things: board.things.map((thing) => {
      if (thing.name !== name) return thing;
      const next = { ...thing };
      if (home === null) delete next.home;
      else next.home = home;
      return next;
    }),
  };
}

/** `null` for a name the board lacks. */
export function removeThing(board: Board, name: string): Board | null {
  if (!board.things.some((thing) => thing.name === name)) return null;
  return { schemaVersion: 1, things: board.things.filter((thing) => thing.name !== name) };
}
