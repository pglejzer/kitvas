// What an action opens outside the example (a pane at the end of the body), found by one rule on the
// page a package runs in and on its copy's page: what the body draws now and did not draw when the
// action began. The run reads it after the example's own markup; on the copy's page it stands under
// the root, last, while a state is read, and goes back after, so its code can still close it.
//
// The functions run in the page and use nothing from this module: they share state through
// `window.__KITVAS_OUTSIDE__`.

import { APART_MARK, OUTSIDE_MARK } from '../../domain/kit/original-page.ts';

type Outside = {
  /**
   * The elements of the body that hold what was opened since, each marked, and in each the parts
   * that were not opened then marked apart.
   */
  opened(): Element[];
  /** Takes the marks off. */
  unmark(): void;
  /** What `standOutside` moved, each with the comment that keeps its place. */
  places: { one: Element; place: Comment }[];
};
export type OutsideWindow = { __KITVAS_OUTSIDE__?: Outside | undefined };

export const OUTSIDE_MARKS = { mark: OUTSIDE_MARK, apart: APART_MARK };

/**
 * Runs in the page right before an action: what the body draws from now on is what the action
 * opened. `own` matches the elements of the body that hold the examples themselves. A box of 1 px (a
 * text for screen readers, a focus trap's anchor) is nothing drawn.
 */
export function noteOutside({
  own,
  mark,
  apart,
}: {
  own: string;
  mark: string;
  apart: string;
}): void {
  const drawn = (one: Element): boolean => {
    const { width, height } = one.getBoundingClientRect();
    return width > 1 && height > 1 && getComputedStyle(one).visibility === 'visible';
  };
  const before = new Set([...document.body.querySelectorAll('*')].filter(drawn));
  const part = (holder: Element, fresh: Set<Element>): void => {
    if (fresh.has(holder)) return;
    // Never `holder.children`: on a form, a field named `children` answers in its place.
    for (const child of holder.querySelectorAll(':scope > *')) {
      if ([...fresh].some((one) => child.contains(one))) part(child, fresh);
      else child.setAttribute(apart, '');
    }
  };
  (window as unknown as OutsideWindow).__KITVAS_OUTSIDE__ = {
    opened: () =>
      [...document.body.children].filter((holder) => {
        if (holder.matches(own)) return false;
        const all = [holder, ...holder.querySelectorAll('*')];
        const fresh = new Set(all.filter((one) => drawn(one) && !before.has(one)));
        if (fresh.size === 0) return false;
        holder.setAttribute(mark, '');
        part(holder, fresh);
        return true;
      }),
    unmark: () => {
      for (const name of [mark, apart])
        for (const one of document.querySelectorAll(`[${name}]`)) one.removeAttribute(name);
    },
    places: [],
  };
}

/** Runs in the page: the action opened something outside the example. */
export function opensOutside(): boolean {
  const outside = (window as unknown as OutsideWindow).__KITVAS_OUTSIDE__;
  const opens = outside !== undefined && outside.opened().length > 0;
  outside?.unmark();
  return opens;
}

/**
 * Runs in the copy's page: what the action opened outside the root stands last under it, as in a
 * state a run kept, and the parts it did not open stand out of it, at the end of the body. Moved, an
 * element keeps its focus and its place above the page. The root takes focus again: a dialog's code
 * makes the page behind it inert. True when something stands there.
 */
export function standOutside(): boolean {
  const outside = (window as unknown as OutsideWindow).__KITVAS_OUTSIDE__;
  const root = document.getElementById('root');
  const opened = outside?.opened() ?? [];
  if (outside === undefined || root === null || opened.length === 0) return false;
  root.inert = false;
  const move = (one: Element, to: Element): void => {
    const place = document.createComment('');
    one.before(place);
    to.moveBefore(one, null);
    outside.places.push({ one, place });
  };
  for (const one of document.querySelectorAll('[data-kv-apart]')) move(one, document.body);
  for (const one of opened) move(one, root);
  return true;
}

/** Runs in the copy's page: what `standOutside` moved stands where its code put it again. */
export function outsideBack(): void {
  const outside = (window as unknown as OutsideWindow).__KITVAS_OUTSIDE__;
  for (const { one, place } of outside?.places.splice(0) ?? []) {
    // Its code may have taken it off the page meanwhile.
    if (one.isConnected) place.parentNode?.moveBefore(one, place);
    place.remove();
  }
  outside?.unmark();
}
