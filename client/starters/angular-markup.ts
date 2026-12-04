// The markup the starter of an Angular package reads of what the package drew, as the judge's page
// holds it: without what the framework writes for a person who debugs and without the mark the run
// puts on what an example opened.

import { OPENED_MARK, SCOPE_MARK } from '../../src/checks/domain/kit/original-page.ts';

/** The attributes the framework writes only for a person who debugs. */
const DEBUG = 'ng-reflect-';

/**
 * The root's markup without the attributes written only for debugging and without the run's mark on
 * what an example opened. Each input and option holds its live state as its attribute (`checked`,
 * `selected`): a property binding sets only the property, and the markup is written from the
 * attributes. `unwrapped`, an element inside the root, stands as what it holds.
 */
export function markupOf(root: Element, unwrapped?: Element): string {
  const copy = root.cloneNode(true) as Element;
  // The copy's elements stand in the same order as the live ones.
  const live = [root, ...root.querySelectorAll('*')];
  const copied = [copy, ...copy.querySelectorAll('*')];
  for (const [at, element] of copied.entries()) {
    for (const name of element.getAttributeNames()) {
      if (name.startsWith(DEBUG) || name === OPENED_MARK) element.removeAttribute(name);
    }
    const own = live[at];
    if (own instanceof HTMLInputElement) element.toggleAttribute('checked', own.checked);
    else if (own instanceof HTMLOptionElement) element.toggleAttribute('selected', own.selected);
  }
  const inner = unwrapped === undefined ? undefined : copied[live.indexOf(unwrapped)];
  if (inner !== undefined && inner !== copy) inner.replaceWith(...inner.childNodes);
  return copy.outerHTML;
}

/** Markup with the scope mark of `name` on its first element. */
export const withMark = (html: string, name: string): string =>
  html.replace(/^<[^\s/>]+/, (tag) => `${tag} ${SCOPE_MARK}="${name}"`);
