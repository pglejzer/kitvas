// The comments on a guest's page: the list as the room tells it, handed to the panel, the count on
// the button that opens and closes it, and the marks on the canvas while it is open.

import type { CommentView, GuestMessage, RoomMessage } from '../../../src/shared/values/share.ts';
import type { CommentsIo, CommentsPanel } from '../comments/comments.ts';
import type { createMarks } from '../comments/marks.ts';
import { openCount, withComment } from '../comments/model.ts';
import { words } from './words.ts';

export function mountGuestComments(io: {
  /** The panel's column, and the button that opens and closes it. */
  slot: HTMLElement;
  button: HTMLButtonElement;
  /** Whether the panel is open at first. */
  wide: boolean;
  panel(io: CommentsIo): CommentsPanel;
  marks: ReturnType<typeof createMarks>;
  /** `false`: the message did not leave this page. */
  say(message: Extract<GuestMessage, { type: 'comment' }>): boolean;
  /** Selects the element and brings it into view. */
  go(element: string): void;
}) {
  const { slot, button, marks } = io;
  const count = button.querySelector<HTMLElement>('.k-count');
  let comments: readonly CommentView[] = [];
  let open = io.wide;
  let ended = false;

  const panel = io.panel({
    host: false,
    act: async (act) => io.say({ type: 'comment', act }),
    go: io.go,
  });
  panel.may('write');

  function paintOpen(): void {
    slot.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    marks.show(open && !ended ? comments : null);
  }

  function take(list: readonly CommentView[]): void {
    comments = list;
    panel.show(list);
    const n = openCount(list);
    if (count) count.textContent = n === 0 ? '' : String(n);
    const name = `${words('comments.title')}, ${words('comments.count', { count: n })}`;
    button.setAttribute('aria-label', name);
    marks.show(open && !ended ? list : null);
  }

  button.addEventListener('click', () => {
    open = !open;
    paintOpen();
  });
  paintOpen();

  return {
    hear(message: RoomMessage): void {
      if (message.type === 'comments') take(message.comments);
      else if (message.type === 'comment') {
        take(withComment(comments, message.id, message.comment));
      }
    },
    /** What the guest selects. */
    on: (element: string | null): void => panel.on(element),
    /** The sharing or the access ended, or the guest left: what is there can still be read. */
    end(): void {
      ended = true;
      panel.may('read');
      marks.show(null);
    },
  };
}
