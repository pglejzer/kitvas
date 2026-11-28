// What the canvas tells a prototype frame (plan 15, task B; plan 31), and where a frame's own
// viewport is on the page. A sandboxed frame has an opaque origin, so the target is `*`; nothing
// secret is ever sent.

import type { CanvasStudioMessage, SectionAnchor } from '../../channel/canvas-protocol.ts';
import type { Frame } from '../frames.ts';

function post(frame: Frame, message: CanvasStudioMessage): void {
  frame.element.contentWindow?.postMessage(message, '*');
}

/** Where an element is (`located` answers): for "zoom to selection" and "Every width". */
export function sendLocate(frame: Frame, request: number, id: string): void {
  post(frame, { kitvas: 1, channel: frame.channel, type: 'locate', request, id });
}

/** Tells a frame the zoom, so its element labels keep one size on the screen. */
export function sendZoom(frame: Frame, value: number): void {
  post(frame, { kitvas: 1, channel: frame.channel, type: 'zoom', value });
}

/** Scrolls the page in a frame to `anchor`'s section where it has it, else to `ratio` of it. */
export function sendScrollTo(frame: Frame, ratio: number, anchor?: SectionAnchor): void {
  const to = anchor === undefined ? {} : { anchor };
  post(frame, { kitvas: 1, channel: frame.channel, type: 'scroll-to', ratio, ...to });
}

/** Where the section roots of the page are now (`section-boxes` answers). */
export function sendSections(frame: Frame, request: number): void {
  post(frame, { kitvas: 1, channel: frame.channel, type: 'sections', request });
}

/** The corner of a frame's own viewport on the page: inside its border. */
export function contentCorner(frame: Frame, zoom: number): { left: number; top: number } {
  const rect = frame.element.getBoundingClientRect();
  return {
    left: rect.left + frame.element.clientLeft * zoom,
    top: rect.top + frame.element.clientTop * zoom,
  };
}
