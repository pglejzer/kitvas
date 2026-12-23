// The pictures of a page read through the survey, on the fixture site's `pictures.html`
// (test/fixtures/site/, read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { PagePicture } from '../../../../src/checks/domain/rework/inventory.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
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

async function picturesAt(width: number): Promise<PagePicture[] | undefined> {
  const open = session;
  if (open?.survey === undefined) return undefined;
  const report = await open.survey({
    url: `${site.origin}/pictures.html`,
    width,
    height: 800,
    shot: join(tempDir('kitvas-pictures-'), `${width}.png`),
    policy: refusing(),
  });
  assert.equal(report.state, 'surveyed', JSON.stringify(report));
  return report.state === 'surveyed' ? report.pictures : undefined;
}

test('a page lists each drawn picture once, by its address, with its sizes and the block it stands in', {
  timeout: TEST_MS,
}, async (t) => {
  const pictures = await picturesAt(1280);
  if (pictures === undefined) return t.skip(NO_BROWSER);
  const at = (path: string) => pictures.find((picture) => picture.src === `${site.origin}${path}`);

  // The icon is under 48 px, the inline image has no address to fetch: neither is listed.
  assert.deepEqual(
    pictures.map((picture) => picture.src.replace(site.origin, '')),
    [
      '/photo.png',
      '/wide.png',
      '/moved.png',
      '/logo.svg',
      '/lazy.png',
      '/cover.png',
      '/banner.png',
    ],
  );
  // Two images of one address make one entry; the alt is the first one's.
  assert.deepEqual(at('/photo.png'), {
    src: `${site.origin}/photo.png`,
    natural: [1, 1],
    drawn: [300, 200],
    alt: 'A loaf on a board',
    near: 'Fresh bread',
    widths: [1280],
  });
  // A picture element's drawn source, not the fallback.
  assert.equal(at('/wide.png')?.near, 'Our bakers');
  assert.deepEqual(at('/wide.png')?.drawn, [320, 180]);
  // A lazy image far down was loaded by the walk down the page.
  assert.deepEqual(at('/lazy.png')?.natural, [1, 1]);
  assert.deepEqual(at('/lazy.png')?.drawn, [400, 250]);
  // With no heading the text beside it is read as drawn: two flex items are two words.
  assert.equal(at('/cover.png')?.near, 'Baked daily from rye flour');
  // A background has no alt and no size of its own.
  assert.deepEqual(at('/banner.png'), {
    src: `${site.origin}/banner.png`,
    natural: null,
    drawn: [600, 200],
    near: 'Visit us',
    widths: [1280],
  });
});

test('at phone width the picture element draws its fallback source', {
  timeout: TEST_MS,
}, async (t) => {
  const pictures = await picturesAt(390);
  if (pictures === undefined) return t.skip(NO_BROWSER);
  const sources = pictures.map((picture) => picture.src.replace(site.origin, ''));
  assert.ok(sources.includes('/narrow.png'));
  assert.ok(!sources.includes('/wide.png'));
});
