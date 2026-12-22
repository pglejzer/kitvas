// Puts a list that floats in the body at the control that opened it: under it, or above when there
// is no room (`place.ts`). The select and the talk's model picker both use it.

import { placeList } from './place.ts';

export function floatAt(trigger: HTMLElement, list: HTMLElement): void {
  const rect = trigger.getBoundingClientRect();
  const box = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
  const placed = placeList(box, view, list.scrollHeight);
  list.style.left = `${placed.left}px`;
  list.style.top = `${placed.top}px`;
  list.style.width = `${placed.width}px`;
  list.style.maxHeight = `${placed.maxHeight}px`;
}
