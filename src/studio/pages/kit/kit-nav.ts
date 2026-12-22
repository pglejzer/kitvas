// The left side of a kit's page, in the library's look: the menu of kits, the search and the parts
// of the kit. One part shows at a time. A part's link is a real address (`?view=<id>`), so the page
// works without the script; `client/studio/kit/views.ts` switches the part in place and works the
// search. The markup (`data-kit-search`, `data-view-link`) is the contract with it: change both
// together.

import type { Translate } from '../../../shared/index.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { type SideLink, sideGroup } from '../library/side.ts';
import { type Entry, kitSwitch } from './kit-list.ts';
import type { Anchor } from './kit-token-view.ts';

export type SideParts = {
  /** The problems card, which shows above every part; `undefined` for a kit without problems. */
  problems: Anchor | undefined;
  tokens: Anchor[];
  components: Anchor[];
  icons: Anchor[];
  /** The id of the part that shows. */
  shown: string | undefined;
};

export function kitSide(
  t: Translate,
  rows: Entry[],
  current: { id: string; name: string },
  parts: SideParts,
): Html {
  const { problems, shown } = parts;
  const link = ({ label, count }: Anchor, href: string): SideLink => ({
    href,
    label,
    count,
    current: false,
  });
  const views = (anchors: Anchor[]): SideLink[] =>
    anchors.map((part) => ({
      ...link(part, `?view=${part.id}`),
      view: part.id,
      current: part.id === shown,
    }));
  // The problems show above every part, and the icons are one part: a group of their own each.
  const groups = [
    { title: null, links: problems === undefined ? [] : [link(problems, `#${problems.id}`)] },
    { title: t('studio.kit.tokens'), links: views(parts.tokens) },
    { title: t('studio.kit.components'), links: views(parts.components) },
    { title: null, links: views(parts.icons) },
  ];
  const label = t('studio.kit.search');
  return html`<aside class="lib-side kit-side">${kitSwitch(t, rows, current)}<label class="k-search lib-search">${icon('search')}<input class="k-field" type="search" data-kit-search placeholder="${label}" aria-label="${label}" autocomplete="off" spellcheck="false"></label><nav class="lib-nav kit-parts" aria-label="${t('studio.kit.parts')}">${groups.map(sideGroup)}</nav></aside>`;
}
