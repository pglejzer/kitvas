// A link of a prototype leads out of its screen (R-CONTROL-13 of `reference/controls.md`): the
// address it names is no page the studio serves. Followed inside a card, it would put the studio's
// refusal in the prototype's place. So in the studio the frame keeps its page: a press on such a
// link loads nothing. A link to a place on the same page still scrolls there, and a page opened on
// its own, or by a check, follows its links as any page does.

import { isPageAddress } from '../../channel/protocol.ts';

/** What the guard reads of an element a press went through. */
export type Pressed = {
  matches(selector: string): boolean;
  getAttribute(name: string): string | null;
};

/**
 * The elements a press went through, the innermost first. Outside an open shadow root its host
 * stands for all in it as `event.target`, so a link in there is only found on this path.
 */
export const pressedOf = (event: Event): Element[] =>
  event.composedPath().filter((one) => one instanceof Element);

/** The nearest link's `href` as written; `null` for a press on no link. */
const hrefOf = (pressed: readonly Pressed[]): string | null =>
  pressed.find((one) => one.matches('a[href], area[href]'))?.getAttribute('href') ?? null;

/** The nearest link's `href` as written, when it is an address of the prototype; else `null`. */
export function pageAddress(pressed: readonly Pressed[]): string | null {
  const href = hrefOf(pressed);
  return href !== null && isPageAddress(href) ? href : null;
}

/**
 * Whether the press is on a link that would load another document than `page`: any address but
 * `page`'s own, whatever its end after `#`. An address that cannot be read loads nothing.
 */
export function leadsOut(pressed: readonly Pressed[], page: string): boolean {
  const href = hrefOf(pressed);
  if (href === null) return false;
  try {
    const to = new URL(href, page);
    const from = new URL(page);
    to.hash = '';
    from.hash = '';
    return to.href !== from.href;
  } catch {
    return false;
  }
}

/**
 * Keeps the frame's page from here on. It listens before the page's own handlers and only takes
 * the browser's own answer away, so a link's `onClick` still runs.
 */
export function keepPage(): void {
  document.addEventListener(
    'click',
    (event) => {
      if (leadsOut(pressedOf(event), location.href)) event.preventDefault();
    },
    true,
  );
}
