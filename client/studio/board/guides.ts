// A move on the board with its guides (plan 31, part A). `moveThings` is what a thing's label does
// when it is dragged: every selected thing goes when the label is one of theirs, the box around
// them snaps (`snapMove`) to the other things, the cards and the sections the cards show, all taken
// once at the press, and the board hears the places once, at the release. `mountGuides` is the
// layer `[data-board-guides]` in the canvas's world that draws a step's snap: the lines of the
// edges and centres it holds to, the distance to the nearest box on each side (`24 px`, or
// `space-24 · 24 px` for a gap that is a spacing token), and the gaps it made equal. Everything is
// in world pixels; the skin keeps a line one pixel and a label one size on the screen. A step
// writes the elements it already has and makes only those it lacks.

import { type Box, type Point, unionBox } from '../canvas/zoom.ts';
import { text } from '../edit/texts.ts';
import { type Axis, moveTo, other, startOf } from './arrange/row.ts';
import {
  type Gap,
  type Line,
  type Snap,
  type SnapInput,
  type SpacingToken,
  snapMove,
  type Target,
} from './arrange/snap.ts';
import type { MoveDeps, MoveKeys } from './move.ts';

/** What a gesture on things does on the board (`board.ts`), for a label and for a gap handle. */
export type Carry = {
  /** A gesture began: nothing is measured until it ends, and no frame takes the pointer. */
  lift(): void;
  /** The things are drawn with their boxes' top lefts at `places` (world pixels), not stored. */
  draw(places: ReadonlyMap<string, Point>): void;
  /** The gesture ended with the things at `places`, or was cancelled (`null`). */
  drop(names: readonly string[], places: ReadonlyMap<string, Point> | null): void;
};

/** A distance's words: the token's name and its px, or the px alone. */
export function gapText(px: number, token: string | null): string {
  const size = Math.round(px);
  return token === null ? text('board.px', { px: size }) : text('board.gap', { token, px: size });
}

/** What a step snaps against, taken at the press. */
export type Around = Pick<SnapInput, 'targets' | 'tokens' | 'zoom'>;

/**
 * The snap of a move of `from` (the box around the moving things at the press) by `dx`, `dy`, in
 * whole pixels. Ctrl or Cmd snaps nothing; Shift keeps the axis with the longer way, and the other
 * stays as it was at the press, with no snap or mark of its own.
 */
export function guidedSnap(
  around: Around,
  from: Box,
  dx: number,
  dy: number,
  keys: MoveKeys,
): Snap {
  const longer: Axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  const held: Axis | null = keys.axis ? other(longer) : null;
  const moved = {
    ...from,
    x: held === 'x' ? from.x : Math.round(from.x + dx),
    y: held === 'y' ? from.y : Math.round(from.y + dy),
  };
  const snap = snapMove({ ...around, moved, free: keys.free });
  if (held === null || startOf(snap.box, held) === startOf(moved, held)) return snap;
  const kept = (mark: Line | Gap): boolean => mark.axis !== held;
  const back = moveTo(snap.box, held, startOf(moved, held));
  return {
    ...snapMove({ ...around, moved: back, free: true }),
    lines: snap.lines.filter(kept),
    equal: snap.equal.filter(kept),
  };
}

export type ThingMoveDeps = Carry & {
  zoom(): number;
  /** Every thing's box, as the board placed it. */
  boxes(): ReadonlyMap<string, Box>;
  /** The things whose root is selected. */
  selected(): readonly string[];
  tokens(): readonly SpacingToken[];
  /** The cards' boxes: a layout read, once at the press. */
  cards(): readonly Box[];
  /** The sections each card shows, which answer during the first frames. */
  sections(): readonly Promise<readonly Box[]>[];
  guides: Pick<Guides, 'show' | 'clear'>;
};

/** One drag: the boxes of what moves, as at the press, the box around them, what it snaps to. */
type Moving = { movers: ReadonlyMap<string, Box>; from: Box; around: Around };

/** The way the snapped box went, laid on every moving box: their new top lefts. */
function placesOf(moving: Moving, snap: Snap): Map<string, Point> {
  const dx = snap.box.x - moving.from.x;
  const dy = snap.box.y - moving.from.y;
  return new Map(
    [...moving.movers].map(([name, box]) => [name, { x: box.x + dx, y: box.y + dy }] as const),
  );
}

/** What the label of the thing `name` does when it is dragged; its click is the board's. */
export function moveThings(name: string, deps: ThingMoveDeps): Omit<MoveDeps, 'click'> {
  let moving: Moving | null = null;

  /** The drag ends once: at the way `at`, or back where it began (`null`). */
  function finish(at: { dx: number; dy: number; keys: MoveKeys } | null): void {
    const now = moving;
    moving = null;
    if (!now) return;
    deps.guides.clear();
    const snap = at && guidedSnap(now.around, now.from, at.dx, at.dy, at.keys);
    deps.drop([...now.movers.keys()], snap ? placesOf(now, snap) : null);
  }

  return {
    zoom: () => deps.zoom(),
    begin() {
      const boxes = deps.boxes();
      const selected = deps.selected();
      const names = selected.includes(name) ? selected : [name];
      const movers = new Map(
        names.flatMap((one) => {
          const box = boxes.get(one);
          return box === undefined ? [] : [[one, box] as const];
        }),
      );
      const from = unionBox([...movers.values()]);
      if (from === null) return;
      const targets: Target[] = [
        ...[...boxes]
          .filter(([one]) => !movers.has(one))
          .map(([, box]): Target => ({ box, kind: 'thing' })),
        ...deps.cards().map((box): Target => ({ box, kind: 'card' })),
      ];
      const now: Moving = {
        movers,
        from,
        around: { targets, tokens: deps.tokens(), zoom: deps.zoom() },
      };
      moving = now;
      // A card's sections join the targets when it answers, if the drag still runs.
      for (const answer of deps.sections()) {
        void answer.then((found) => {
          if (moving !== now) return;
          targets.push(...found.map((box): Target => ({ box, kind: 'section' })));
        });
      }
      deps.lift();
    },
    step(dx, dy, keys) {
      if (!moving) return;
      const snap = guidedSnap(moving.around, moving.from, dx, dy, keys);
      deps.draw(placesOf(moving, snap));
      deps.guides.show(snap);
    },
    end: (dx, dy, keys) => finish({ dx, dy, keys }),
    cancel: () => finish(null),
  };
}

export type Guides = {
  /** The layer in the world; the gap handles live in it too. */
  layer: HTMLElement;
  show(snap: Snap): void;
  clear(): void;
};

/** A segment that runs along `along`, at `at` on the other axis, from `from` to `to`. */
function segment(made: HTMLElement, along: Axis, at: number, from: number, to: number): void {
  const { style } = made;
  const length = `${Math.max(0, to - from)}px`;
  made.dataset.along = along;
  style.left = `${along === 'x' ? from : at}px`;
  style.top = `${along === 'x' ? at : from}px`;
  style.width = along === 'x' ? length : '';
  style.height = along === 'x' ? '' : length;
}

/** The first `count` elements of a kind, made in `layer` while there are fewer; the rest hide. */
function pool(layer: HTMLElement, make: () => HTMLElement): (count: number) => HTMLElement[] {
  const made: HTMLElement[] = [];
  return (count) => {
    while (made.length < count) {
      const one = make();
      layer.append(one);
      made.push(one);
    }
    made.forEach((one, index) => {
      const hide = index >= count;
      if (one.hidden !== hide) one.hidden = hide;
    });
    return made;
  };
}

function div(className: string): HTMLElement {
  const made = document.createElement('div');
  made.className = className;
  return made;
}

export function mountGuides(world: HTMLElement): Guides {
  const layer = div('board-guides');
  layer.dataset.boardGuides = '';
  // After the board's host, which it lies over; no frame moves in the DOM.
  world.append(layer);
  const lines = pool(layer, () => div('board-guide'));
  const measures = pool(layer, () => {
    const made = div('board-measure');
    const label = document.createElement('span');
    label.className = 'board-measure-label';
    made.append(label);
    return made;
  });

  function measure(made: HTMLElement, gap: Gap, equal: boolean): void {
    segment(made, gap.axis, gap.across, gap.from, gap.to);
    made.toggleAttribute('data-equal', equal);
    made.toggleAttribute('data-token', gap.token !== null);
    const words = gapText(gap.to - gap.from, gap.token);
    const label = made.firstElementChild;
    if (label && label.textContent !== words) label.textContent = words;
  }

  return {
    layer,
    show(snap) {
      const drawn = lines(snap.lines.length);
      snap.lines.forEach((line, index) => {
        // A line on the axis x holds the box at `x = at`: it runs down.
        const made = drawn[index];
        if (made) segment(made, line.axis === 'x' ? 'y' : 'x', line.at, line.from, line.to);
      });
      // The equal gaps after the distances, so a gap that is both shows as equal.
      const marks = [
        ...snap.gaps.map((gap) => ({ gap, equal: false })),
        ...snap.equal.map((gap) => ({ gap, equal: true })),
      ];
      const shown = measures(marks.length);
      marks.forEach(({ gap, equal }, index) => {
        const made = shown[index];
        if (made) measure(made, gap, equal);
      });
    },
    clear() {
      lines(0);
      measures(0);
    },
  };
}
