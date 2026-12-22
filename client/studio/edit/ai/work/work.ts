// The view under a message that unfolds and shows how its agents work, or worked: one per message,
// the same element on every draw of the talk. While it is open it reads the studio's activity every
// second until the message has ended, then once more. It announces nothing: the tab already does.

import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';
import type { Activity } from '../../../../../src/studio/api/requests/team-schemas.ts';
import { icon } from '../../../ui/icon.ts';
import type { EditorContext } from '../../context.ts';
import { el } from '../../props/controls/controls.ts';
import { text } from '../../texts.ts';
import { getActivity } from '../api.ts';
import { createAgents } from './agents.ts';
import { setText } from './dom.ts';
import { clock, count, totalOf } from './facts.ts';

const EVERY_MS = 1000;

export type WorkView = { part(request: RequestView): HTMLElement };

/**
 * The talk stays at its end while it grows (`talk/stick.ts`), which would push what the person reads
 * out of view. Then the talk is told where it is now, so it stops following.
 */
function keepInView(read: HTMLElement): void {
  const scroll = read.closest('.k-scroll');
  if (scroll === null) return;
  const below = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight;
  if (read.getBoundingClientRect().top - below < scroll.getBoundingClientRect().top) {
    scroll.dispatchEvent(new Event('scroll'));
  }
}

function messageView(
  ctx: EditorContext,
  first: RequestView,
): (request: RequestView) => HTMLElement {
  const { id } = first;
  let request = first;
  let activity: Activity | null = null;
  let open = false;
  let openPart: number | null = null;
  let reading = false;
  /** Read after the message ended: nothing more will come. */
  let settled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const element = el('div', 'claude-work');
  const toggle = el('button', 'k-btn k-btn-sm claude-work-toggle');
  toggle.type = 'button';
  toggle.dataset.aiFocus = `work:${id}`;
  toggle.setAttribute('aria-controls', `work-${id}`);
  const words = el('span');
  toggle.append(icon('chevron-down'), words);
  const head = el('div', 'claude-work-head');
  const summary = el('span', 'claude-work-time');
  head.append(toggle, summary);
  const body = el('div', 'claude-work-body');
  body.id = `work-${id}`;
  const none = el('p', 'claude-quiet');
  const agents = createAgents(id, (part, elements) => {
    openPart = openPart === part ? null : part;
    draw(true);
    if (openPart !== null && elements.length > 0) ctx.bridge.flash?.(elements);
  });
  body.append(none, agents.element);
  element.append(head, body);

  /**
   * `whole`: the view draws on its own, on a list that is whole, so it may read the layout. While
   * the talk is redrawn the views before this one are out of the list on the page, and a read would
   * pull the scroll up to that shorter list.
   */
  function draw(whole: boolean): void {
    setText(words, text(request.status === 'taken' ? 'ai.work.watch' : 'ai.work.look'));
    toggle.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    const empty = activity?.agents.length === 0;
    summary.hidden = !open || activity === null || empty;
    if (!open) return;
    none.hidden = !empty;
    setText(none, text(request.status === 'taken' ? 'ai.work.starts' : 'ai.work.gone'));
    agents.element.hidden = activity === null || empty;
    if (activity !== null && !empty) {
      const total = totalOf(request, activity);
      const time = clock(total.time);
      // 0 tokens: not counted yet.
      setText(
        summary,
        total.tokens === 0 ? time : text('ai.work.total', { time, n: count(total.tokens) }),
      );
      agents.write(request, activity, openPart);
    }
    if (!whole) return;
    keepInView(
      element.querySelector<HTMLElement>('.claude-work-row[aria-expanded="true"]') ?? toggle,
    );
  }

  /** One read at a time; the next one a second after its answer. */
  function follow(): void {
    if (!open || settled || reading || timer !== null) return;
    reading = true;
    const ended = request.status !== 'taken';
    void getActivity(id).then((answer) => {
      reading = false;
      if (answer !== null) {
        activity = answer;
        settled = ended;
        draw(true);
      }
      if (!open || settled) return;
      timer = setTimeout(() => {
        timer = null;
        // A message stopped or cleared leaves the talk without this view hearing how it ended.
        if (element.isConnected) follow();
      }, EVERY_MS);
    });
  }

  toggle.addEventListener('click', () => {
    open = !open;
    if (!open && timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    draw(true);
    follow();
  });

  return (next) => {
    request = next;
    draw(false);
    follow();
    return element;
  };
}

export function createWorkView(ctx: EditorContext): WorkView {
  const views = new Map<string, (request: RequestView) => HTMLElement>();
  return {
    part(request) {
      const view = views.get(request.id) ?? messageView(ctx, request);
      views.set(request.id, view);
      return view(request);
    },
  };
}
