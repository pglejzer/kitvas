// A part the package's run held whole in the parent its class needs, in a real page: its copy
// stands in the copy of that parent, the parent's input that takes a component of the package is
// given the copy of that component standing after it, and the part's class reads its parent and,
// through it, that component's instance. Needs Chrome, Edge or Chromium; skips when none starts.
// The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { NAVS } from '../../helpers/carried-package.ts';
import { irOfPackage } from '../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** The browser, once; undefined (the test skipped) when this machine has none. */
async function opened(t: TestContext): Promise<BrowserSession | undefined> {
  try {
    session ??= await browser.open();
    return session;
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    throw error;
  }
}

/** What the run drew of the link at rest: the nav it stood in, held whole. */
const LINK_IN_NAV =
  '<wd-nav><div class="wd-nav-links"><wd-nav-link data-kv-scope="TinyNavLink" aria-controls="wd-nav-panel-7"><span class="wd-nav-link-text">Tiny nav link</span></wd-nav-link></div></wd-nav>';

test("a part held whole stands in its parent's copy, given the component its input takes: the part's class reads that component through its parent", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(NAVS), noValues, (name, index) =>
    name === 'TinyNavLink' && index === 0
      ? { html: LINK_IN_NAV, values: {}, whole: true }
      : undefined,
  );
  const [first] = componentOf(compiled, 'TinyNavLink').examples;
  assert.ok(first, 'TinyNavLink has an example');
  assert.match(first.code, /^<TinyNav panel=\{TinyNavPanel\}><TinyNavLink\b/);
  assert.match(first.code, /<\/TinyNav><TinyNavPanel \/>$/);
  const link = await drawLive(page, compiled, 'TinyNavLink', first);
  assert.match(link, /<wd-nav-link[^>]* aria-controls="wd-nav-panel-7"/, link);
});
