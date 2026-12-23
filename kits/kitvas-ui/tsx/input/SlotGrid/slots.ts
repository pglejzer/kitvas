import { toHours } from '../../shared/time-grid/time-grid.ts';

export type SlotTone = 'light' | 'dusk' | 'dark';

/** What the keys need to know of a slot. */
export type SlotCell = { id: string; row: string; at: string; left: number };

export type MarkKind = 'yours' | 'free' | 'taken';

/** The full hour a time `HH:MM` falls in. */
export const hourOf = (time: string): number => Math.floor(toHours(time));

/** Where a time stands on the axis from hour `from` to hour `to`, in per cent. */
export const percentOf = (time: string, from: number, to: number): number =>
  ((toHours(time) - from) / (to - from)) * 100;

/** The tone of the ground that covers `hours` (an hour and a half is 1.5); light where none does. */
export function toneAt(
  grounds: readonly { from: string; to: string; tone: SlotTone }[],
  hours: number,
): SlotTone {
  const ground = grounds.find((one) => toHours(one.from) <= hours && hours < toHours(one.to));
  return ground?.tone ?? 'light';
}

/**
 * Which side of its time each flag stands on: the side with more room, up to the flag beside it
 * (or the end of the axis, `from` and `to`). More room before means it ends at its time.
 */
export function sidesOf(
  times: readonly string[],
  from: number,
  to: number,
): ('before' | 'after')[] {
  const hours = times.map(toHours);
  return hours.map((at) => {
    const before = Math.max(from, ...hours.filter((other) => other < at));
    const after = Math.min(to, ...hours.filter((other) => other > at));
    return at - before > after - at ? 'before' : 'after';
  });
}

/** One mark for each place: the person's own first, then the free ones, then the taken. */
export function marksOf(
  places: number,
  left: number,
  yours: number,
): { key: string; kind: MarkKind }[] {
  const marks: { key: string; kind: MarkKind }[] = [];
  for (let place = 0; place < places; place += 1) {
    marks.push({
      key: `m${place}`,
      kind: place < yours ? 'yours' : place < left ? 'free' : 'taken',
    });
  }
  return marks;
}

// Each arrow key moves along the row (the hours) or across the rows, one step. On a grid that is
// turned, the hours go down and the rows stand side by side, so the keys swap their axes.
type Move = readonly ['along' | 'across', 1 | -1];
const WIDE: Record<string, Move> = {
  ArrowRight: ['along', 1],
  ArrowLeft: ['along', -1],
  ArrowDown: ['across', 1],
  ArrowUp: ['across', -1],
};
const TURNED: Record<string, Move> = {
  ArrowDown: ['along', 1],
  ArrowUp: ['along', -1],
  ArrowRight: ['across', 1],
  ArrowLeft: ['across', -1],
};

/**
 * The slot a key moves to from `from`, or undefined when the key moves nowhere. Slots with fewer
 * than `need` places left are skipped. Home and End go to the first and the last of the row;
 * across the rows the same hour is taken, from the next row that has a slot at it.
 */
export function nextSlot<Slot extends SlotCell>(
  slots: readonly Slot[],
  rows: readonly string[],
  from: Slot,
  key: string,
  need: number,
  turned: boolean,
): Slot | undefined {
  const pressable = (slot: Slot): boolean => slot.left >= need;
  const own = slots
    .filter((slot) => slot.row === from.row && pressable(slot))
    .sort((a, b) => toHours(a.at) - toHours(b.at));
  if (key === 'Home') return own[0];
  if (key === 'End') return own.at(-1);
  const move = (turned ? TURNED : WIDE)[key];
  if (!move) return undefined;
  const [axis, step] = move;
  if (axis === 'along') return own[own.findIndex((slot) => slot.id === from.id) + step];
  for (let at = rows.indexOf(from.row) + step; at >= 0 && at < rows.length; at += step) {
    const found = slots.find(
      (slot) => slot.row === rows[at] && slot.at === from.at && pressable(slot),
    );
    if (found) return found;
  }
  return undefined;
}
