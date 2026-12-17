export type Box = { left: number; top: number; right: number; bottom: number };
export type Size = { width: number; height: number };

const GAP = 4;
const MARGIN = 16;

/**
 * Where a floating panel goes, in viewport coordinates: under the anchor when it fits there, else
 * over it when that side has more room; from the anchor's other edge when `align` would leave the
 * view. `maxHeight` is the room of the side it took.
 */
export function placeFloating({
  anchor,
  panel,
  view,
  align,
}: {
  anchor: Box;
  panel: Size;
  view: Size;
  align: 'start' | 'end';
}): { left: number; top: number; maxHeight: number } {
  const below = view.height - anchor.bottom - GAP - MARGIN;
  const above = anchor.top - GAP - MARGIN;
  const down = panel.height <= below || below >= above;
  const maxHeight = Math.max(0, down ? below : above);
  const top = down ? anchor.bottom + GAP : anchor.top - GAP - Math.min(panel.height, maxHeight);

  const fromStart = anchor.left;
  const fromEnd = anchor.right - panel.width;
  const first = align === 'start' ? fromStart : fromEnd;
  const other = align === 'start' ? fromEnd : fromStart;
  const fits = (left: number) => left >= MARGIN && left + panel.width <= view.width - MARGIN;
  const left = fits(first) || !fits(other) ? first : other;
  const clamped = Math.max(MARGIN, Math.min(left, view.width - MARGIN - panel.width));
  return { left: clamped, top, maxHeight };
}
