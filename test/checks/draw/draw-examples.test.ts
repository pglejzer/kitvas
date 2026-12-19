// `drawExamples`: the kit's catalog built and the pages of its examples opened, each report read as
// what the trial of `kit compile` needs: shown, clean, the tag each component's mark landed on and
// whether the page keeps a font. The disk is real; the bundler and the browser are fakes.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type Browser, drawExamples } from '../../../src/checks/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { copyKit, tinyKitJson } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { fakeBrowser, fakeBundler } from '../verify/support.ts';

/** A copy of the tiny kit where Icon has an example too: Button.1 and Icon.1 with `iconCode`. */
function twoExamples(iconCode = '<Icon name="check" />'): string {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  const [, icon] = json.components as { examples?: unknown }[];
  if (icon) icon.examples = [{ title: 'Check', code: iconCode, imports: ['Icon'] }];
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  return root;
}

/** The deps of `drawExamples` over the kits in `root`, with this browser. */
const deps = (root: string, browser: Browser) => ({
  kits: createFolderKitStore(root),
  kitWriter: {
    readText: () => undefined,
    writeText: () => {},
    writeBytes: () => {},
    remove: () => {},
    writeAddition: () => {},
    exportFiles: () => {},
  },
  render: {
    bundler: fakeBundler(),
    styles: { compile: async () => ({ css: '', errors: [] }), dispose: async () => {} },
    fs: createNodeBuildFs(),
    runtimeFiles: [],
    utility: {
      build: async () => ({ css: '', unknown: [], errors: [], files: [] }),
      dispose: async () => {},
    },
  },
  browser,
  pages: 1,
});

test('each page is read as a drawing: errors, failed requests, shown, tags by name and font', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': {
      errors: ['Invalid prop'],
      // The marks of the example's own key, read by kit name.
      tags: { 'Button.1:Button': 'button', 'Button.1:Icon': 'svg' },
      base: { margin: true, font: false },
    },
    '?example=Icon.1': {
      example: 'failed',
      failed: ['font.woff2 (net::ERR_FILE_NOT_FOUND)'],
    },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawExamples(deps(twoExamples(), browser), project, 'tiny', undefined);
  assert.deepEqual(drawn, [
    {
      key: 'Button.1',
      shown: true,
      clean: false,
      tags: { Button: 'button', Icon: 'svg' },
      font: false,
    },
    { key: 'Icon.1', shown: false, clean: false, tags: {}, font: true },
  ]);
  assert.deepEqual([browser.opened, browser.closed], [1, 1]);
});

test('a clean page is clean; only the keys asked for are opened', async () => {
  const browser = fakeBrowser({ '?example=Icon.1': { tags: { 'Icon.1:Icon': 'svg' } } });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawExamples(deps(twoExamples(), browser), project, 'tiny', ['Icon.1']);
  assert.deepEqual(drawn, [
    { key: 'Icon.1', shown: true, clean: true, tags: { Icon: 'svg' }, font: true },
  ]);
  assert.deepEqual(
    browser.asked.map((asked) => asked.search),
    ['?example=Icon.1'],
  );
});

test('an example the catalog left out because it does not parse is not shown, its page never opened', async () => {
  const browser = fakeBrowser();
  const project = tempDir('kitvas-draw-');
  // The fake bundler parses no code that holds BROKEN.
  const kits = twoExamples('<Icon name="BROKEN" />');
  const drawn = await drawExamples(deps(kits, browser), project, 'tiny', ['Icon.1']);
  assert.deepEqual(drawn, [{ key: 'Icon.1', shown: false, clean: false, tags: {}, font: false }]);
  assert.deepEqual(browser.asked, []);
});

test('no browser to open: undefined, as verify skips its pages', async () => {
  const missing: Browser = {
    open: () => Promise.reject(new KitvasError('BROWSER_MISSING', { dir: 'browsers' })),
  };
  const project = tempDir('kitvas-draw-');
  assert.equal(
    await drawExamples(deps(twoExamples(), missing), project, 'tiny', undefined),
    undefined,
  );
});
