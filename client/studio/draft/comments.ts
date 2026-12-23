// The draft page's comments, the host's side: the panel in the left rail's pane, fed with the
// draft's list, the counts on the rail and the bar, and the counts on the elements while the pane is
// on screen. Nothing of a comment reaches the editor's history, a save or Claude.

import type { CommentAct, CommentView } from '../../../src/shared/values/share.ts';
import { call, draftPath } from '../api/request.ts';
import type { CardList } from '../canvas/card-list.ts';
import { mountComments } from '../comments/comments.ts';
import { createMarks } from '../comments/marks.ts';
import { openCount } from '../comments/model.ts';
import { revealMessage } from '../edit/bridge.ts';
import type { Editor } from '../edit/start.ts';
import { text } from '../edit/texts.ts';
import { sendFlash } from '../frames.ts';
import { buildOf, dataOf } from '../live/job-events.ts';
import { onStudioEvent, onStudioHealth } from '../live/live.ts';
import type { StreamEvent } from '../live/sse.ts';
import { onSharing } from '../share/state.ts';

/** The panel, the marks and what the studio tells; a test gives its own. */
export type CommentParts = {
  mount: typeof mountComments;
  marks: typeof createMarks;
  /** It opens the page's events stream too. */
  sharing: typeof onSharing;
  events: typeof onStudioEvent;
  health: typeof onStudioHealth;
};

const PAGE: CommentParts = {
  mount: mountComments,
  marks: createMarks,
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
  { list, editor }: { list: CardList; editor: Editor | undefined },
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
  /** The pane is on screen: what the rail's pressed button says, in a narrow window too. */
  let seen = false;
  const marks = parts.marks(list);
  const path = (): string => `${draftPath(slug)}/versions/${main.dataset.version}/comments`;

  const panel = parts.mount(slot, {
    host: true,
    async act(act: CommentAct) {
      const answer = await call<{ comments: CommentView[] }>('POST', path(), act);
      if (answer.ok) take(answer.body.comments);
      return answer.ok;
    },
    go(element) {
      if (editor) {
        const { store, bridge } = editor.ctx;
        store.set({ selection: [element] });
        // The frame handles messages in order: it scrolls, then the ring flashes where it now is.
        bridge.reveal?.(element);
        bridge.flash?.([element]);
        return;
      }
      for (const frame of list.frames()) {
        frame.element.contentWindow?.postMessage(revealMessage(frame, element), '*');
        sendFlash(frame, [element]);
      }
    },
  });

  /** The pane and its buttons are there while the draft is shared or has comments. */
  function offer(): void {
    const there = shared || comments.length > 0;
    for (const button of [rail, bar]) if (button) button.hidden = !there;
    // The panel's script moves to another pane as it folds.
    if (!there && rail?.getAttribute('aria-pressed') === 'true') fold?.click();
    panel.may(shared ? 'write' : 'answer');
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
    marks.show(seen ? comments : null);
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

  new MutationObserver(() => {
    const now = rail.getAttribute('aria-pressed') === 'true';
    if (now === seen) return;
    seen = now;
    marks.show(seen ? comments : null);
  }).observe(rail, { attributes: true, attributeFilter: ['aria-pressed'] });

  if (editor) {
    let selected: string | null = null;
    const follow = (): void => {
      const { on, selection } = editor.store.get();
      const next = on ? (selection[0] ?? null) : null;
      if (next === selected) return;
      selected = next;
      panel.on(next);
    };
    follow();
    editor.store.subscribe(follow);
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
