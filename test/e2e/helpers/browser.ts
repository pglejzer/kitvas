// The browser the checks would start, as a plain Playwright one.

import { CANDIDATES } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';

/** `undefined` on a machine with no browser. */
export async function launchBrowser(): Promise<import('playwright-core').Browser | undefined> {
  const { chromium } = await loadDep<typeof import('playwright-core')>('playwright-core', [
    PLUGIN_ROOT,
  ]);
  for (const { channel } of CANDIDATES) {
    try {
      return await chromium.launch(channel ? { channel, headless: true } : { headless: true });
    } catch {
      // Not on this machine: try the next one.
    }
  }
  return undefined;
}
