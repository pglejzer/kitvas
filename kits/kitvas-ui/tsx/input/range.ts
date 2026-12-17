/** The end of a date range never comes before its start; an empty day is left alone. */
export function fixRange(start: string, end: string): { start: string; end: string } {
  return start && end && start > end ? { start, end: start } : { start, end };
}

/** Moves one thumb of a two-thumb range; it stops one step short of the other. */
export function moveThumb(
  value: [number, number],
  which: 'start' | 'end',
  next: number,
  step: number,
): [number, number] {
  const [start, end] = value;
  return which === 'start'
    ? [Math.min(next, end - step), end]
    : [start, Math.max(next, start + step)];
}
