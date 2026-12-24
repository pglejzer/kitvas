// A check's pages stand at their page address (`pageAddress`), answered from the disk: they read the
// rules of the sheets they link as they do in the studio. In a session kitvas launched, the page
// server answers them (`page-server.ts`); the studio's shared browser and the offline pages, which
// cannot reach it, are answered through the context's routing. Every other request goes as before.

import { dirname } from 'node:path';
import { PAGE_ORIGIN, pageFile } from '../../../shared/index.ts';
import { inside, type PageServer, ROOT_HEADER } from './page-server.ts';

type Browser = import('playwright-core').Browser;
type BrowserContext = import('playwright-core').BrowserContext;
type Page = import('playwright-core').Page;
type Request = import('playwright-core').Request;

/**
 * The build folder a built page stands in (`build/html/index.html`): where its `../css`, `../js`
 * and `../img` are, and all of the disk a page that can reach the network is answered from, so its
 * code cannot read the rest of the disk and send it out.
 */
export const buildOf = (page: string): string => dirname(dirname(page));

/** The page server of each browser kitvas launched, which resolves the page address to it. */
const servers = new WeakMap<Browser, PageServer>();

/** Pages of `browser`'s contexts are answered by `server` from now on. */
export function serveFrom(browser: Browser, server: PageServer): void {
  servers.set(browser, server);
}

/**
 * Each request of the context to a page address gets its file under `root`; a folder, a missing
 * file and any file outside `root` get 404. A context of a browser with a page server only carries
 * its root's token; any other is answered through its routing.
 */
export async function answerFromDisk(context: BrowserContext, root: string): Promise<void> {
  const browser = context.browser();
  const server = browser === null ? undefined : servers.get(browser);
  if (server === undefined) return routeFromDisk(context, root);
  await context.setExtraHTTPHeaders({ [ROOT_HEADER]: server.register(root) });
}

/**
 * As `answerFromDisk`, through the context's routing, typed by extension: for an offline context,
 * which blocks requests to the page server.
 */
export async function routeFromDisk(context: BrowserContext, root: string): Promise<void> {
  await context.route(
    (url) => url.origin === PAGE_ORIGIN,
    async (route) => {
      const file = pageFile(route.request().url());
      const answered =
        file !== undefined &&
        inside(root, file) &&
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

/**
 * Each request of the page that failed. One the page itself gave up (a picture whose source
 * changed, a page that closed) is none: it says nothing of the file.
 */
export function onFailed(page: Page, failed: (request: Request, reason: string) => void): void {
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText ?? '';
    if (reason !== 'net::ERR_ABORTED') failed(request, reason);
  });
}

/** Each file the page asked for that it did not get: a failed request, as at a file address. */
export function onMissing(page: Page, missed: (url: string, reason: string) => void): void {
  page.on('response', (response) => {
    if (response.status() === 404 && new URL(response.url()).origin === PAGE_ORIGIN) {
      missed(response.url(), response.statusText());
    }
  });
}
