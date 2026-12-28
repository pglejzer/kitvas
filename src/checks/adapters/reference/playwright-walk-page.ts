// How an example of a reference run stands in the page while it is walked (`playwright-walk.ts`):
// what opening drew out of the pane its code drew it in, a fixed root in the page's flow, focus
// nowhere in it, and the rules that hold only then. Each function runs in the page and uses nothing
// from this module: they share state through `window.__KITVAS_WALK__`.

import type { Heard, PageStarted, ScriptedState } from '../../ports/browser.ts';
import type { StatesWindow } from '../facts/playwright-states.ts';
import type { OutsideWindow } from './playwright-outside.ts';

type WalkStore = {
  run: PageStarted;
  /** The states kept, by example key; an example the walk did not finish has no entry. */
  states: Map<string, ScriptedState[]>;
  /** What each example is visited by besides its controls (`heardIn`), by its key. */
  heard: Map<string, Heard[]>;
  /** The markup of the example being walked, as it stood before its walk. */
  rest: string;
  /** What stands under the pointer before a press. */
  pressed: Element | null;
  /** What `standOut` moved, with where it stood. */
  moved: { node: Element; parent: ParentNode; next: ChildNode | null }[];
};

export type WalkWindow = StatesWindow &
  OutsideWindow & {
    __KITVAS_WALK__?: WalkStore | undefined;
    /** What was given a listener of a press or of the pointer (`noteHeard`). */
    __KITVAS_HEARD__?: WeakSet<EventTarget>;
  };

/**
 * Runs in the page: the elements `opened` names stand at the start of the page, in its flow, as the
 * judge's page holds them alone: above the example that opened them, and out of what their code drew
 * them in (a pane, or a layer above the page that no style takes them out of). With null, what was
 * moved stands back where it stood. The browser shuts a layer above the page that leaves its place:
 * each one that moved is opened again, as the judge's page opens it.
 */
export function standOut(opened: string | null): void {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk === undefined) return;
  const { body } = document;
  const first = body.firstChild;
  const moves =
    opened === null
      ? walk.moved.splice(0)
      : [...document.querySelectorAll(opened)].map((node) => ({ node, parent: body, next: first }));
  for (const { node, parent, next } of moves) {
    const { parentNode, nextSibling } = node;
    if (opened !== null && parentNode !== null)
      walk.moved.push({ node, parent: parentNode, next: nextSibling });
    const layers = [node, ...node.querySelectorAll('*')].filter((one) =>
      one.matches(':popover-open, :modal'),
    );
    parent.insertBefore(node, next?.parentNode === parent ? next : null);
    for (const one of layers) {
      if (!one.isConnected) continue;
      if (one instanceof HTMLDialogElement && one.open) {
        one.open = false;
        one.showModal();
      } else (one as HTMLElement).showPopover();
    }
  }
}

/**
 * Runs in the page: where the one root of the example (`standRoots` of the judge's page) is fixed to
 * the window, it stands in the page's flow, as the judge's page stands it, by a rule under `id`: its
 * markup says nothing of it. One the flow gives no area keeps its fixed place.
 */
export function standFixed({ within, id }: { within: string; id: string }): void {
  const sized = (one: Element): boolean => {
    const box = one.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  // Never `children`: on a form, a field named `children` answers in its place.
  const rootsIn = (some: Element[]): Element[] =>
    some.flatMap((one) =>
      getComputedStyle(one).display === 'contents' || !sized(one)
        ? rootsIn([...one.querySelectorAll(':scope > *')])
        : [one],
    );
  const [own, ...others] = rootsIn([...document.querySelectorAll(within)]);
  if (own === undefined || others.length > 0) return;
  if (getComputedStyle(own).position !== 'fixed') return;
  let path = '';
  for (let at = own; at.parentElement !== null && !at.matches(within); at = at.parentElement)
    path = ` > :nth-child(${[...at.parentElement.querySelectorAll(':scope > *')].indexOf(at) + 1})${path}`;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = `:is(${within})${path} { position: relative !important; inset: auto !important; }`;
  document.head.append(style);
  if (!sized(own)) style.remove();
}

/**
 * Runs in the page: the example `within` names is or holds an element with an inline `top`,
 * `right`, `bottom`, `left` or `inset`, as a script writes it to place something by the room there.
 */
export function placedIn(within: string): boolean {
  const styled = `:is(${within})[style], :is(${within}) [style]`;
  return [...document.querySelectorAll<HTMLElement>(styled)].some(({ style }) =>
    [...style].some((name) => /^(?:top|right|bottom|left|inset.*)$/.test(name)),
  );
}

/** Runs in the page: no element of the example `within` names has focus. */
export function blurWithin(within: string): void {
  const active = document.activeElement;
  if (
    (active instanceof HTMLElement || active instanceof SVGElement) &&
    active.closest(within) !== null
  )
    active.blur();
}

/** Runs in the page: the rule `rule` holds in the page under `id`, or none when it is null. */
export function ruled({ id, rule }: { id: string; rule: string | null }): void {
  document.getElementById(id)?.remove();
  if (rule === null) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = rule;
  document.head.append(style);
}
