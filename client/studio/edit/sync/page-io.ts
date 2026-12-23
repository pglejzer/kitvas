// The live loop's ports as the draft page has them (`live-frame.ts`).

import { sendLeave, sendSwap } from '../../frames.ts';
import { getEditState } from '../api.ts';
import { boardView } from '../board/board-access.ts';
import { text } from '../texts.ts';
import type { LiveFrameIo } from './live-frame.ts';

/** The draft page's frame address as the studio serves it now, read from a fresh page. */
async function servedFrame(): Promise<string | undefined> {
  try {
    const response = await fetch(location.href, {
      credentials: 'same-origin',
      headers: { accept: 'text/html' },
    });
    if (!response.ok) return undefined;
    // Inert markup: a template's content runs and applies nothing.
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    const frame = template.content.querySelector('iframe[data-frame="current"]');
    return frame?.getAttribute('src') ?? undefined;
  } catch {
    return undefined;
  }
}

export const pageIo: LiveFrameIo = {
  getEditState,
  after: (ms, fn) => {
    const timer = setTimeout(fn, ms);
    return () => clearTimeout(timer);
  },
  now: () => Date.now(),
  page: () => location.href,
  replacePage: (href) => history.replaceState(history.state, '', href),
  servedFrame,
  claudeLabel: () => text('live.changed'),
  swap: sendSwap,
  leave: sendLeave,
  visible: (frame) => {
    const canvas = document.querySelector('[data-canvas="scroll"]')?.getBoundingClientRect();
    if (!canvas) return 1;
    const box = frame.element.getBoundingClientRect();
    const width = Math.min(canvas.right, box.right) - Math.max(canvas.left, box.left);
    const height = Math.min(canvas.bottom, box.bottom) - Math.max(canvas.top, box.top);
    return width > 0 && height > 0 ? width * height : 0;
  },
  // The board is mounted by the draft page; a page without one draws page cards only.
  thingOf: (frame) => boardView()?.byFrame(frame)?.thing.name ?? null,
  things: () =>
    boardView()
      ?.things()
      .map((view) => view.thing.name) ?? [],
};
