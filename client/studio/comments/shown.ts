// Whether the comment numbers stand on the page: this screen's own choice, kept for the tab, so a
// page that loads again remembers it. Storage may be missing or throw: then the page alone keeps it.

const KEY = 'kitvas.comments.shown';

const listeners: ((on: boolean) => void)[] = [];
let shown: boolean | undefined;

/** Whether the numbers stand on the page; yes until this tab chose otherwise. */
export function commentsShown(): boolean {
  if (shown === undefined) {
    try {
      shown = sessionStorage.getItem(KEY) !== 'off';
    } catch {
      shown = true;
    }
  }
  return shown;
}

/** Turns the numbers on or off and tells the listeners of a change. */
export function showComments(on: boolean): void {
  if (on === commentsShown()) return;
  shown = on;
  try {
    sessionStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Without storage the choice is not kept; nothing else depends on it.
  }
  for (const listener of listeners) listener(on);
}

/** Hears each change. */
export function onCommentsShown(listener: (on: boolean) => void): void {
  listeners.push(listener);
}
