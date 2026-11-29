// The board's side of a carry (plan 31, part B). `carryPart` is what goes with the pointer once a
// drag is carried past a card's edge, a thing's figure or the spare frame's picture, moved as a
// label moves its thing (`../guides.ts`): over the board it snaps and the guides show, over a card
// it goes as the pointer does; `../board.ts` wires it. `labelMove` is what a thing's label does:
// a thing that moves alone is the page's carry from the label's press (`carry.ts`), so let go
// over a card everything it holds goes in; several selected things move together on the board.

import type { Box, Point } from '../../canvas/zoom.ts';
import { moveThings, type ThingMoveDeps } from '../guides.ts';
import type { MoveDeps, MoveKeys } from '../move.ts';

/** What a carry moves on the board: a thing's figure, or a picture of `box` laid in the world. */
export type CarryPart = { name: string } | { box: Box; picture: HTMLElement };

/** The board's side of a carry; the pointer's way is in world pixels from where it began. */
export type BoardCarry = {
  /** Over the board the box snaps and the guides show; over a card it goes as the pointer does. */
  move(dx: number, dy: number, keys: MoveKeys, board: boolean): void;
  /** Let go over the board (a thing lies there now, `onPlaced`): the box's top left, as `box`. */
  drop(dx: number, dy: number, keys: MoveKeys): Point;
  /** Ended anywhere else: a thing goes back to its place, unless the board holds it. */
  end(): void;
};

/** What the board lends a carry: a label's move, and where the lead frame is in the world. */
export type BoardCarryDeps = ThingMoveDeps & { origin(): Point };

/** The name a picture moves under: no thing has it. */
const PICTURE = '';
/** Over a card the box goes as the pointer does. */
const FREE: MoveKeys = { free: true, axis: false };

/** `part.box` and the top left `drop` answers are from the lead frame's top left (world pixels). */
export function carryPart(part: CarryPart, deps: BoardCarryDeps): BoardCarry {
  const name = 'name' in part ? part.name : PICTURE;
  const shown = 'box' in part ? part : null;
  const origin = deps.origin();
  const from = shown && { ...shown.box, x: shown.box.x + origin.x, y: shown.box.y + origin.y };
  let board = true;
  let at: Point = { x: 0, y: 0 };
  const lay = (to: Point): void => {
    if (shown) shown.picture.style.transform = `translate(${to.x}px, ${to.y}px)`;
  };
  const engine = moveThings(name, {
    ...deps,
    selected: () => [],
    boxes: () => (from ? new Map<string, Box>([...deps.boxes(), [PICTURE, from]]) : deps.boxes()),
    draw(places) {
      const to = places.get(PICTURE);
      if (to) lay(to);
      else deps.draw(places);
    },
    drop(names, places) {
      const to = places?.get(name);
      if (to) at = { x: to.x - origin.x, y: to.y - origin.y };
      // A picture is no thing: the board only takes its gesture back.
      if (shown) deps.drop([], null);
      else deps.drop(names, places);
    },
    guides: {
      show: (snap) => (board ? deps.guides.show(snap) : deps.guides.clear()),
      clear: () => deps.guides.clear(),
    },
  });
  engine.begin();
  if (from) lay(from);
  return {
    move(dx, dy, keys, over) {
      board = over;
      engine.step(dx, dy, over ? keys : FREE);
    },
    drop(dx, dy, keys) {
      engine.end(dx, dy, keys);
      return at;
    },
    end: () => engine.cancel(),
  };
}

/** A label's drag that the page carries (`carry.ts`): the label's end or cancel ends it there. */
export type LabelRun = { end(): void; cancel(): void };

/**
 * What the label of the thing `name` does when it is dragged. A thing that moves alone (no other
 * selected thing goes with it) is the page's carry from the label's press when `carry` takes it:
 * the page hears the pointer from then on, and the label only ends or cancels it. Several
 * selected things, or a thing the page takes no carry of, move on the board (`moveThings`).
 */
export function labelMove(
  name: string,
  label: HTMLElement,
  deps: ThingMoveDeps,
  carry: (from: Point) => LabelRun | null,
): Omit<MoveDeps, 'click'> {
  const board = moveThings(name, deps);
  let from: Point = { x: 0, y: 0 };
  let carried: LabelRun | null = null;
  // Where the label was pressed, in page pixels: the carry's way is from there.
  label.addEventListener('pointerdown', (event) => {
    from = { x: event.clientX, y: event.clientY };
  });
  return {
    ...board,
    begin() {
      const selected = deps.selected();
      // One thing at a time goes into a page: with other selected things it moves with them.
      const alone = !selected.includes(name) || selected.length === 1;
      carried = alone ? carry(from) : null;
      if (carried === null) board.begin();
    },
    step(dx, dy, keys) {
      if (carried === null) board.step(dx, dy, keys);
    },
    end(dx, dy, keys) {
      if (carried === null) board.end(dx, dy, keys);
      else carried.end();
      carried = null;
    },
    cancel() {
      if (carried === null) board.cancel();
      else carried.cancel();
      carried = null;
    },
  };
}
