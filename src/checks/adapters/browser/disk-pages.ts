// A check's pages stand at their page address (`pageAddress`), which the browser answers from the
// disk through the context's routing: nothing of it goes over the network, and the page reads the
// rules of the sheets it links as it does in the studio. Every other request goes as before.

import { dirname, isAbsolute, relative } from 'node:path';
import { PAGE_ORIGIN, pageFile } from '../../../shared/index.ts';

type BrowserContext = import('playwright-core').BrowserContext;
type Page = import('playwright-core').Page;

/**
 * The build folder a built page stands in (`build/html/index.html`): where its `../css`, `../js`
 * and `../img` are, and all of the disk a page that can reach the network is answered from, so its
 * code cannot read the rest of the disk and send it out.
 */
export const buildOf = (page: string): string => dirname(dirname(page));

/**
 * Each request of the context to a page address gets its file under `root`, typed by its
 * extension; a folder, a missing file and any file outside `root` get 404.
 */
export async function answerFromDisk(context: BrowserContext, root: string): Promise<void> {
  const inside = (file: string): boolean => {
    const from = relative(root, file);
    return !from.startsWith('..') && !isAbsolute(from);
  };
  await context.route(
    (url) => url.origin === PAGE_ORIGIN,
    async (route) => {
      const file = pageFile(route.request().url());
      const answered =
        file !== undefined &&
        inside(file) &&
        (await route.fulfill({ path: file }).then(
          () => true,
          () => false,
        ));
      // A body, or the browser turns the empty 404 into an error and `goto` throws.
      if (!answered) await route.fulfill({ status: 404, body: 'Not found' }).catch(() => undefined);
    },
  );
}

/** Opens a page address and throws when its document is not answered OK, as a missing file did. */
export async function openPage(page: Page, url: string): Promise<void> {
  const response = await page.goto(url, { waitUntil: 'load' });
  if (response !== null && !response.ok()) {
    throw new Error(`${response.status()} ${response.statusText()}: ${url}`);
  }
}

/** Each file the page asked for that it did not get: a failed request, as at a file address. */
export function onMissing(page: Page, missed: (url: string, reason: string) => void): void {
  page.on('response', (response) => {
    if (response.status() === 404 && new URL(response.url()).origin === PAGE_ORIGIN) {
      missed(response.url(), response.statusText());
    }
  });
}
