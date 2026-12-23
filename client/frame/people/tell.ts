// What a frame tells of the person in front of it (plan 69): where their pointer is, and what a
// click picked. Nothing listens until a `watch` asks for it. The listeners sit on the window in the
// capture phase, before the page's handlers. No timer: the browser gives one move a frame, and the
// page holds the rate.

import type { PeopleFrameBody } from '../../channel/people-protocol.ts';
import { copyOfPick } from '../edit/items.ts';
import { idOf, MARKED, POINTER_EVENTS } from '../edit/pick.ts';

export type Telling = {
  /** `pointer`: tell where the pointer is. `pick`: a click selects, and the page's own do not act. */
  watch(pointer: boolean, pick: boolean): void;
};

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
    post({ type: 'point', at, tap });
  };

  function tellPointer(): void {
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
        post({ type: 'point', at: null, tap: false });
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
    const target = event.target instanceof Element ? event.target : null;
    const element = target?.closest(MARKED) ?? null;
    const id = idOf(target);
    post({ type: 'taken', element: id === null ? null : { id, ...copyOfPick(element, id, null) } });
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
