// The start page after a change (a delete, a restore, a purge, an ended job, the flows): the
// server's page is fetched and its filters and its body take the place of the old ones, so the
// counts, the groups and the empty state are the server's own words, and the search field, the
// scroll and an open "New draft" stay.

import { localizeTimes } from './time.ts';

const NAV = '[data-library-nav]';
const BODY = '[data-library-body]';
/** The folded rests the person opened; one the search opened is opened by the search again. */
const OPENED = 'details.lib-more[open]:not([data-search-opened])';

/** Fetches this page again; `undefined` when the studio does not answer with a page. */
async function fresh(): Promise<Document | undefined> {
  try {
    const response = await fetch(location.pathname + location.search, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'text/html' },
    });
    if (!response.ok) return undefined;
    return new DOMParser().parseFromString(await response.text(), 'text/html');
  } catch {
    return undefined;
  }
}

/**
 * Takes the server's filters and body. When the page cannot be fetched, or either page is no
 * library (the first run, a deleted draft's page), the page loads itself again instead: the person
 * never keeps a stale list.
 */
export async function swapGallery(): Promise<void> {
  const doc = await fresh();
  const nav = document.querySelector(NAV);
  const body = document.querySelector(BODY);
  const nextNav = doc?.querySelector(NAV);
  const nextBody = doc?.querySelector(BODY);
  if (!nav || !body || !nextNav || !nextBody) {
    location.reload();
    return;
  }
  for (const more of body.querySelectorAll(OPENED)) {
    nextBody.querySelector(`[id="${more.id}"]`)?.setAttribute('open', '');
  }
  nav.replaceWith(document.importNode(nextNav, true));
  body.replaceWith(document.importNode(nextBody, true));
  // The Deleted view is gone with the last deleted draft: the address says all the drafts again.
  if (location.search.includes('show=deleted') && !document.querySelector('[data-trash-list]')) {
    history.replaceState(null, '', location.pathname);
  }
  localizeTimes(document);
}
