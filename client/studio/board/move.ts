// The press and drag of a board's handle (plans 30 and 31): a thing's label moves the thing (and
// every selected thing with it), a gap handle moves a row. A press that moves more than `MOVE_PX`
// screen pixels drags; one let go before that is a click. The element holds the pointer from the
// press on, so the release reaches it over any frame. While the drag runs nothing of the layout is
// read: the way the pointer went, divided by the zoom read at the press, is the way the drag goes,
// and one step a frame is told, in `requestAnimationFrame`, with the keys the pointer last carried.
// The drag ends once: on the release, on a move with no button down, or when the pointer is lost;
// Esc and a cancelled pointer put it back.

/** A press that moves this far, in pixels on the screen, drags the thing (as a drag in a frame). */
export const MOVE_PX = 4;

/** The keys held while dragging: `free` is Ctrl or Cmd (no snap), `axis` is Shift (one axis). */
export type MoveKeys = { free: boolean; axis: boolean };

/** The keys of a pointer event; Cmd on a Mac is Ctrl. */
export const keysOf = (event: {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}): MoveKeys => ({ free: event.ctrlKey || event.metaKey, axis: event.shiftKey });

export type MoveDeps = {
  /** The canvas zoom, read once at the press. */
  zoom(): number;
  /** The drag began. */
  begin(): void;
  /** The pointer went `dx`, `dy` world pixels from the press; at most once a frame. */
  step(dx: number, dy: number, keys: MoveKeys): void;
  /** The drag ended `dx`, `dy` world pixels from the press, with the keys of its last step. */
  end(dx: number, dy: number, keys: MoveKeys): void;
  /** The drag was cancelled: what it moved lies where it lay. */
  cancel(): void;
  /** A press let go without a drag; `add` with Shift, Ctrl or Cmd held. */
  click(add: boolean): void;
};

type Press = {
  pointer: number;
  x: number;
  y: number;
  zoom: number;
  dragging: boolean;
  dx: number;
  dy: number;
  keys: MoveKeys;
  frame: number;
};

/** Returns the way to stop: a drag that runs is cancelled. */
export function mountMove(label: HTMLElement, deps: MoveDeps): () => void {
  let press: Press | null = null;

  /**
   * Ends the press once. A drag ends where it is (`release`, `lost`) or goes back (`cancel`); a
   * press that never moved is a click only when it was let go.
   */
  function finish(how: 'release' | 'lost' | 'cancel', add = false): void {
    const done = press;
    if (!done) return;
    press = null;
    if (done.frame !== 0) cancelAnimationFrame(done.frame);
    if (label.hasPointerCapture(done.pointer)) label.releasePointerCapture(done.pointer);
    if (!done.dragging) {
      if (how === 'release') deps.click(add);
    } else if (how === 'cancel') deps.cancel();
    else deps.end(done.dx, done.dy, done.keys);
  }

  label.addEventListener('pointerdown', (event) => {
    if (press || event.button !== 0) return;
    // No text is selected while the label is pressed; the label takes the keys from a frame that
    // had them, so Esc reaches the page.
    event.preventDefault();
    label.focus({ preventScroll: true });
    try {
      label.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone: the press ends with the next `pointerup`.
    }
    const zoom = deps.zoom();
    press = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      zoom: zoom > 0 ? zoom : 1,
      dragging: false,
      dx: 0,
      dy: 0,
      keys: keysOf(event),
      frame: 0,
    };
  });

  label.addEventListener('pointermove', (event) => {
    const now = press;
    if (!now || event.pointerId !== now.pointer) return;
    // The release was missed (it happened outside the window): the drag ends where it is.
    if ((event.buttons & 1) === 0) {
      finish('lost');
      return;
    }
    const sx = event.clientX - now.x;
    const sy = event.clientY - now.y;
    if (!now.dragging) {
      if (Math.hypot(sx, sy) <= MOVE_PX) return;
      now.dragging = true;
      deps.begin();
    }
    now.dx = sx / now.zoom;
    now.dy = sy / now.zoom;
    now.keys = keysOf(event);
    if (now.frame !== 0) return;
    now.frame = requestAnimationFrame(() => {
      now.frame = 0;
      if (press === now) deps.step(now.dx, now.dy, now.keys);
    });
  });

  label.addEventListener('pointerup', (event) => {
    if (event.pointerId !== press?.pointer) return;
    finish('release', event.shiftKey || event.ctrlKey || event.metaKey);
  });
  label.addEventListener('pointercancel', (event) => {
    if (event.pointerId === press?.pointer) finish('cancel');
  });
  // The capture went without a release the label heard: what was dragged stays where it is.
  label.addEventListener('lostpointercapture', (event) => {
    if (event.pointerId === press?.pointer) finish('lost');
  });
  // Before every other listener: Esc ends the drag and nothing else, the selection stays.
  const keys = new AbortController();
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !press?.dragging) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finish('cancel');
    },
    { capture: true, signal: keys.signal },
  );
  return () => {
    finish('cancel');
    keys.abort();
  };
}
