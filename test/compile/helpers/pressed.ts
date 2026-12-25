// A copy drawn in a real page and used there: each press in turn, then what the page holds. Needs
// Chrome, Edge or Chromium; the test skips when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../src/checks/ports/browser.ts';
import type { Compiled } from '../../../src/compile/domain/back/describe.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { NO_BROWSER } from '../../checks/adapters/site.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { drawLive, stopDrawing } from './parity.ts';

/** What is pressed: an element by its selector, or the event of a pointer it is sent. */
export type Press = string | [selector: string, event: string];

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** `name` of `compiled` drawn from `code` in a real page, each of `presses` then made in turn; undefined with no browser. */
export async function pressed(
  t: TestContext,
  compiled: Compiled,
  name: string,
  code: string,
  presses: Press[],
): Promise<string | undefined> {
  try {
    session ??= await browser.open();
  } catch (error) {
    if (!(error instanceof KitvasError && error.code === 'BROWSER_MISSING')) throw error;
    t.skip(NO_BROWSER);
    return undefined;
  }
  // `name` may be a page of the test's own among the files: any example stands for its own.
  const [first] = compiled.components.flatMap((one) => one.examples);
  assert.ok(first, 'the kit has an example');
  const press = `(box) => ${JSON.stringify(presses.map((one) => [one].flat()))}.forEach(([one, event], at) => setTimeout(() => { const on = box.querySelector(one); if (event) on?.dispatchEvent(new MouseEvent(event)); else on?.click(); }, 100 * (at + 1)))`;
  return drawLive(session, compiled, name, {
    ...first,
    code: `<div ref={${press}}>${code}</div>`,
    imports: [name],
  });
}
