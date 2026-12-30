// `rework new --url` and `craft new --url`: one live page at one width in a fresh context whose
// every request and redirect passes the policy, then the page's facts, its inventory and, last, a
// screenshot of the whole page and, when asked, of each module. Nothing is clicked; the page is scrolled once to the bottom and
// back before reading.

import { join } from 'node:path';
import { ownPath } from '../../../shared/index.ts';
import { MODULES_MAX, PARTS_MAX } from '../../domain/rework/modules.ts';
import type { Survey, SurveyReport } from '../../ports/browser.ts';
import { STILL } from '../browser/still.ts';
import { takeShot } from '../browser/tall-shot.ts';
import { measureFacts } from '../facts/playwright-facts.ts';
import { readInventory } from '../facts/playwright-inventory.ts';
import { type FoundModule, readModules } from '../facts/playwright-modules.ts';
import { readPictures } from '../facts/playwright-pictures.ts';
import { readCounts } from './playwright-counts.ts';
import { readLook } from './playwright-scan.ts';
import { openGuarded, withViewContext } from './playwright-scan-view.ts';

type PlaywrightBrowser = import('playwright-core').Browser;
type BrowserContext = import('playwright-core').BrowserContext;

const blocked = (url: string): SurveyReport => ({ state: 'blocked', url });

/** Runs in the page: whether a viewport meta with a `width=` is there. */
export function hasViewportMeta(): boolean {
  const meta = document.querySelector('meta[name="viewport"]');
  return (meta?.getAttribute('content') ?? '').includes('width=');
}

async function surveyIn(context: BrowserContext, input: Survey): Promise<SurveyReport> {
  const visit = await openGuarded(context, input);
  if ('state' in visit) return visit;
  const { page, guard } = visit;

  const facts = await measureFacts(page, { root: 'page' });
  const inventory = await page.evaluate(readInventory, { width: input.width });
  const pictures = await page.evaluate(readPictures, { width: input.width });
  const counts = await readCounts(page, 'body');
  const look = await readLook(page);
  const found: FoundModule[] =
    input.modules === undefined
      ? []
      : await page.evaluate(readModules, { max: MODULES_MAX, parts: PARTS_MAX });
  const viewportMeta = await page.evaluate(hasViewportMeta);
  if (guard.refused !== undefined) return blocked(guard.refused);

  await takeShot(page, input.shot, { animations: 'disabled' });
  for (const { module, box } of found) {
    const [x, y, width, height] = box;
    await page.screenshot({
      path: ownPath(join(input.modules ?? '', `${module.id}.png`)),
      fullPage: true,
      clip: { x, y, width, height },
      style: STILL,
      animations: 'disabled',
    });
  }
  const modules = found.map(({ module }) => module);
  return { state: 'surveyed', facts, inventory, pictures, counts, modules, look, viewportMeta };
}

/** One page at `input.width`; whatever happens, the context is closed before the answer. */
export const surveyPage = (browser: PlaywrightBrowser, input: Survey): Promise<SurveyReport> =>
  withViewContext(browser, input, (context) => surveyIn(context, input));
