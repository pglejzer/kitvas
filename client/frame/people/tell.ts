// What a frame tells of the person in front of it (plan 69): where their pointer is, what a click
// picked and what a right click asked about. Nothing listens until a `watch` asks for it. The
// listeners sit on the window in the capture phase, before the page's handlers, but the right
// click's: it comes last, so a menu of the editor or of the draft takes it first. No timer: the
// browser gives one move a frame, and the page holds the rate.

import type { ElementRef, ElementSpot } from '../../../src/shared/values/share.ts';
import type { PeopleFrameBody } from '../../channel/people-protocol.ts';
import { copyOfPick } from '../edit/items.ts';
import { idOf, MARKED, POINTER_EVENTS } from '../edit/pick.ts';

export type Telling = {
  /** `pointer`: tell where the pointer and a right click are. `pick`: a click selects, and the page's own do not act. */
  watch(pointer: boolean, pick: boolean): void;
};

/** The marked element around `target` and its name for the others; `null` outside every one. */
function elementAt(target: EventTarget | null): { node: Element; ref: ElementRef } | null {
  const node = target instanceof Element ? target.closest(MARKED) : null;
  const id = idOf(node);
  if (node === null || id === null) return null;
  return { node, ref: { id, ...copyOfPick(node, id, null) } };
}

const share = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;

/** Where in an element the pointer is; `null` outside every one, and in one without a size. */
function spotAt(event: MouseEvent): ElementSpot | null {
  const found = elementAt(event.target);
  if (!found) return null;
  const { left, top, width, height } = found.node.getBoundingClientRect();
  if (width <= 0 || height <= 0) return null;
  const x = share((event.clientX - left) / width);
  return { ...found.ref, x, y: share((event.clientY - top) / height) };
}

export function createTelling(post: (body: PeopleFrameBody) => void): Telling {
  let unlisten: (() => void)[] = [];
  /** The kind of the last press: a `click` does not say it everywhere. */
  let pressedBy = '';

  function listen<K extends keyof WindowEventMap>(
    type: K,
    handler: (event: WindowEventMap[K]) => void,
    passive = true,
  ): void {
    const options = { capture: true, passive };
    window.addEventListener(type, handler, options);
    unlisten.push(() => window.removeEventListener(type, handler, options));
  }

  const point = (event: MouseEvent, tap: boolean): void => {
    const at = {
      x: Math.round(event.clientX + scrollX),
      y: Math.round(event.clientY + scrollY),
    };
    post({ type: 'point', at, over: spotAt(event), tap });
  };

  function ask(event: MouseEvent): void {
    if (event.defaultPrevented) return;
    const element = elementAt(event.target)?.ref ?? null;
    // Outside every element the browser's own menu comes.
    if (element === null) return;
    event.preventDefault();
    const at = { x: Math.round(event.clientX), y: Math.round(event.clientY) };
    post({ type: 'asked', element, at });
  }

  function tellPointer(): void {
    window.addEventListener('contextmenu', ask);
    unlisten.push(() => window.removeEventListener('contextmenu', ask));
    listen('pointerdown', (event) => {
      pressedBy = event.pointerType;
    });
    // A finger is told by its tap alone: its moves scroll the page.
    listen('pointermove', (event) => {
      if (event.pointerType !== 'touch') point(event, false);
    });
    listen('pointerout', (event) => {
      // No related target: the pointer left the frame.
      if (event.pointerType !== 'touch' && event.relatedTarget === null) {
        post({ type: 'point', at: null, over: null, tap: false });
      }
    });
    listen('click', (event) => {
      // `detail` is 0 for a click by a key, which has no place, also after a touch.
      if (pressedBy === 'touch' && event.detail > 0) point(event, true);
    });
  }

  function take(event: Event): void {
    event.stopPropagation();
    // `pointerdown` is left alone: preventing it would keep `mousedown` from coming at all.
    if (event.type === 'pointerdown' || event.type === 'pointerup') return;
    event.preventDefault();
    if (event.type !== 'click') return;
    post({ type: 'taken', element: elementAt(event.target)?.ref ?? null });
  }

  return {
    watch(pointer, pick) {
      for (const stop of unlisten) stop();
      unlisten = [];
      if (pointer) tellPointer();
      if (pick) for (const type of POINTER_EVENTS) listen(type, take, false);
    },
  };
}
