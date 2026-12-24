// For an overlay that takes the pointer (the lens pins, the comment numbers): a press on it is its
// own. Outside its closed shadow root every listener sees the host as the event's target, so the
// overlay listens on the window from the start, before the editor and the gestures add theirs, and
// there stops every pointer event whose target is its host. Moves are not stopped.

/** Stopped at the window when the target is the host: nothing of the page or the editor hears it. */
const EVENTS = [
  'pointerdown',
  'mousedown',
  'pointerup',
  'mouseup',
  'click',
  'dblclick',
  'auxclick',
  'contextmenu',
] as const;

/** Whether an event's target is the overlay host with this tag name: a press in it, seen from outside. */
export function isHost(target: unknown, name: string): boolean {
  return (
    typeof target === 'object' &&
    target !== null &&
    'localName' in target &&
    target.localName === name
  );
}

/**
 * `heard` gets every pointer event on the element `host` answers, and nothing else does. Call it when
 * the overlay is made: listeners of one target run in the order they were added.
 */
export function ownPointer(host: () => unknown, heard: (event: MouseEvent) => void): void {
  if (typeof window === 'undefined') return;
  const onPointer = (event: MouseEvent): void => {
    const own = host();
    if (own === undefined || event.target !== own) return;
    event.stopImmediatePropagation();
    // No text selection, focus move, menu or link: the pointer events keep their default, so the
    // mouse events and the click still come.
    if (event.type !== 'pointerdown' && event.type !== 'pointerup') event.preventDefault();
    heard(event);
  };
  for (const type of EVENTS) window.addEventListener(type, onPointer, { capture: true });
}
