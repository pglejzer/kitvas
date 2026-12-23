// The number of open comments on each element, told to every card's frame, which draws it
// (`client/frame/people/bubbles.ts`). The same on the host's draft page and a guest's.

import type { CommentView } from '../../../src/shared/values/share.ts';
import type { CommentMark } from '../../channel/people-protocol.ts';
import type { CardList } from '../canvas/card-list.ts';
import { type Frame, frameMessage, sendPeople } from '../frames.ts';

/** One mark for each element with open comments, always in the same order. */
function marksOf(comments: readonly CommentView[]): CommentMark[] {
  const counts = new Map<string, number>();
  for (const { element, done, gone } of comments) {
    if (element === null || done || gone) continue;
    counts.set(element, (counts.get(element) ?? 0) + 1);
  }
  return Array.from(counts, ([id, count]) => ({ id, count })).sort((a, b) =>
    a.id.localeCompare(b.id),
  );
}

/**
 * The number of open comments on each element, drawn in every card; `null` takes them away. It
 * hears the frames that load by itself.
 */
export function createMarks(list: Pick<CardList, 'frames' | 'onChange'>): {
  show(comments: readonly CommentView[] | null): void;
} {
  let marks: CommentMark[] = [];
  /** What each frame was told last; a frame told nothing has no marks. */
  const sent = new WeakMap<Frame, string>();

  function tell(frame: Frame): void {
    const sign = JSON.stringify(marks);
    if ((sent.get(frame) ?? '[]') === sign) return;
    sent.set(frame, sign);
    sendPeople(frame, { type: 'comments', marks });
  }

  function tellReady(): void {
    for (const frame of list.frames()) if (frame.ready) tell(frame);
  }

  window.addEventListener('message', (event) => {
    const spoken = frameMessage(list.frames(), event);
    if (!spoken) return;
    const { frame, message } = spoken;
    // `elements` of a frame not yet ready: it loaded before this page's script ran.
    if (message.type === 'ready' || (message.type === 'elements' && !frame.ready)) {
      // A frame that loaded knows nothing.
      sent.delete(frame);
      tell(frame);
    }
  });
  list.onChange(tellReady);

  return {
    show(comments) {
      marks = comments === null ? [] : marksOf(comments);
      tellReady();
    },
  };
}
