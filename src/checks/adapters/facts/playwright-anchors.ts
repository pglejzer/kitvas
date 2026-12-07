// In-page links whose target the visit's page did not draw (`PageFacts.followed`), followed as a
// person's click follows them: the address's hash set to the link, the page settled, then the
// target looked for. A page may draw an entry only once its address names it (it listens to the
// hash). They are followed in a page of their own at the visit's address, so the visit's page is
// never changed. The functions passed to `page.evaluate` use nothing from this module.

import { anchorTarget, type PageFacts } from '../../domain/page/facts.ts';
import { openPage } from '../browser/disk-pages.ts';
import { finishEntrances, settle } from '../browser/settle.ts';

type BrowserContext = import('playwright-core').BrowserContext;

/** Runs in the page: sets the address's hash, as a click on a link to it does. */
function follow(target: string): void {
  location.hash = target;
}

/** Runs in the page: whether an element of one of these ids is drawn. */
function drawn(ids: string[]): boolean {
  return ids.some((id) => (document.getElementById(id)?.getClientRects().length ?? 0) > 0);
}

/** The targets, as the links write them, that the page at `url` draws once each link is followed. */
export async function followAnchors(
  context: BrowserContext,
  url: string,
  facts: PageFacts,
): Promise<string[]> {
  const ids = new Set(facts.nodes.map((node) => node.domId));
  const missing = new Map<string, string>();
  for (const node of facts.nodes) {
    const href = node.action?.kind === 'link' ? node.action.href : null;
    const link = href === null ? null : anchorTarget(href);
    if (link !== null && !ids.has(link.target) && !ids.has(link.decoded)) {
      missing.set(link.target, link.decoded);
    }
  }
  if (missing.size === 0) return [];
  const page = await context.newPage();
  try {
    await openPage(page, url);
    await page.evaluate(settle);
    await page.evaluate(finishEntrances);
    const found: string[] = [];
    for (const [target, decoded] of missing) {
      await page.evaluate(follow, target);
      await page.evaluate(settle);
      if (await page.evaluate(drawn, [target, decoded])) found.push(target);
    }
    return found;
  } finally {
    await page.close();
  }
}
