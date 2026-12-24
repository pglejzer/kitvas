// The live loop's ports as the draft page has them (`live-frame.ts`).

import { swapPorts } from '../../live/swap/page-ports.ts';
import { ownPage } from '../../own-page.ts';
import { getEditState } from '../api.ts';
import { boardView } from '../board/board-access.ts';
import { text } from '../texts.ts';
import type { LiveFrameIo } from './live-frame.ts';

/** The draft page's frame address as the studio serves it now, read from a fresh page. */
async function servedFrame(): Promise<string | undefined> {
  try {
    const page = await ownPage(location.href);
    const frame = page.querySelector('iframe[data-frame="current"]');
    return frame?.getAttribute('src') ?? undefined;
  } catch {
    return undefined;
  }
}

export const pageIo: LiveFrameIo = {
  getEditState,
  ...swapPorts,
  now: () => Date.now(),
  page: () => location.href,
  replacePage: (href) => history.replaceState(history.state, '', href),
  servedFrame,
  claudeLabel: () => text('live.changed'),
  // The board is mounted by the draft page; a page without one draws page cards only.
  thingOf: (frame) => boardView()?.byFrame(frame)?.thing.name ?? null,
  things: () =>
    boardView()
      ?.things()
      .map((view) => view.thing.name) ?? [],
};
