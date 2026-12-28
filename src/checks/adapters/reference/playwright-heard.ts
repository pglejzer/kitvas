// What of an example hears a press or the pointer and is no control by its markup (a day of a
// calendar, a title that opens a menu, the arrow of a branch): the walk of a reference run visits it
// as a control, and the judge finds the same element of the copy by its place (`Heard`). Each
// function runs in the page and uses nothing from this module.

import type { Heard } from '../../ports/browser.ts';
import type { WalkWindow } from './playwright-walk-page.ts';

/** Runs in the page before a package's code: each element given such a listener is known from then on. */
export function noteHeard(): void {
  const heard = new WeakSet<EventTarget>();
  const { addEventListener } = EventTarget.prototype;
  EventTarget.prototype.addEventListener = function (type, ...given) {
    const target = this ?? window;
    if (/^(?:click|(?:mouse|pointer)(?:down|enter|over))$/.test(type)) heard.add(target);
    addEventListener.call(target, type, ...given);
  };
  (window as unknown as WalkWindow).__KITVAS_HEARD__ = heard;
}

/**
 * Runs in the page: the elements of the example that hear such an event, hold none that does, and
 * are no control, nor in one, nor around one (`selector`: the controls); the first of each tag with
 * its classes, at most three. They are numbered from `from` on, after every control, and are the
 * same ones in each window the example is walked in.
 */
export function heardIn({
  key,
  within,
  selector,
  from,
}: {
  key: string;
  within: string;
  selector: string;
  from: number;
}): Heard[] {
  const { __KITVAS_WALK__: walk, __KITVAS_HEARD__: heard } = window as unknown as WalkWindow;
  const before = walk?.heard.get(key);
  if (walk === undefined || heard === undefined || before !== undefined) return before ?? [];
  const all = [...document.querySelectorAll(`:is(${within}), :is(${within}) *`)];
  const kinds = new Map<string, Element>();
  for (const one of all) {
    const kind = `${one.localName} ${one.getAttribute('class')}`;
    const { width, height } = one.getBoundingClientRect();
    if (!heard.has(one) || kinds.has(kind) || width === 0 || height === 0) continue;
    if (one.closest(selector) !== null || one.querySelector(selector) !== null) continue;
    if (![...one.querySelectorAll('*')].some((inner) => heard.has(inner))) kinds.set(kind, one);
  }
  const found = [...kinds.values()].slice(0, 3).map((one, at): Heard => {
    const alike = all.filter((other) => other.localName === one.localName);
    return { control: from + at, on: `${one.localName} ${alike.indexOf(one)}` };
  });
  walk.heard.set(key, found);
  return found;
}
