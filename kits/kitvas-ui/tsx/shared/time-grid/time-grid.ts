export type Slot = { id: string; start: string; end: string };

export type Placed = {
  id: string;
  /** Hours from the first hour shown. */
  top: number;
  /** Hours long. */
  height: number;
  /** The lane the item takes, from 0. */
  lane: number;
  /** How many lanes the items it overlaps share. */
  lanes: number;
};

/** `HH:MM` as hours, minutes as a fraction. */
export function toHours(time: string): number {
  const [hours = '0', minutes = '0'] = time.split(':');
  return Number(hours) + Number(minutes) / 60;
}

export const hourLabel = (hour: number): string => `${hour}:00`;

/**
 * Where each slot of one day goes: its top and height from `from`, and a lane. Slots that overlap
 * share the width side by side; slots that only touch do not overlap. The result is in time order.
 */
export function placeSlots(slots: readonly Slot[], from: number): Placed[] {
  const sorted = slots
    .map((slot) => ({ id: slot.id, start: toHours(slot.start), end: toHours(slot.end) }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let laneEnds: number[] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;
  const close = (): void => {
    for (const item of group) placed.push({ ...item, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
    groupEnd = Number.NEGATIVE_INFINITY;
  };
  for (const slot of sorted) {
    if (slot.start >= groupEnd) close();
    const free = laneEnds.findIndex((end) => end <= slot.start);
    const lane = free === -1 ? laneEnds.length : free;
    laneEnds[lane] = slot.end;
    groupEnd = Math.max(groupEnd, slot.end);
    group.push({
      id: slot.id,
      top: slot.start - from,
      height: slot.end - slot.start,
      lane,
      lanes: 1,
    });
  }
  close();
  return placed;
}
