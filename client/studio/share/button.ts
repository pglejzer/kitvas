// The editor bar's Share button. At rest it opens the notice; while this draft is shared it reads
// "Sharing" with the guests' discs and opens the panel. Below 768 px the skin draws it only while
// shared: the host sees who is in and can stop. A panel that is open when the page goes, as at its
// reload after a build, is open again on the next one.

import type { GuestView, Show } from '../../../src/shared/values/share.ts';
import { toast } from '../edit/toast.ts';
import { moreCount, paintDiscs } from './discs.ts';
import { openNotice } from './notice.ts';
import { createPanel, type Panel } from './panel.ts';
import { barDiscs, isIn } from './panel-model.ts';
import { onSharing, setSharing } from './state.ts';
import { text } from './texts.ts';

/** Set when the page goes with the panel open; the panel made next reads and removes it. */
const OPEN_MARK = 'kitvas.share.open';

/** Whether the panel of `slug` was open when the page went. Storage may be refused: then not. */
function takeOpenMark(slug: string): boolean {
  try {
    const mark = sessionStorage.getItem(OPEN_MARK);
    sessionStorage.removeItem(OPEN_MARK);
    return mark === slug;
  } catch {
    return false;
  }
}

function setOpenMark(slug: string): void {
  try {
    sessionStorage.setItem(OPEN_MARK, slug);
  } catch {
    // Without storage the next page opens no panel; nothing else changes.
  }
}

/** The panel's right edge under the button's. */
function place(button: HTMLElement, panel: HTMLElement): void {
  const right = window.innerWidth - button.getBoundingClientRect().right;
  panel.style.setProperty('--share-right', `${Math.max(0, right)}px`);
}

function on(button: HTMLButtonElement, guests: readonly GuestView[], works: boolean): void {
  const dot = document.createElement('span');
  dot.className = 'k-dot';
  dot.dataset.state = works ? 'good' : 'working';
  dot.setAttribute('aria-hidden', 'true');
  const word = document.createElement('span');
  word.className = 'share-word';
  word.textContent = text(works ? 'on' : 'starting');
  const { shown, more } = barDiscs(guests.filter(isIn));
  const discs = document.createElement('span');
  discs.className = 'share-bar-discs';
  paintDiscs(discs, shown);
  button.replaceChildren(dot, word, discs);
  if (more > 0) button.append(moreCount(more));
}

/** `ready` is called once, when the button shows what the studio knows. */
export function mountShareButton(
  main: HTMLElement,
  show: () => Show | null,
  ready: () => void,
  where?: (who: string) => Promise<boolean>,
): void {
  const button = main.querySelector<HTMLButtonElement>('[data-share-open]');
  const slug = main.dataset.draft;
  if (!button || slug === undefined) {
    ready();
    return;
  }
  let panel: Panel | undefined;
  let shared = false;
  /** This draft is shared and its address does not work yet. */
  let waiting = false;

  onSharing((view) => {
    // By this page's Stop, another tab's, or the tunnel closing: the person is told.
    if (shared && !view.on) toast(main, text('ended'));
    shared = view.on && view.slug === slug;
    if (waiting && view.on && shared && view.ready) toast(main, text('ready'));
    waiting = view.on && shared && !view.ready;
    ready();
    if (view.on && view.slug === slug) {
      // The button is painted first: a panel opened here is placed under it.
      button.classList.remove('k-btn-line');
      on(button, view.guests, view.ready);
      if (!panel) {
        panel = createPanel(where);
        const { element } = panel;
        document.body.append(element);
        element.addEventListener('toggle', () => {
          button.setAttribute('aria-expanded', String(element.matches(':popover-open')));
        });
        button.popoverTargetElement = element;
        // Not `toggle`: a press on a link closes the panel before the page goes. A panel taken
        // out of the document is not open, so one of a stopped sharing marks nothing.
        window.addEventListener('pagehide', () => {
          if (element.matches(':popover-open')) setOpenMark(slug);
        });
        if (takeOpenMark(slug)) {
          place(button, element);
          element.showPopover();
        }
      }
      panel.show(view);
      return;
    }
    button.classList.add('k-btn-line');
    button.textContent = text('open');
    button.removeAttribute('aria-expanded');
    button.popoverTargetElement = null;
    panel?.show(view);
    panel?.element.remove();
    panel = undefined;
  });

  button.addEventListener('click', () => {
    if (shared) {
      if (panel) place(button, panel.element);
      return;
    }
    openNotice({
      slug,
      show,
      started(view) {
        // The start's events can come before this answer, the one that says `ready` too: the
        // older answer must not undo them.
        if (!shared) setSharing(view);
        if (!panel) return;
        place(button, panel.element);
        panel.element.showPopover();
      },
    });
  });
}
