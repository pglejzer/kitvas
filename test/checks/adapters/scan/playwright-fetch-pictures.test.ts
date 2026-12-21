// `fetchPictures` in a real browser against the fixture site (test/fixtures/site/, read its README),
// served on 127.0.0.1. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { BrowserSession, PictureFetchReport } from '../../../../src/checks/ports/browser.ts';
import { NO_BROWSER, openSession, refusing, type Site, serveSite } from '../site.ts';

const TEST_MS = 120_000;
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47];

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

async function fetched(
  path: string,
  wanted: string[],
  policy = refusing(),
): Promise<PictureFetchReport | undefined> {
  const open = session;
  if (open?.fetchPictures === undefined) return undefined;
  return open.fetchPictures({
    url: `${site.origin}${path}`,
    width: 1280,
    height: 800,
    wanted: wanted.map((one) => `${site.origin}${one}`),
    policy,
  });
}

test('the bytes of plain, lazy, background, picture and redirected pictures are kept under the asked address', {
  timeout: TEST_MS,
}, async (t) => {
  const paths = ['/photo.png', '/wide.png', '/lazy.png', '/banner.png', '/moved.png', '/logo.svg'];
  const report = await fetched('/pictures.html', [...paths, '/never-asked.png']);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.state, 'fetched', JSON.stringify(report));
  if (report.state !== 'fetched') return;
  // The redirected address answers under its own name; the one the page never asked for is absent.
  assert.deepEqual(
    report.pictures.map((one) => one.src.replace(site.origin, '')),
    paths,
  );
  for (const one of report.pictures) {
    const head = [...one.bytes.subarray(0, 4)];
    if (one.src.endsWith('.svg'))
      assert.equal(new TextDecoder().decode(one.bytes).startsWith('<svg'), true);
    else assert.deepEqual(head, PNG_HEAD, one.src);
  }
});

test('a page whose redirect the policy refuses is blocked', { timeout: TEST_MS }, async (t) => {
  const report = await fetched('/redirect-to-private', ['/photo.png'], refusing('/private.html'));
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.state, 'blocked', JSON.stringify(report));
});

test('a page that does not exist fails with one line', { timeout: TEST_MS }, async (t) => {
  const report = await fetched('/missing.html', ['/photo.png']);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.state, 'failed', JSON.stringify(report));
});
