// `widths` in a real browser against the fixture site (test/fixtures/site/, read its README), served
// on 127.0.0.1. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession, WidthWalk } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { encodePng, pngSize } from '../png.ts';
import { NO_BROWSER, openSession, refusing, type Site, serveSite } from '../site.ts';

const TEST_MS = 120_000;

let session: BrowserSession | undefined;
let site: Site;

before(async () => {
  site = await serveSite();
  session = await openSession();
});

after(async () => {
  await session?.close();
  await site.close();
});

/** The walk of one fixture page, or undefined when there is no browser to walk with. */
async function walk(path: string, shots: string, policy: WidthWalk['policy'] = refusing()) {
  return session?.widths?.({ url: `${site.origin}${path}`, shots, policy });
}

test('the exact widths of a media query and of a script are found, and a fluid size is none', {
  timeout: TEST_MS,
}, async (t) => {
  const shots = tempDir('kitvas-widths-');
  // A picture that is there already is the page at that width: it stays.
  const kept = encodePng(1, 1, () => [0, 0, 0, 255]);
  writeFileSync(join(shots, '1100.png'), kept);
  const report = await walk('/widths.html', shots);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.state, 'walked', JSON.stringify(report));
  if (report.state !== 'walked') return;
  assert.deepEqual(
    report.widths.map(({ width }) => width),
    [700, 970, 1100],
  );
  const [columns, bar, side] = report.widths.map(({ changes }) => changes);
  assert.deepEqual(
    columns?.map(({ change, kind, before, after }) => [change, kind, before, after]),
    [['columns', 'box', '1', '3']],
  );
  assert.deepEqual(
    bar?.map(({ change, kind, text, before }) => [change, kind, text.pageText, before]),
    [
      ['hidden', 'nav', 'Home Cart', 'shown, fixed'],
      ['hidden', 'link', 'Home', 'shown'],
      ['hidden', 'link', 'Cart', 'shown'],
    ],
  );
  assert.deepEqual(
    side?.map(({ change, kind, text }) => [change, kind, text.pageText]),
    [['shown', 'aside', 'Opening hours']],
  );
  for (const width of [699, 700, 969, 970, 1099]) {
    assert.equal(pngSize(readFileSync(join(shots, `${width}.png`)))[0], width);
  }
  assert.deepEqual([...readFileSync(join(shots, '1100.png'))], [...kept]);
});

test('a page with no viewport meta is walked in a desktop window', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await walk('/noviewport.html', tempDir('kitvas-widths-'));
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(report, { state: 'walked', widths: [] });
  // The phone, then the desktop window.
  assert.equal(site.hits('/noviewport.html'), 2);
});

test('a page the policy refuses is blocked and nothing is written', {
  timeout: TEST_MS,
}, async (t) => {
  const shots = join(tempDir('kitvas-widths-'), 'shots');
  const report = await walk('/widths.html', shots, async () => false);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(report, { state: 'blocked', url: `${site.origin}/widths.html` });
  assert.equal(existsSync(shots), false);
});
