// What an example of a Vue package drew, read as the judge's page holds it: what stands in the
// example's host and, when nothing there has a box, what its components moved to the end of the
// page first, as the judge stands it in the copy's page (`standMoved`).

import { EXAMPLE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import { boxless } from './boxes.ts';
import { keepShown, textOf } from './kept.ts';

/** The elements of a body that draw nothing, wherever a package puts them. */
const NOT_DRAWN = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);

/** What stands in `body` beside `host`. */
export const besideOf = (body: Element, host: Element): Element[] =>
  [...body.children].filter((one) => one !== host && !NOT_DRAWN.has(one.tagName));

/**
 * Those of `parts` (what the example drew outside its host) that belong to its markup: each one
 * still in the page when nothing in the host has a box, else none.
 */
export const movedIn = (host: Element, parts: Element[]): Element[] =>
  [...host.children].every(boxless) ? parts.filter((one) => one.isConnected) : [];

/**
 * A copy of `root` for its markup: each field holds its live state as its attribute or its text (a
 * property sets only the property), each element what it shows and no markup holds, and Vue's
 * comments, the run's mark, the sheets it draws, which are read with the others, and a blank page
 * that only hears a resize are left out.
 */
function copyOf(root: Element): Element {
  const copy = root.cloneNode(true) as Element;
  copy.removeAttribute(EXAMPLE_MARK);
  // The copy's elements stand in the same order as the live ones.
  const live = [root, ...root.querySelectorAll('*')];
  for (const [at, element] of [copy, ...copy.querySelectorAll('*')].entries()) {
    const own = live[at];
    if (own instanceof HTMLInputElement) {
      if (own.type === 'checkbox' || own.type === 'radio')
        element.toggleAttribute('checked', own.checked);
      else if (own.value !== own.defaultValue) element.setAttribute('value', own.value);
    } else if (own instanceof HTMLOptionElement) element.toggleAttribute('selected', own.selected);
    else if (own instanceof HTMLTextAreaElement) element.textContent = own.value;
    if (own !== undefined) keepShown(own, element);
    if (own?.shadowRoot) element.prepend(treeOf(own.shadowRoot));
  }
  for (const one of copy.querySelectorAll('style, object[data="about:blank"]')) one.remove();
  const comments = document.createNodeIterator(copy, NodeFilter.SHOW_COMMENT);
  for (let one = comments.nextNode(); one !== null; one = comments.nextNode())
    (one as Comment).remove();
  return copy;
}

/**
 * What an element draws in its own tree, as the template a page's parser makes that tree of: its
 * sheets first (`originalIssue`), then its elements.
 */
function treeOf(tree: ShadowRoot): Element {
  const template = document.createElement('template');
  template.setAttribute('shadowrootmode', 'open');
  // A sheet the tree's own element holds always is one: the element stands in the page.
  const own = Array.from(tree.querySelectorAll('style'), ({ sheet }) => sheet as CSSStyleSheet);
  for (const sheet of [...own, ...tree.adoptedStyleSheets]) {
    const style = document.createElement('style');
    style.textContent = textOf(sheet);
    template.content.append(style);
  }
  for (const one of tree.childNodes) {
    if (one instanceof HTMLStyleElement) continue;
    if (one instanceof Element) template.content.append(copyOf(one));
    else if (!(one instanceof Comment)) template.content.append(one.cloneNode());
  }
  return template;
}

/** The markup of an example that stands in `host` and drew `parts` outside it. */
export const htmlOf = (host: Element, parts: Element[]): string =>
  [...movedIn(host, parts).map((one) => copyOf(one).outerHTML), copyOf(host).innerHTML].join('');
