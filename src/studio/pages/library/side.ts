// The left side of a library page (`/` and `/kit`): the search field and the filters, each a link
// with its count, so they work without a script. `client/studio/start/search.ts` works the field
// (`data-library-search`) and the Drafts page swaps the links in place (`data-library-nav`):
// change them together. A kit's page writes its parts with the same groups.

import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';

export type SideLink = {
  href: string;
  label: string;
  count: number;
  current: boolean;
  note?: string | undefined;
  /** The part of a kit's page the link shows in place (`data-view-link`). */
  view?: string | undefined;
};

/** `title` is `null` for the first group, the views. A group without links is left out. */
export type SideGroup = { title: string | null; links: readonly SideLink[] };

function item(link: SideLink): Html {
  const current = link.current ? html` aria-current="true"` : '';
  const note = link.note === undefined ? '' : html` title="${link.note}"`;
  const view = link.view === undefined ? '' : html` data-view-link="${link.view}"`;
  return html`<li><a class="lib-link" href="${link.href}"${view}${current}${note}><span class="k-clip">${link.label}</span><span class="k-meta">${link.count}</span></a></li>`;
}

/** A group of links under its title; nothing without links. */
export function sideGroup({ title, links }: SideGroup): Html | '' {
  if (links.length === 0) return '';
  const head = title === null ? '' : html`<h2 class="lib-nav-title">${title}</h2>`;
  return html`<div class="lib-nav-group">${head}<ul role="list">${links.map(item)}</ul></div>`;
}

export function librarySide(input: {
  search: string;
  label: string;
  groups: readonly SideGroup[];
}): Html {
  const groups = input.groups.map(sideGroup);
  return html`<aside class="lib-side"><label class="k-search lib-search">${icon('search')}<input class="k-field" type="search" data-library-search placeholder="${input.search}" aria-label="${input.search}" autocomplete="off" spellcheck="false"></label><nav class="lib-nav" data-library-nav aria-label="${input.label}">${groups}</nav></aside>`;
}
