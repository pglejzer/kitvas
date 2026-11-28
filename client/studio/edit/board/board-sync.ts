// What the board's operations do to the things the page draws (plan 30, task 3), as pure rules: the
// things after a request, and what differs between two boards, so an undo or a redo moves, adds or
// removes figures without a load. `board-edit.ts` wires them to the board's view.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { Thing } from '../../../../src/shared/values/board.ts';

/** The things after `ops`, the way the server's operations write the board file. */
export function thingsAfter(things: readonly Thing[], ops: readonly EditOp[]): Thing[] {
  let next = [...things];
  for (const op of ops) {
    if (op.op === 'addThing') {
      const { name, x, y, box, card, home, variant } = op;
      next = [
        ...next,
        {
          name,
          x,
          y,
          box,
          card,
          ...(home === undefined ? {} : { home }),
          ...(variant === undefined ? {} : { variant }),
        },
      ];
    } else if (op.op === 'placeThing') {
      next = next.map((thing) => (thing.name === op.name ? { ...thing, x: op.x, y: op.y } : thing));
    } else if (op.op === 'removeThing') {
      next = next.filter((thing) => thing.name !== op.name);
    } else if (op.op === 'unmarkThing') {
      next = next.map((thing) => {
        if (thing.name !== op.name) return thing;
        const unmarked = { ...thing };
        delete unmarked.variant;
        return unmarked;
      });
    }
  }
  return next;
}

/** What the page does to go from one board to another. */
export type BoardChange = { add: Thing[]; remove: string[]; place: Thing[] };

export function diffBoard(before: readonly Thing[], after: readonly Thing[]): BoardChange {
  const was = new Map(before.map((thing) => [thing.name, thing]));
  const is = new Map(after.map((thing) => [thing.name, thing]));
  return {
    add: after.filter((thing) => !was.has(thing.name)),
    remove: before.filter((thing) => !is.has(thing.name)).map((thing) => thing.name),
    place: after.filter((thing) => {
      const old = was.get(thing.name);
      return old !== undefined && (old.x !== thing.x || old.y !== thing.y);
    }),
  };
}

/** Whether `ops` write the board file. */
export const writesBoard = (ops: readonly EditOp[]): boolean =>
  ops.some(
    (op) =>
      op.op === 'addThing' ||
      op.op === 'placeThing' ||
      op.op === 'removeThing' ||
      op.op === 'unmarkThing',
  );
