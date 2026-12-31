// The start page, or the list of sketches (which has no filters), after a change (a delete, a restore, a purge, an ended job, the flows): the
// server's page is fetched and its filters and its body take the place of the old ones, so the
// counts, the groups and the empty state are the server's own words, and the search field, the
// scroll and an open "New draft" stay.

import { ownPage } from '../own-page.ts';
import { localizeTimes } from './time.ts';

const NAV = '[data-library-nav]';
const BODY = '[data-library-body]';
/** The folded rests the person opened; one the search opened is opened by the search again. */
const OPENED = 'details.lib-more[open]:not([data-search-opened])';

/**
 * Takes the server's filters and body. When the page cannot be fetched, or either page is no
 * list (the first run, a deleted draft's page), the page loads itself again instead: the person
 * never keeps a stale list.
 */
export async function swapGallery(): Promise<void> {
  const page = await ownPage(location.pathname + location.search).catch(() => undefined);
  const nav = document.querySelector(NAV);
  const body = document.querySelector(BODY);
  const nextNav = page?.querySelector(NAV);
  const nextBody = page?.querySelector(BODY);
  if (!body || !nextBody) {
    location.reload();
    return;
  }
  for (const more of body.querySelectorAll(OPENED)) {
    nextBody.querySelector(`[id="${more.id}"]`)?.setAttribute('open', '');
  }
  if (nav && nextNav) nav.replaceWith(document.importNode(nextNav, true));
  body.replaceWith(document.importNode(nextBody, true));
  // The Deleted view is gone with the last deleted draft: the address says all the drafts again.
  if (location.search.includes('show=deleted') && !document.querySelector('[data-trash-list]')) {
    history.replaceState(null, '', location.pathname);
  }
  localizeTimes(document);
}
