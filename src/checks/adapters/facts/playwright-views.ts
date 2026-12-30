// The `views` pass of a visit, with `--deep` only and last of all: each link whose click the page
// handles itself (its handler prevents the browser's navigation, as a router or a list of articles
// shown in place does) is clicked, and the facts are read again on the view it opened. A click the
// page leaves to the browser is stopped, so the page is never left and no tab opens. The views open
// one after another, each from the last: the visit owns the page's state. At most VIEW_CAP views;
// the links not tried once the cap is reached are counted.
//
// The functions passed to `page.evaluate` use nothing from this module: they share the links
// through `window.__KITVAS_VIEWS__`.

import { type PageFacts, VIEW_CAP } from '../../domain/page/facts.ts';
import type { PageReport } from '../../domain/page/page.ts';
import { settle } from '../browser/settle.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';
import { describeControl } from './playwright-states.ts';

type Page = import('playwright-core').Page;

type ViewsWindow = FactsWindow & { __KITVAS_VIEWS__?: Element[] | undefined };

/** The views opened, and how many links were not tried once the cap was reached. */
export type ViewsRead = { views: PageReport['views']; left: number };

/** Runs in the page: the visible links of the walk in document order, kept for the next calls. */
function listLinks(): number {
  const scope = window as unknown as ViewsWindow;
  const tools = scope.__KITVAS_TOOLS__;
  if (tools === undefined) throw new Error('the views pass needs the facts walk');
  const links = Array.from(document.querySelectorAll('a[href]')).filter(
    (link) => tools.index(link) !== -1 && !tools.hidden(link),
  );
  scope.__KITVAS_VIEWS__ = links;
  return links.length;
}

/**
 * Runs in the page: clicks the link at this place; true when the page handled the click itself. The
 * dispatch says whether the click was prevented, also one a handler kept from the window. A
 * listener last in line there prevents what the page left to the browser, which is no view.
 */
function clickLink(at: number): boolean {
  const link = (window as unknown as ViewsWindow).__KITVAS_VIEWS__?.[at];
  if (!link?.isConnected) return false;
  let left = false;
  const stop = (event: Event): void => {
    // Not `defaultPrevented`: the page may hide it from the handlers that come after its own.
    left = event.returnValue;
    event.preventDefault();
  };
  window.addEventListener('click', stop);
  const goesOn = link.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window }),
  );
  window.removeEventListener('click', stop);
  return !goesOn && !left;
}

/** Runs in the page: the link at this place. */
function linkAt(at: number): Element | undefined {
  return (window as unknown as ViewsWindow).__KITVAS_VIEWS__?.[at];
}

/** Runs in the page: the links dropped. */
function endViews(): void {
  (window as unknown as ViewsWindow).__KITVAS_VIEWS__ = undefined;
}

/** The link's name as a person reads it; '' when it is gone. */
async function nameOf(page: Page, at: number): Promise<string> {
  const handle = await page.evaluateHandle(linkAt, at);
  try {
    const element = handle.asElement();
    return element === null ? '' : (await element.evaluate(describeControl)).name;
  } finally {
    await handle.dispose();
  }
}

/** The views the links the page handles open, each named by its link, with the facts `read` gives. */
export async function viewsPass(page: Page, read: () => Promise<PageFacts>): Promise<ViewsRead> {
  const views: ViewsRead['views'] = [];
  let left = 0;
  try {
    const count = await page.evaluate(listLinks);
    for (let at = 0; at < count; at += 1) {
      if (views.length === VIEW_CAP) {
        left = count - at;
        break;
      }
      if (!(await page.evaluate(clickLink, at))) continue;
      await page.evaluate(settle);
      views.push({ name: await nameOf(page, at), facts: await read() });
    }
  } finally {
    await page.evaluate(endViews).catch(() => undefined);
  }
  return { views, left };
}
