// `rework images`: one live page opened as the survey opens it (a fresh context whose every request
// and redirect passes the policy, the page scrolled through once), keeping the bytes of the image
// answers whose address is asked for. Nothing is fetched outside the page: a picture is what the
// page itself was answered with.

import type { PictureFetch, PictureFetchReport } from '../../ports/browser.ts';
import { openGuarded, withViewContext } from './playwright-scan-view.ts';

type PlaywrightBrowser = import('playwright-core').Browser;
type BrowserContext = import('playwright-core').BrowserContext;
type Request = import('playwright-core').Request;
type Response = import('playwright-core').Response;

const withoutHash = (url: string): string => url.split('#')[0] ?? url;

/** The address the page first asked for: an answer that came after redirects is followed back. */
function askedOf(request: Request): string {
  let first = request;
  for (let from = first.redirectedFrom(); from; from = first.redirectedFrom()) first = from;
  return withoutHash(first.url());
}

async function fetchIn(context: BrowserContext, input: PictureFetch): Promise<PictureFetchReport> {
  // Before the page opens, so no answer is missed.
  const answers: Response[] = [];
  context.on('response', (answer) => {
    if (answer.request().resourceType() === 'image') answers.push(answer);
  });
  const visit = await openGuarded(context, input);
  if ('state' in visit) return visit;

  const wanted = new Set(input.wanted.map(withoutHash));
  const kept = new Map<string, Uint8Array>();
  for (const answer of answers) {
    const asked = askedOf(answer.request());
    // A redirect answer has no body: the answer that followed it has.
    if (!wanted.has(asked) || kept.has(asked) || answer.status() >= 300) continue;
    try {
      kept.set(asked, new Uint8Array(await answer.body()));
    } catch {
      // The browser let the body go: the picture is left as missing.
    }
  }
  if (visit.guard.refused !== undefined) return { state: 'blocked', url: visit.guard.refused };
  return {
    state: 'fetched',
    pictures: input.wanted.flatMap((src) => {
      const bytes = kept.get(withoutHash(src));
      return bytes === undefined ? [] : [{ src, bytes }];
    }),
  };
}

/** One page at `input.width`; whatever happens, the context is closed before the answer. */
export const fetchPictures = (
  browser: PlaywrightBrowser,
  input: PictureFetch,
): Promise<PictureFetchReport> =>
  withViewContext(browser, input, (context) => fetchIn(context, input));
