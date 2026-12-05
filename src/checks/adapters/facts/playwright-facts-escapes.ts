// Runs in the page, after the facts walk: absolutely placed elements that reach past the page's
// right edge out of a scroll box that does not hold them. Such an element is laid out
// against an ancestor above its nearest scroll box, so that box neither cuts nor scrolls it and the
// page grows sideways; a visually hidden label in a wide table's last header cell is the usual
// case. Each is named with that scroll box.
//
// Everything here is serialized into the page: it uses no name from outside the function, only
// the node list and the helpers the walk left on `window` (`playwright-facts-walk.ts`).

import type { PageFacts } from '../../domain/page/facts.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

/** `slack`: past the edge by this much or less is rounding. */
export function readEscapes(slack: number): PageFacts['escapes'] {
  const scope = window as unknown as FactsWindow;
  const tools = scope.__KITVAS_TOOLS__;
  if (tools === undefined) return [];
  const edge = document.documentElement.clientWidth + slack;
  /** Lays out its absolute descendants: positioned, transformed or contained. */
  const holds = (style: CSSStyleDeclaration): boolean =>
    style.position !== 'static' ||
    style.transform !== 'none' ||
    /\b(layout|paint|strict|content)\b/.test(style.contain);
  const escapes: PageFacts['escapes'] = [];
  (scope.__KITVAS_NODES__ ?? []).forEach((element, node) => {
    if (getComputedStyle(element).position !== 'absolute') return;
    if (element.getBoundingClientRect().right + window.scrollX <= edge) return;
    // Up to the containing block: a scroll box passed on the way does not hold the element.
    let scroller: Element | null = null;
    for (
      let up = element.parentElement;
      up !== null && up !== document.body;
      up = up.parentElement
    ) {
      const style = getComputedStyle(up);
      if (holds(style)) break;
      if (scroller === null && style.overflowX !== 'visible') scroller = up;
    }
    const at = scroller === null ? -1 : tools.index(scroller);
    if (at !== -1) escapes.push({ node, scroller: at });
  });
  return escapes;
}
