// A visit with `sections` cuts each section out of the page at rest: one PNG of the section's size,
// a section taller than a part keeping the first part's height and its rest in `parts/`. Skips when
// this machine has no browser.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { pngSize } from '../png.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const WIDTH = 390;

let session: BrowserSession | undefined;
const dir = tempDir('kitvas-section-shots-');

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** Two sections, 300 and 2000 px tall, the second with an inner element and a part from its own folder. */
function pageFile(draft: string): string {
  const file = join(dir, draft, 'build', 'html', 'index.html');
  mkdirSync(join(dir, draft, 'build', 'html'), { recursive: true });
  writeFileSync(
    file,
    `<!doctype html><html><body style="margin:0"><div id="root">
<section data-ks="sections/Hero:section" style="height:300px;background:#f00"></section>
<section data-ks="sections/Pricing:section" style="height:2000px;background:#0f0">
<div data-ks="sections/Pricing:section/div" style="height:100px;background:#00f"></div>
<div data-ks="sections/pricing/Tier:div" style="height:100px;background:#ff0"></div></section>
</div></body></html>`,
  );
  return file;
}

async function visit(draft: string, sections: string | undefined): Promise<void> {
  assert.ok(session);
  await session.visit({
    page: pageFile(draft),
    state: 'filled',
    width: WIDTH,
    height: 800,
    screenshot: null,
    card: null,
    ...(sections === undefined ? {} : { sections }),
    passes: [],
    options: {},
  });
}

test('each section is cut out at its own size, the tall one at the height of a part', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const shots = join(dir, 'cut', 'build', 'shots');
  const folder = join(shots, 'sections');
  await visit('cut', folder);
  assert.deepEqual(pngSize(readFileSync(join(folder, `Hero-${WIDTH}.png`))), [WIDTH, 300]);
  assert.deepEqual(pngSize(readFileSync(join(folder, `Pricing-${WIDTH}.png`))), [WIDTH, 1800]);
  const rest = join(shots, 'parts', `Pricing-${WIDTH}.part02.png`);
  assert.deepEqual(pngSize(readFileSync(rest)), [WIDTH, 200]);
  assert.equal(existsSync(join(shots, 'parts', `Hero-${WIDTH}.part02.png`)), false);
});

test('a section off the page is not cut and the visit keeps its facts', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const file = join(dir, 'off', 'build', 'html', 'index.html');
  mkdirSync(join(dir, 'off', 'build', 'html'), { recursive: true });
  writeFileSync(
    file,
    `<!doctype html><html><body style="margin:0;overflow-x:hidden"><div id="root">
<section data-ks="sections/Hero:section" style="height:300px;background:#f00"></section>
<section data-ks="sections/Drawer:section" style="height:300px;background:#0f0;transform:translateX(-${WIDTH * 2}px)"></section>
</div></body></html>`,
  );
  const folder = join(dir, 'off', 'build', 'shots', 'sections');
  const report = await session.visit({
    page: file,
    state: 'filled',
    width: WIDTH,
    height: 800,
    screenshot: null,
    card: null,
    sections: folder,
    passes: [],
    options: {},
  });
  assert.deepEqual(pngSize(readFileSync(join(folder, `Hero-${WIDTH}.png`))), [WIDTH, 300]);
  assert.equal(existsSync(join(folder, `Drawer-${WIDTH}.png`)), false);
  assert.notEqual(report.facts, null);
});

test('a visit with no sections folder cuts nothing', { timeout: TEST_MS }, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  await visit('plain', undefined);
  assert.equal(existsSync(join(dir, 'plain', 'build', 'shots')), false);
});
