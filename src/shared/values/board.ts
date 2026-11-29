// The board around the page (plan 30): the things a version keeps beside its page, each one
// element in files of its own, lying where the person put it. Pure values and rules, no package:
// the server, the studio's page and the frame all import this file. The file a version keeps them
// in is read by the drafts module (`src/drafts/domain/board.ts`).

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
 * One thing on the board. `x` and `y` are whole world pixels from the top left of the card of the
 * width shown, each within `MAX_PLACE`; `box` is the width of the thing's own box; `card` is the
 * width of the window its frame draws in, the width of the card it was made at. `home`: where its
 * element stood in the page when it was taken out (the id of a neighbour and the side of it), so
 * "Put back" knows the place, and `path`, the copy it was of each `.map` around it there (ADR
 * 0060), where its entry goes back into its list. `variant`: the request and the index of the
 * Claude variant it shows. `fit`: its box hugs what it holds, at most `box` wide (a component
 * from the palette); without it the box is `box` wide, as the element was in the card it was
 * taken from.
 */
export type Thing = {
  name: string;
  x: number;
  y: number;
  box: number;
  card: number;
  home?: { anchor: string; place: 'before' | 'after' | 'first' | 'last'; path?: number[] };
  variant?: { request: string; index: number };
  fit?: true;
};

/** A home as a schema or an op names it, with no `path` key when it has none. */
export function thingHome(home: {
  anchor: string;
  place: NonNullable<Thing['home']>['place'];
  path?: number[] | undefined;
}): NonNullable<Thing['home']> {
  const { path, ...rest } = home;
  return path === undefined ? rest : { ...rest, path };
}

export type Board = { schemaVersion: 1; things: Thing[] };

/** The name of a thing's style sheet and of its root's class: `PriceCard` gives `price-card`. */
export function kebab(name: string): string {
  return name.replace(
    /[A-Z]/g,
    (letter, at: number) => `${at === 0 ? '' : '-'}${letter.toLowerCase()}`,
  );
}
