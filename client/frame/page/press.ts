// In the player, an element that leads to another screen takes the press: the page's own handlers
// and a link's own navigation do not hear it, and the studio is told which element was pressed.
// A link to an address of the prototype is told by its `href`. A press by keyboard (Enter or Space
// on a button or a link) arrives as a `click` too, so one listener covers pointer and keyboard. It
// listens on the window in the capture phase, before the page's handlers.

import { MARKED } from '../edit/pick.ts';
import { pageAddress, pressedOf } from './links.ts';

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

/** What the studio is told of a press. */
export type Press = { id: string } | { href: string };

/**
 * Starts the catch. A `click` on a linked element is stopped (`preventDefault`, `stopPropagation`)
 * and `post` gets its id. In a player, a plain press on a link to an address of the prototype
 * gives `post` its `href`; the page's own handlers still hear it. Any other press is left alone.
 * `set` names the linked ids, and only a player calls it.
 */
export function catchLinked(post: (press: Press) => void): { set(ids: readonly string[]): void } {
  let linked: ReadonlySet<string> | null = null;
  window.addEventListener(
    'click',
    (event) => {
      if (linked === null || !(event.target instanceof Element)) return;
      const id = linkedPress(event.target, linked);
      if (id !== null) {
        event.preventDefault();
        event.stopPropagation();
        post({ id });
        return;
      }
      // With a key held, or with another button, the press asks the browser for something else.
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const href = pageAddress(pressedOf(event));
      if (href === null) return;
      event.preventDefault();
      post({ href });
    },
    true,
  );
  return {
    set(ids) {
      linked = new Set(ids);
    },
  };
}
