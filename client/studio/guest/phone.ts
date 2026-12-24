// On a phone the host's width would draw the draft too small to read, so a guest sees it in the
// phone's own size, edge to edge, until they ask for the host's view.

import type { Size } from '../canvas/zoom.ts';
import { PHONE_QUERY } from '../shell/layout.ts';

/**
 * `room`: the canvas's scroller. `changed` hears a new `size()`; `switched` says that the view
 * changed too, not only the size. `<main>` has `data-own` exactly while there is a size.
 */
export function createPhoneView({
  main,
  room,
  button,
  changed,
}: {
  main: HTMLElement;
  room: HTMLElement;
  button: HTMLButtonElement;
  changed(switched: boolean): void;
}) {
  const phone = window.matchMedia(PHONE_QUERY);
  let hosts = false;
  let size: Size | null = null;

  /** Reads what shows now; whether it differs from before. */
  function read(): boolean {
    const own = phone.matches && !hosts;
    main.toggleAttribute('data-own', own);
    const next = own ? { width: room.offsetWidth, height: room.offsetHeight } : null;
    const same = next?.width === size?.width && next?.height === size?.height;
    size = next;
    return !same;
  }

  function update(): void {
    const owned = size !== null;
    if (read()) changed(owned !== (size !== null));
  }

  read();
  phone.addEventListener('change', update);
  button.addEventListener('click', () => {
    hosts = !hosts;
    button.setAttribute('aria-pressed', String(hosts));
    update();
  });
  // The comments' sheet takes of the room: the frame follows, so no scroll sits in a scroll.
  new ResizeObserver(update).observe(room);

  return {
    /** The draft's size on this phone, whole pixels; `null` in the host's view. */
    size: (): Size | null => size,
  };
}
