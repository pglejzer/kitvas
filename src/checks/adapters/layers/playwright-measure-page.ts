// The code `measurePage` runs in the page (`playwright-measure.ts`): standing the roots, swapping
// the markup a run kept, focus, what is read by place and the box a shot is cut to. Each function
// runs in the browser: it uses nothing from its module.

import type { PlacedRead } from '../../domain/page/layers.ts';
import type { MeasuredFrame } from '../../ports/browser.ts';

/** Runs in the page: the fonts the page asked for, loaded, so lines break as they will. */
export function fontsReady(): Promise<null> {
  return document.fonts.ready.then(() => null);
}

/**
 * Runs in the page: an original carries no element ids, so a copy's come off as well and both are
 * walked alike (the layer walk keeps an element that has one).
 */
export function dropMarks(): void {
  for (const element of document.querySelectorAll('[data-ks]')) element.removeAttribute('data-ks');
}

/**
 * Runs in the page: when nothing under the root has a box, what the example's code moved out of it
 * to the end of the page (every element of the body outside the root that is no script or sheet)
 * stands first in it, as the reference run reads an original whose element draws nothing. The
 * element left behind holds no layer. The root takes the pointer and focus again: a dialog's code
 * makes the page behind it inert.
 */
export function standMoved(): void {
  const root = document.getElementById('root');
  if (root === null) return;
  const sized = (one: Element): boolean => {
    const box = one.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  if ([...root.querySelectorAll('*')].some(sized)) return;
  const kept = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);
  root.prepend(
    ...[...document.body.children].filter((one) => !one.contains(root) && !kept.has(one.tagName)),
  );
  root.inert = false;
  // The code that drew such an element there looks for it there to take it away.
  const { body } = document;
  body.removeChild = (one) =>
    Node.prototype.removeChild.call(one.parentNode ?? body, one) as typeof one;
}

/**
 * Runs in the page: the one root of the example (the first elements with a box under the root,
 * through elements of `display: contents` and elements with no size), fixed to the window, stands in
 * the page instead, as its copy does. A fixed part deeper in a component is fixed on both pages and
 * stays so, and so does a root beside others: a script may have put them around it.
 */
export function standRoots(): void {
  const sized = (one: Element): boolean => {
    const box = one.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  // Here and in the paths below never `children`: on a form, a field named `children` answers.
  const rootsIn = (parent: Element): Element[] =>
    [...parent.querySelectorAll(':scope > *')].flatMap((element) =>
      getComputedStyle(element).display === 'contents' || !sized(element)
        ? rootsIn(element)
        : [element],
    );
  // What an action opened outside the example is no root of it.
  const outside = (one: Element): boolean => one.closest('[data-kv-outside]') !== null;
  const root = document.getElementById('root');
  const [own, ...others] = root === null ? [] : rootsIn(root).filter((one) => !outside(one));
  if (!(own instanceof HTMLElement) || others.length > 0) return;
  if (getComputedStyle(own).position !== 'fixed') return;
  own.style.setProperty('position', 'relative', 'important');
  own.style.setProperty('inset', 'auto', 'important');
  // Nothing in flow gives it an area in the page: it keeps its fixed place.
  if (!sized(own)) {
    own.style.removeProperty('position');
    own.style.removeProperty('inset');
  }
}

/**
 * Runs in the page: the markup under the root, held against the markup at rest. An empty `style` is
 * what a style put on for a read leaves behind, a line's end what a kept file ends with, and what a
 * run marked (a scroll, a control's point) is no markup of the page.
 */
export function rootMarkup(): string {
  const markup = document.getElementById('root')?.innerHTML ?? '';
  return markup.replace(/ data-kv-[\w-]+="[^"]*"| style=""/g, '').trim();
}

/** An element and how far it is scrolled. */
type Scrolled = { one: Element; top: number; left: number };
/**
 * The page's own nodes a swap took out, and how far each of their elements was scrolled, with its
 * path of child indices from the root.
 */
type SwapWindow = {
  __KITVAS_REST__?: { nodes: Node[]; scrolled: (Scrolled & { path: number[] })[] } | undefined;
};

/**
 * Runs in the page: `html` stands under the root in place of the page's own nodes, which are kept
 * as they are (the controls among them too), with how far each element is scrolled, for
 * `scrollSwapped` and `swapOut`.
 * What a `<template data-kv-in-place>` holds is put before it, and each canvas is drawn with the
 * picture it held, as the original's page does on load.
 */
export async function swapIn(html: string): Promise<void> {
  const root = document.getElementById('root');
  if (root === null) return;
  const pathOf = (one: Element): number[] => {
    const path: number[] = [];
    for (let at = one; at !== root && at.parentElement !== null; at = at.parentElement)
      path.unshift([...at.parentElement.querySelectorAll(':scope > *')].indexOf(at));
    return path;
  };
  const scrolled = [...root.querySelectorAll('*')]
    .filter((one) => one.scrollTop !== 0 || one.scrollLeft !== 0)
    .map((one) => ({ one, path: pathOf(one), top: one.scrollTop, left: one.scrollLeft }));
  (window as unknown as SwapWindow).__KITVAS_REST__ = {
    nodes: Array.from(root.childNodes),
    scrolled,
  };
  const holder = document.createElement('template');
  // Also makes the trees of the elements that draw in their own.
  holder.setHTMLUnsafe(html);
  for (const place of holder.content.querySelectorAll('template'))
    if (place.hasAttribute('data-kv-in-place')) place.before(place.content.cloneNode(true));
  root.replaceChildren(holder.content);
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-kv-canvas]')) {
    const image = new Image();
    image.src = canvas.getAttribute('data-kv-canvas') ?? '';
    canvas.removeAttribute('data-kv-canvas');
    // A canvas with no size held no picture.
    if (canvas.width === 0 || canvas.height === 0) continue;
    await image.decode();
    canvas.getContext('2d')?.drawImage(image, 0, 0);
  }
}

/**
 * Runs in the page once what `swapIn` put in it stands where it is read. Markup may hold no list
 * with nothing chosen, which `data-kv-prop-selected-index` tells, and no scroll: an element at the place of one scrolled before stands scrolled as far, as the page's own would.
 */
export function scrollSwapped(): void {
  const root = document.getElementById('root');
  const rest = (window as unknown as SwapWindow).__KITVAS_REST__;
  if (root === null || rest === undefined) return;
  for (const { path, top, left } of rest.scrolled) {
    const one = path.reduce<Element | undefined>(
      (at, index) => at?.querySelectorAll(':scope > *')[index],
      root,
    );
    one?.scrollTo(left, top);
  }
  for (const list of root.querySelectorAll<HTMLSelectElement>('[data-kv-prop-selected-index]'))
    list.selectedIndex = -1;
  // Where the run kept how far the package had scrolled it, it stands there.
  for (const side of ['top', 'left'] as const) {
    const mark = `data-kv-prop-scroll-${side}`;
    for (const one of root.querySelectorAll(`[${mark}]`))
      one.scrollTo({ [side]: Number(one.getAttribute(mark)) });
  }
}

/**
 * Runs in the page: the page's own nodes stand under the root again, each element scrolled as far
 * as it was: a node put back stands at its top.
 */
export function swapOut(): void {
  const scope = window as unknown as SwapWindow;
  const rest = scope.__KITVAS_REST__;
  document.getElementById('root')?.replaceChildren(...(rest?.nodes ?? []));
  for (const { one, top, left } of rest?.scrolled ?? []) one.scrollTo(left, top);
  scope.__KITVAS_REST__ = undefined;
}

/** Runs in the page: where the pointer was on the element that carries `mark`, in the window; null when none does. */
export function markedPoint(mark: string): [number, number] | null {
  const marked = document.querySelector(`#root [${mark}]`);
  if (marked === null) return null;
  const { left, top } = marked.getBoundingClientRect();
  const [x = 0, y = 0] = (marked.getAttribute(mark) ?? '').split(' ').map(Number);
  return [left + x, top + y];
}

/**
 * Runs in the page: focus is on the element under the root that carries `mark`, with a ring where
 * the mark says so, or nowhere. With `press` it is put there as the pointer goes down next, by the
 * press itself where that gives it: focus moved once the pointer is down ends the press for the
 * browser (`:active`).
 */
export function focusMarked({ mark, press }: { mark: string; press: boolean }): void {
  const marked = document.querySelector(`#root [${mark}]`);
  const ring = marked?.getAttribute(mark) === 'ring';
  // After a press only a field a person types in shows one of itself, whatever had focus before.
  const typed = 'input:not([type="radio"], [type="checkbox"]), textarea, [contenteditable="true"]';
  const quiet = press && !ring && !marked?.matches(typed);
  const give = (): void => {
    const active = document.activeElement;
    if (marked instanceof HTMLElement || marked instanceof SVGElement)
      marked.focus({ preventScroll: true, ...((ring || quiet) && { focusVisible: ring }) });
    else if (active instanceof HTMLElement || active instanceof SVGElement) active.blur();
  };
  if (!press) {
    give();
    return;
  }
  const down = (event: MouseEvent): void => {
    const taking = (one: EventTarget): boolean =>
      one instanceof HTMLElement && (one.tabIndex >= 0 || one.hasAttribute('tabindex'));
    if (!ring && event.composedPath().find(taking) === marked) return;
    event.preventDefault();
    give();
  };
  document.addEventListener('mousedown', down, { capture: true, once: true });
}

/** Runs in the page: how far each element under the root is scrolled, for `unscroll`. */
export function scrolls(): Scrolled[] {
  return [...document.querySelectorAll('#root *')].map((one) => ({
    one,
    top: one.scrollTop,
    left: one.scrollLeft,
  }));
}

/**
 * Runs in the page: a box that hides its overflow is scrolled as it was `before` focus. No person
 * scrolls it, only the page's code does, and an original has none of its code here.
 */
export function unscroll(before: Scrolled[]): void {
  for (const { one, top, left } of before) {
    if (one.scrollTop === top && one.scrollLeft === left) continue;
    const { overflowX, overflowY } = getComputedStyle(one);
    if (overflowX === 'hidden') one.scrollLeft = left;
    if (overflowY === 'hidden') one.scrollTop = top;
  }
}

/** Runs in the page: the browser shows the element that has focus as `:focus-visible`. */
export function focusShown(): boolean {
  return document.activeElement?.matches(':focus-visible') === true;
}

/** Runs in the page: what stands in the root, and the mark a catalog example leaves. */
export function rendered(): { count: number; mark: string | null } {
  return {
    count: document.getElementById('root')?.childElementCount ?? 0,
    mark: document.documentElement.dataset.example ?? null,
  };
}

/**
 * Runs in the page: by place (the child numbers from the root) and tags, every element under the
 * root that paints an outline, and a display: in an original that of each component's root (its
 * `data-kv-scope`, SCOPE_MARK, on the tag a component stands for, and not on a layer its code opened
 * above the page, LAYER_MARK, which is none of its own), in a copy that of every element,
 * so the compare reads the copy at the original's places (W37). The layer walk reads neither: a focus
 * ring is an outline, and a tag that is a block where the app leaves it in line can draw the same
 * boxes. With them, the element that has focus.
 */
export function readPlaced(original: boolean): Pick<MeasuredFrame, 'outlines' | 'hosts' | 'focus'> {
  const root = document.getElementById('root');
  const outlines: PlacedRead[] = [];
  const hosts: PlacedRead[] = [];
  let focus: MeasuredFrame['focus'] = null;
  const visit = (element: Element, place: string, path: string): void => {
    if (place !== '' && element === document.activeElement) focus = { place, element: path };
    const style = getComputedStyle(element);
    if (
      place !== '' &&
      style.outlineStyle !== 'none' &&
      Number.parseFloat(style.outlineWidth) > 0
    ) {
      outlines.push({
        place,
        element: path,
        value: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}, offset ${style.outlineOffset}`,
      });
    }
    const own = element.matches('[data-kv-scope]:not([data-kv-layer])');
    if (place !== '' && (!original || own)) {
      hosts.push({ place, element: path, value: style.display });
    }
    // The browser's own answer, as `readLayers` asks for it.
    const children = Array.from(
      Reflect.get(Element.prototype, 'children', element) as Element['children'],
    );
    children.forEach((child, index) => {
      const tag = child.tagName.toLowerCase();
      const twins = children.filter((other) => other.tagName === child.tagName);
      const name = twins.length > 1 ? `${tag}[${twins.indexOf(child) + 1}]` : tag;
      visit(child, `${place}/${index}`, path === '' ? name : `${path} > ${name}`);
    });
  };
  if (root !== null) visit(root, '', '');
  return { outlines, hosts, focus };
}

/** Runs in the page: the selectors and declarations of the probe this browser does not read. */
export function unreadOf(probe: {
  selectors: string[];
  declarations: [string, string][];
}): string[] {
  const unread: string[] = [];
  for (const selector of probe.selectors) {
    let reads = false;
    try {
      reads = CSS.supports(`selector(${selector})`);
    } catch {
      reads = false;
    }
    if (!reads) unread.push(selector);
  }
  for (const [property, value] of probe.declarations) {
    if (!CSS.supports(property, value)) unread.push(`${property}: ${value}`);
  }
  return unread;
}

/**
 * Runs in the page: the boxes of the root and of every element inside it that has a size, joined,
 * as `boundingBox` gives them, so content that floats out of its root (a floated button in a root
 * of no size) is the shot, wherever the empty root stands. The root's own box when none has one.
 * An element clipped to nothing (text for screen readers, a focus trap's anchor) paints nothing,
 * so its box, which may stand outside its parent, is no part of the shot.
 */
export function drawnBox(root: Element): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const own = root.getBoundingClientRect();
  let drawn: [number, number, number, number] | undefined;
  for (const element of [root, ...root.querySelectorAll('*')]) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const { clip, clipPath } = getComputedStyle(element);
    if (clip === 'rect(0px, 0px, 0px, 0px)' || clipPath === 'inset(50%)') continue;
    drawn = drawn
      ? [
          Math.min(drawn[0], box.left),
          Math.min(drawn[1], box.top),
          Math.max(drawn[2], box.right),
          Math.max(drawn[3], box.bottom),
        ]
      : [box.left, box.top, box.right, box.bottom];
  }
  const [left, top, right, bottom] = drawn ?? [own.left, own.top, own.right, own.bottom];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Runs in the page: some element under the root has a width or a height. */
export function hasExtent(): boolean {
  return [...document.querySelectorAll('#root *')].some((element) => {
    const box = element.getBoundingClientRect();
    return box.width > 0 || box.height > 0;
  });
}

/**
 * Runs in the page: the root's first element past those that paint nothing, clipped to nothing (a
 * focus trap's anchor its code puts beside the example) or with no box (the mark an overlay is
 * placed by), or null.
 */
export function firstPainting(): Element | null {
  for (const element of document.querySelectorAll('#root > *')) {
    const { clip, clipPath, display } = getComputedStyle(element);
    if (display === 'none') continue;
    if (clip !== 'rect(0px, 0px, 0px, 0px)' && clipPath !== 'inset(50%)') return element;
  }
  return null;
}
