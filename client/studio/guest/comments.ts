// The comments on a guest's page: the list as the room tells it, handed to the panel and to the
// numbers on the canvas, and the count on the button that opens and closes the panel.

import type {
  CommentAct,
  CommentView,
  ElementRef,
  GuestMessage,
  RoomMessage,
} from '../../../src/shared/values/share.ts';
import type { CommentsIo, CommentsPanel } from '../comments/comments.ts';
import { openCount, withComment } from '../comments/model.ts';
import type { CommentsOnPage, mountCommentsOnPage } from '../comments/on-page.ts';
import { words } from './words.ts';

export function mountGuestComments(io: {
  /** The panel's column, and the button that opens and closes it. */
  slot: HTMLElement;
  button: HTMLButtonElement;
  /** Whether the panel is open at first. */
  wide: boolean;
  panel(io: CommentsIo): CommentsPanel;
  page(io: Omit<Parameters<typeof mountCommentsOnPage>[0], 'list' | 'canvas'>): CommentsOnPage;
  /** `false`: the message did not leave this page. */
  say(message: Extract<GuestMessage, { type: 'comment' }>): boolean;
  /** Selects the element and brings it into view. */
  go(element: ElementRef): void;
}) {
  const { slot, button } = io;
  const count = button.querySelector<HTMLElement>('.k-count');
  let comments: readonly CommentView[] = [];
  let open = io.wide;

  const act = async (act: CommentAct): Promise<boolean> => io.say({ type: 'comment', act });
  const panel = io.panel({ host: false, act, go: io.go });
  const page = io.page({
    host: false,
    act,
    open(element) {
      open = true;
      paintOpen();
      panel.reveal(element);
    },
  });
  panel.may('write');
  page.may('write');

  function paintOpen(): void {
    slot.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }

  function take(list: readonly CommentView[]): void {
    comments = list;
    panel.show(list);
    const n = openCount(list);
    if (count) count.textContent = n === 0 ? '' : String(n);
    const name = `${words('comments.title')}, ${words('comments.count', { count: n })}`;
    button.setAttribute('aria-label', name);
    page.show(list);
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
    on: (element: ElementRef | null): void => panel.on(element),
    /**
     * The sharing or the access ended, or the guest left: the cloud and the menu stand outside the
     * page's `<main>`, so they close here.
     */
    end: (): void => page.may('read'),
  };
}
