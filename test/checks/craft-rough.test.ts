// The sheet of rough shapes: what the page holds, what is shot, and the answers for no shape, a
// shot that fails and a draft that is not craft. A fake browser keeps the batch it was asked to shoot.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { roughSheet } from '../../src/checks/app/craft-rough.ts';
import type { Browser, ShotBatch, ShotReport } from '../../src/checks/ports/browser.ts';
import { createDraft } from '../../src/drafts/index.ts';
import { KitvasError } from '../../src/shared/index.ts';
import { NOW, shopDraft, TINY, tempDrafts } from '../helpers/draft/drafts.ts';
import { t } from '../helpers/translate.ts';

const SHAPES = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle id="a" cx="4" cy="4" r="3"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect id="a" width="8" height="8"/></svg>',
];

type Fake = { browser: Browser; batches: ShotBatch[]; opened(): number; closed(): number };

function fakeBrowser(report: ShotReport): Fake {
  const batches: ShotBatch[] = [];
  let opened = 0;
  let closed = 0;
  const browser: Browser = {
    async open() {
      opened += 1;
      return {
        name: 'fake',
        async visit() {
          throw new Error('the sheet makes no visit');
        },
        async shoot(batch) {
          batches.push(batch);
          return [report];
        },
        async close() {
          closed += 1;
        },
      };
    },
  };
  return { browser, batches, opened: () => opened, closed: () => closed };
}

/** A usage error whose detail matches. */
const detailOf = (pattern: RegExp) => (error: unknown) =>
  error instanceof KitvasError &&
  error.code === 'USAGE' &&
  pattern.test(String(error.params.detail));

const WRITTEN: ShotReport = { state: 'written', width: 900, height: 600, backdrop: '#ffffff' };

function craftDraft(shapes: string[]) {
  const { store, root } = tempDrafts();
  createDraft(store, {
    slug: 'spark',
    title: 'Spark',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'icon', name: 'Spark', description: 'A spark' },
  });
  for (const [at, shape] of shapes.entries()) {
    store.writeText('spark', `v1/rough/${at + 1}.svg`, shape);
  }
  return { store, dir: join(root, 'spark') };
}

test('the sheet holds one data image per shape and size, never the raw markup', async () => {
  const { store, dir } = craftDraft(SHAPES);
  const fake = fakeBrowser(WRITTEN);
  const sheet = await roughSheet({ drafts: store, browser: fake.browser, t }, 'spark');
  assert.deepEqual(sheet, {
    slug: 'spark',
    version: 1,
    shapes: 2,
    sheet: join(dir, 'v1', 'build', 'rough', 'sheet.png'),
  });
  const html = store.readText('spark', 'v1/build/rough/index.html') ?? '';
  assert.match(html, /<html[^>]* data-example="shown"/);
  assert.equal(html.includes('<svg'), false);
  assert.equal(html.includes('<circle'), false);
  const images = [
    ...html.matchAll(/<img src="data:image\/svg\+xml;base64,([^"]+)" height="(\d+)"/g),
  ];
  assert.deepEqual(
    images.map((image) => image[2]),
    ['128', '32', '16', '128', '32', '16'],
  );
  const decoded = images.map((image) => Buffer.from(image[1] ?? '', 'base64').toString());
  assert.deepEqual(decoded, [SHAPES[0], SHAPES[0], SHAPES[0], SHAPES[1], SHAPES[1], SHAPES[1]]);
  assert.ok(html.includes('<figcaption>1</figcaption>'));
  assert.ok(html.includes('<figcaption>2</figcaption>'));
});

test('the page is shot once at scale 2, the grid alone', async () => {
  const { store, dir } = craftDraft(SHAPES);
  const fake = fakeBrowser(WRITTEN);
  await roughSheet({ drafts: store, browser: fake.browser, t }, 'spark');
  assert.equal(fake.batches.length, 1);
  const [batch] = fake.batches;
  assert.equal(batch?.page, join(dir, 'v1', 'build', 'rough', 'index.html'));
  assert.equal(batch?.scale, 2);
  assert.deepEqual(batch?.shots, [
    {
      search: '',
      target: '#rough',
      reach: false,
      out: join(dir, 'v1', 'build', 'rough', 'sheet.png'),
    },
  ]);
  assert.deepEqual([fake.opened(), fake.closed()], [1, 1]);
});

test('shapes are read in order until one is missing', async () => {
  const { store } = craftDraft([SHAPES[0] ?? '', SHAPES[1] ?? '']);
  store.writeText('spark', 'v1/rough/4.svg', SHAPES[0] ?? '');
  const sheet = await roughSheet(
    { drafts: store, browser: fakeBrowser(WRITTEN).browser, t },
    'spark',
  );
  assert.equal(sheet.shapes, 2);
});

test('no shape is a usage error and opens no browser', async () => {
  const { store } = craftDraft([]);
  const fake = fakeBrowser(WRITTEN);
  await assert.rejects(
    roughSheet({ drafts: store, browser: fake.browser, t }, 'spark'),
    detailOf(/no rough shapes in .*rough.*the first one is 1\.svg/),
  );
  assert.equal(fake.opened(), 0);
});

test('a shot that fails says why and the session is closed', async () => {
  const { store } = craftDraft(SHAPES);
  const fake = fakeBrowser({ state: 'failed', error: 'the page rendered nothing' });
  await assert.rejects(
    roughSheet({ drafts: store, browser: fake.browser, t }, 'spark'),
    detailOf(/could not be drawn: the page rendered nothing/),
  );
  assert.equal(fake.closed(), 1);
});

test('a screen draft is refused', async () => {
  const { store } = shopDraft();
  const fake = fakeBrowser(WRITTEN);
  await assert.rejects(roughSheet({ drafts: store, browser: fake.browser, t }, 'shop'), {
    code: 'DRAFT_KIND',
  });
  assert.equal(fake.opened(), 0);
});
