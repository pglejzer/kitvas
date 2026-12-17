// Pages kept between uses of one session: opening a context and a page costs more than the work
// on a small page, and `kit verify` opens one for each example. A kept page is cleaned in place;
// leaving for a blank page instead made the next example of a kit up to twice as slow.

import { PAGE_ORIGIN } from '../../../shared/index.ts';

type Page = import('playwright-core').Page;

export type KeptPages = {
  /**
   * `work` on a page as new: one kept from the last use with this key, else the one `open` gives.
   * It is kept again when `work` ended and `keep` says so of its result; otherwise its context is closed.
   */
  use<T>(
    key: string,
    open: () => Promise<Page>,
    work: (page: Page) => Promise<T>,
    keep: (result: T) => boolean,
  ): Promise<T>;
};

/** What the last use left is taken away; false when any of it failed, and the page is not kept. */
async function clean(page: Page): Promise<boolean> {
  try {
    page.removeAllListeners();
    await page.evaluate(() => {
      window.stop();
      sessionStorage.clear();
    });
    await page.mouse.move(-10, -10);
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Storage.clearDataForOrigin', { origin: PAGE_ORIGIN, storageTypes: 'all' });
    } finally {
      await cdp.detach();
    }
    await page.context().clearCookies();
    return true;
  } catch {
    return false;
  }
}

export function keepPages(): KeptPages {
  const idle = new Map<string, Page[]>();
  return {
    async use<T>(
      key: string,
      open: () => Promise<Page>,
      work: (page: Page) => Promise<T>,
      keep: (result: T) => boolean,
    ): Promise<T> {
      const page = idle.get(key)?.pop() ?? (await open());
      const close = (): Promise<void> =>
        page
          .context()
          .close()
          .catch(() => undefined);
      let result: T;
      try {
        result = await work(page);
      } catch (cause) {
        await close();
        throw cause;
      }
      if (keep(result) && (await clean(page))) idle.set(key, [...(idle.get(key) ?? []), page]);
      else await close();
      return result;
    },
  };
}
