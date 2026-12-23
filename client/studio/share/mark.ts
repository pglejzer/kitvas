// The mark "Sharing" beside Claude's status in every bar: a link to the shared draft. Not on that
// draft's own page where its Share button already says so.

import type { SharingView } from '../../../src/shared/values/share.ts';
import { onSharing } from './state.ts';
import { text } from './texts.ts';

export function markOf(
  view: SharingView,
  here: { draft: string | undefined; button: boolean },
): { href: string; title: string; ready: boolean } | null {
  if (!view.on || (here.button && here.draft === view.slug)) return null;
  const { slug, title, ready } = view;
  return { href: `/drafts/${encodeURIComponent(slug)}`, title, ready };
}

export function mountShareMark(slot: HTMLElement): void {
  const link = document.createElement('a');
  link.className = 'k-btn k-btn-sm share-mark';
  link.hidden = true;
  const dot = document.createElement('span');
  dot.className = 'k-dot';
  dot.setAttribute('aria-hidden', 'true');
  const word = document.createElement('span');
  link.append(dot, word);
  slot.after(link);
  onSharing((view) => {
    const main = document.querySelector<HTMLElement>('main.draft-page');
    const mark = markOf(view, {
      draft: main?.dataset.draft,
      button: document.querySelector('[data-share-open]') !== null,
    });
    link.hidden = mark === null;
    if (!mark) return;
    const state = text(mark.ready ? 'on' : 'starting');
    const said = text('mark', { state, title: mark.title });
    link.href = mark.href;
    link.title = said;
    link.setAttribute('aria-label', said);
    dot.dataset.state = mark.ready ? 'good' : 'working';
    word.textContent = state;
  });
}
