// The board around the page (plan 30): the things a version keeps beside its page, each one
// element in files of its own, lying where the person put it. Pure values and rules, no package:
// the server, the studio's page and the frame all import this file. The file a version keeps them
// in is read by the drafts module (`src/drafts/domain/board.ts`).

import { isRecord } from './guards.ts';
import type { Recorded } from './reads.ts';

/** Where a version says where each thing lies: beside `src/`, so placing a thing builds nothing. */
export const BOARD_FILE = 'board/things.json';

/** At most this many things a version; one more is refused. */
export const MAX_THINGS = 30;

/** A thing's name: the name of its component and of its files. */
export const THING_NAME = /^[A-Z][A-Za-z0-9]{0,39}$/;

/** How far from the page a thing may lie, in world pixels each way. */
export const MAX_PLACE = 20_000;

/** The widest box and window a thing may have, in pixels. */
export const MAX_BOX = 2560;

/**
 * The whitespace an element left its page with when it was carried out (plan 31), on the side of
 * it where it stood: `before` it (between what stood in front of it and the element) or `after` it.
 * Put back writes it there again, so the page comes back byte for byte.
 */
export type HomeGap = { before: string } | { after: string };

/** A gap's whitespace: spaces, tabs and line breaks, one at least. */
export const HOME_GAP = /^[ \t\r\n]+$/;

/** A name of an import as a home keeps it, and how many names one keeps at most. */
export const HOME_NAME = /^[A-Za-z_$][\w$]{0,99}$/;
export const MAX_HOME_NAMES = 100;

/**
 * One thing on the board. `x` and `y` are whole world pixels from the top left of the card of the
 * width shown, each within `MAX_PLACE`; `box` is the width of the thing's own box; `card` is the
 * width of the window its frame draws in, the width of the card it was made at. `home`: where its
 * element stood in the page when it was taken out (the id of a neighbour and the side of it), so
 * "Put back" knows the place, `path`, the copy it was of each `.map` around it there (ADR 0060),
 * where its entry goes back into its list, `gap`, the whitespace it left with, and `imported`,
 * the names its page's kit import held, in their order, when its leaving took one out, so Put back
 * writes each name where it stood. `variant`: the
 * request and the index of the Claude variant it shows. `fit`: its box hugs what it holds, at most
 * `box` wide (a component from the palette); without it the box is `box` wide, as the element was
 * in the card it was taken from.
 */
export type Thing = {
  name: string;
  x: number;
  y: number;
  box: number;
  card: number;
  home?: {
    anchor: string;
    place: 'before' | 'after' | 'first' | 'last';
    path?: number[];
    gap?: HomeGap;
    imported?: string[];
  };
  variant?: { request: string; index: number };
  /** A detached copy: the element it was copied from, and the literals it holds in place of what that read. */
  origin?: { id: string; reads: Recorded[] };
  /** The id of the element it holds when it stands that element in its ancestors (plan 47). */
  held?: string;
  fit?: true;
};

/** A gap as data holds it (a page's board, a kept history); `undefined` for anything else. */
export function gapOf(value: unknown): HomeGap | undefined {
  if (!isRecord(value)) return undefined;
  const { before, after } = value;
  if (typeof before === 'string' && after === undefined && HOME_GAP.test(before)) return { before };
  if (typeof after === 'string' && before === undefined && HOME_GAP.test(after)) return { after };
  return undefined;
}

const isHomeName = (value: unknown): value is string =>
  typeof value === 'string' && HOME_NAME.test(value);

/** A home's names as data holds them, or as a file's import has them; `undefined` for anything else. */
export function importedOf(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_HOME_NAMES)
    return undefined;
  return value.every(isHomeName) ? value : undefined;
}

/** A home as a schema or an op names it, with no `path`, `gap` or `imported` key when it has none. */
export function thingHome(home: {
  anchor: string;
  place: NonNullable<Thing['home']>['place'];
  path?: number[] | undefined;
  gap?: HomeGap | undefined;
  imported?: string[] | undefined;
}): NonNullable<Thing['home']> {
  const { path, gap, imported, ...rest } = home;
  return {
    ...rest,
    ...(path === undefined ? {} : { path }),
    ...(gap === undefined ? {} : { gap }),
    ...(imported === undefined ? {} : { imported }),
  };
}

/**
 * A thing as a schema or an op names it: a mark it leaves out stays out of the thing, so it is
 * never written back as `undefined`.
 */
export function thingOf({
  home,
  variant,
  origin,
  held,
  fit,
  ...thing
}: Omit<Thing, 'home' | 'variant' | 'origin' | 'held' | 'fit'> & {
  home?: Parameters<typeof thingHome>[0] | undefined;
  variant?: Thing['variant'] | undefined;
  origin?: Thing['origin'] | undefined;
  held?: string | undefined;
  fit?: true | undefined;
}): Thing {
  return {
    ...thing,
    ...(home === undefined ? {} : { home: thingHome(home) }),
    ...(variant === undefined ? {} : { variant }),
    ...(origin === undefined ? {} : { origin }),
    ...(held === undefined ? {} : { held }),
    ...(fit === undefined ? {} : { fit }),
  };
}

export type Board = { schemaVersion: 1; things: Thing[] };

/** The name of a thing's style sheet and of its root's class: `PriceCard` gives `price-card`. */
export function kebab(name: string): string {
  return name.replace(
    /[A-Z]/g,
    (letter, at: number) => `${at === 0 ? '' : '-'}${letter.toLowerCase()}`,
  );
}
