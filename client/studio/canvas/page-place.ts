// Where a place of a frame lies on the page, and where a box must stand to stay on screen. Pure
// rules, apart from the editor, as a guest's script may not hold its files.

/** A point in the frame's CSS pixels as page pixels, from the frame's corner and the zoom. */
export function toPagePoint(
  corner: { left: number; top: number },
  zoom: number,
  point: { x: number; y: number },
): { x: number; y: number } {
  return { x: corner.left + point.x * zoom, y: corner.top + point.y * zoom };
}

/** A box in frame pixels as page pixels: its corner moves like a point, its size scales. */
export function toPageBox(
  corner: { left: number; top: number },
  zoom: number,
  box: { x: number; y: number; width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  return {
    ...toPagePoint(corner, zoom, box),
    width: box.width * zoom,
    height: box.height * zoom,
  };
}

/** Keeps a box on screen: moved left or up by the amount it would stick out. */
export function clampToView(
  at: { x: number; y: number },
  size: { width: number; height: number },
  view: { width: number; height: number },
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(at.x, view.width - size.width)),
    y: Math.max(0, Math.min(at.y, view.height - size.height)),
  };
}
