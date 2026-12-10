// In the player, an element that leads to another screen takes the press: the page's own handlers
// and a link's own navigation do not hear it, and the studio is told which element was pressed.
// A press by keyboard (Enter or Space on a button or a link) arrives as a `click` too, so one
// listener covers pointer and keyboard. It listens on the window in the capture phase, before the
// page's handlers.

import { MARKED } from '../edit/pick.ts';

/** What the catch reads of the element a press landed on. */
export type PressTarget = {
  closest(selector: string): PressTarget | null;
  getAttribute(name: string): string | null;
  parentElement: PressTarget | null;
};

/**
 * The id of the nearest marked element, the pressed one included, that is in `linked`; `null` when
 * the press is on none of them. A child of a linked element (its icon, its label) counts as it.
 */
export function linkedPress(
  target: PressTarget | null,
  linked: ReadonlySet<string>,
): string | null {
  let node = target?.closest(MARKED) ?? null;
  while (node) {
    const id = node.getAttribute('data-ks');
    if (id !== null && linked.has(id)) return id;
    node = node.parentElement?.closest(MARKED) ?? null;
  }
  return null;
}

/**
 * Starts the catch: a `click` on a linked element is stopped (`preventDefault`, `stopPropagation`)
 * and `post` gets its id; any other press is left alone. `set` names the linked ids.
 */
export function catchLinked(post: (id: string) => void): { set(ids: readonly string[]): void } {
  let linked: ReadonlySet<string> = new Set();
  window.addEventListener(
    'click',
    (event) => {
      const id = event.target instanceof Element ? linkedPress(event.target, linked) : null;
      if (id === null) return;
      event.preventDefault();
      event.stopPropagation();
      post(id);
    },
    true,
  );
  return {
    set(ids) {
      linked = new Set(ids);
    },
  };
}
