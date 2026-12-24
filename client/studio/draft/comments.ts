// The draft page's comments, the host's side: the panel in the left rail's pane, fed with the
// draft's list, the counts on the rail and the bar, and the numbers on the elements. Nothing of a
// comment reaches the editor's history, a save or Claude.

import type { CommentAct, CommentView } from '../../../src/shared/values/share.ts';
import { call, draftPath } from '../api/request.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { mountComments } from '../comments/comments.ts';
import { openCount } from '../comments/model.ts';
import { mountCommentsOnPage } from '../comments/on-page.ts';
import { revealMessage } from '../edit/bridge.ts';
import type { Editor } from '../edit/start.ts';
import { COMMENT_EVENT, type CommentAsked } from '../edit/store.ts';
import { text } from '../edit/texts.ts';
import { sendFlash } from '../frames.ts';
import { buildOf, dataOf } from '../live/job-events.ts';
import { onStudioEvent, onStudioHealth } from '../live/live.ts';
import type { StreamEvent } from '../live/sse.ts';
import { onSharing } from '../share/state.ts';
import { selectionOf } from './share.ts';

/** The panel, the numbers on the page and what the studio tells; a test gives its own. */
export type CommentParts = {
  mount: typeof mountComments;
  page: typeof mountCommentsOnPage;
  /** It opens the page's events stream too. */
  sharing: typeof onSharing;
  events: typeof onStudioEvent;
  health: typeof onStudioHealth;
};

const PAGE: CommentParts = {
  mount: mountComments,
  page: mountCommentsOnPage,
  sharing: onSharing,
  events: onStudioEvent,
  health: onStudioHealth,
};

/** Whether the event says the list of `slug` may have changed. */
const changes = (event: StreamEvent, slug: string): boolean =>
  event.event === 'reset' ||
  buildOf(event)?.slug === slug ||
  dataOf(event, 'comments')?.slug === slug;

export function mountDraftComments(
  main: HTMLElement,
  {
    list,
    canvas,
    editor,
  }: { list: CardList; canvas: Pick<Canvas, 'zoom' | 'onZoom'>; editor: Editor | undefined },
  parts: CommentParts = PAGE,
): void {
  const slug = main.dataset.draft;
  const slot = main.querySelector<HTMLElement>('[data-comments]');
  const rail = main.querySelector<HTMLElement>('[data-rail-tab="comments"]');
  const bar = main.querySelector<HTMLElement>('[data-bar-comments]');
  const fold = main.querySelector<HTMLElement>('[data-fold="left"]');
  if (slug === undefined || !slot || !rail || !bar || !fold) return;

  let comments: readonly CommentView[] = [];
  let shared = false;
  const path = (): string => `${draftPath(slug)}/versions/${main.dataset.version}/comments`;

  async function act(change: CommentAct): Promise<boolean> {
    const answer = await call<{ comments: CommentView[] }>('POST', path(), change);
    if (answer.ok) take(answer.body.comments);
    return answer.ok;
  }

  const panel = parts.mount(slot, {
    host: true,
    act,
    go({ id, item }) {
      if (editor) {
        const { store, bridge } = editor.ctx;
        store.set({ selection: [id], copies: item === undefined ? [] : [{ id, item }] });
        // The frame handles messages in order: it scrolls, then the ring flashes where it now is.
        bridge.reveal?.(id, item);
        bridge.flash?.([id]);
        return;
      }
      for (const frame of list.frames()) {
        frame.element.contentWindow?.postMessage(revealMessage(frame, id, item), '*');
        sendFlash(frame, [id]);
      }
    },
  });
  const numbers = parts.page({
    host: true,
    act,
    list,
    canvas,
    open(element) {
      // As the bar's Comments button, which a narrow window has; an open pane stays as it is.
      if (rail.getAttribute('aria-pressed') !== 'true') bar.click();
      panel.reveal(element);
    },
  });

  /** The pane and its buttons are there while the draft is shared or has comments. */
  function offer(): void {
    const there = shared || comments.length > 0;
    for (const button of [rail, bar]) if (button) button.hidden = !there;
    // The panel's script moves to another pane as it folds.
    if (!there && rail?.getAttribute('aria-pressed') === 'true') fold?.click();
    const may = shared ? 'write' : 'answer';
    panel.may(may);
    numbers.may(may);
    editor?.store.set({ commenting: shared });
  }

  function count(): void {
    const open = openCount(comments);
    const title = text('comments.title');
    const name = open === 0 ? title : `${title}, ${text('comments.count', { count: open })}`;
    for (const button of [rail, bar]) {
      const badge = button?.querySelector('[data-count]');
      if (badge) badge.textContent = open === 0 ? '' : String(open);
      button?.setAttribute('aria-label', name);
    }
    if (rail) rail.title = name;
  }

  function take(next: readonly CommentView[]): void {
    comments = next;
    panel.show(comments);
    count();
    offer();
    numbers.show(comments);
  }

  let reading = false;
  let again = false;
  /** One read at a time: what comes while one runs asks for one more after it. */
  async function read(): Promise<void> {
    if (reading) {
      again = true;
      return;
    }
    reading = true;
    do {
      again = false;
      const answer = await call<{ comments: CommentView[] }>('GET', path());
      if (answer.ok) take(answer.body.comments);
    } while (again);
    reading = false;
  }

  if (editor) {
    let selected = JSON.stringify(null);
    const follow = (): void => {
      const next = selectionOf(editor.store.get());
      const sign = JSON.stringify(next);
      if (sign === selected) return;
      selected = sign;
      panel.on(next);
    };
    follow();
    editor.store.subscribe(follow);
    document.addEventListener(COMMENT_EVENT, (event) => {
      const { element, at } = (event as CustomEvent<CommentAsked>).detail;
      numbers.add(element, at);
    });
  }

  parts.sharing((view) => {
    shared = view.on && view.slug === slug;
    offer();
  });
  parts.events((event) => {
    if (changes(event, slug)) void read();
  });
  // What changed while no stream was open is told by no event: read it.
  parts.health({ opened: () => void read(), lost: () => {} });
  void read();
}
