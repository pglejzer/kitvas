import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  type PagePicture,
  type PictureFetch,
  readBefore,
  savePictures,
  startRework,
} from '../../../src/checks/index.ts';
import type {
  Browser,
  BrowserSession,
  PictureFetchReport,
} from '../../../src/checks/ports/browser.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { t } from '../../helpers/draft/checks.ts';
import { NOW, tempDrafts } from '../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';
import { page } from '../rules/facts.ts';

const PAGE = 'https://example.com/shop';
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');

const picture = (name: string): PagePicture => ({
  src: `https://example.com/img/${name}`,
  natural: [10, 10],
  drawn: [100, 100],
  near: 'Shop',
  widths: [390, 1280],
});

function setup(
  pictures: PagePicture[],
  fetch: (input: PictureFetch) => PictureFetchReport,
  allow = ['93.184.216.34'],
) {
  const { store } = tempDrafts();
  const asked: PictureFetch[] = [];
  let opened = 0;
  const session: BrowserSession = {
    name: 'fake',
    visit: () => Promise.reject(new Error('unused')),
    survey: (input) =>
      Promise.resolve({
        state: 'surveyed',
        facts: page([], { viewport: [input.width, input.height], scrollWidth: input.width }),
        inventory: [],
        pictures,
        counts: { spacing: [], radii: [], shadows: [], sizes: [] },
        modules: [],
        look: { colours: [], families: [], roles: [], motion: [] },
        viewportMeta: true,
      }),
    fetchPictures: (input) => {
      asked.push(input);
      return Promise.resolve(fetch(input));
    },
    close: () => Promise.resolve(),
  };
  const browser: Browser = {
    open: () => {
      opened += 1;
      return Promise.resolve(session);
    },
  };
  const lookups: string[] = [];
  const deps = {
    drafts: store,
    browser,
    lookup: async (host: string) => {
      lookups.push(host);
      return allow;
    },
    writeFile: (path: string, bytes: Uint8Array) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    },
    t,
  };
  const start = () =>
    startRework(
      {
        ...deps,
        kits: createFolderKitStore(FIXTURE_KITS),
        readFile: (path) => {
          try {
            return readFileSync(path);
          } catch {
            return undefined;
          }
        },
        remove: (path) => rmSync(path, { recursive: true, force: true }),
        now: () => NOW,
      },
      {
        slug: 'shop',
        title: 'Shop',
        kit: 'tiny',
        source: { type: 'url', url: PAGE, allowPrivate: false },
      },
    );
  return { store, deps, asked, opened: () => opened, lookups, start };
}

const answering =
  (bytes: Record<string, Uint8Array>) =>
  (input: PictureFetch): PictureFetchReport => ({
    state: 'fetched',
    pictures: input.wanted.flatMap((src) => {
      const found = bytes[src.split('/').pop() ?? ''];
      return found ? [{ src, bytes: found }] : [];
    }),
  });

test('a picture is saved under a safe name; SVG, a missing one and a huge one are left, with why', async () => {
  const huge = new Uint8Array(5 * 1024 * 1024 + 1);
  huge.set(PNG);
  const s = setup(
    ['Big-Hero.PNG', 'mark.svg', 'gone.png', 'huge.png'].map(picture),
    answering({ 'Big-Hero.PNG': PNG, 'mark.svg': SVG, 'huge.png': huge }),
  );
  await s.start();
  const result = await savePictures(s.deps, { slug: 'shop', allowPrivate: false });
  assert.deepEqual(result, {
    slug: 'shop',
    version: 1,
    saved: [{ file: 'big-hero.png', src: picture('Big-Hero.PNG').src }],
    left: [
      { src: picture('mark.svg').src, reason: 'type' },
      { src: picture('gone.png').src, reason: 'missing' },
      { src: picture('huge.png').src, reason: 'size' },
    ],
  });
  const kept = join(s.store.dir('shop'), 'v1', 'src', 'img', 'big-hero.png');
  assert.deepEqual([...readFileSync(kept)], [...PNG]);
  const pictures = readBefore(s.store, 'shop')?.inventory.pictures;
  assert.deepEqual(
    pictures?.map((one) => one.file),
    ['big-hero.png', undefined, undefined, undefined],
  );
  // The phone width is asked for all four; the laptop only for the one the page never sent.
  assert.deepEqual(
    s.asked.map((ask) => [ask.width, ask.wanted.length]),
    [
      [390, 4],
      [1280, 1],
    ],
  );
});

test('a second run saves nothing new and does not open the page; a taken name gets a number', async () => {
  const s = setup(['a.png', 'b.png'].map(picture), answering({ 'a.png': PNG, 'b.png': PNG }));
  await s.start();
  // A file the person put there under the name the picture would get is never written over.
  mkdirSync(join(s.store.dir('shop'), 'v1', 'src', 'img'), { recursive: true });
  writeFileSync(join(s.store.dir('shop'), 'v1', 'src', 'img', 'a.png'), 'theirs');
  const first = await savePictures(s.deps, { slug: 'shop', allowPrivate: false });
  assert.deepEqual(
    first.saved.map((one) => one.file),
    ['a-2.png', 'b.png'],
  );
  assert.equal(
    readFileSync(join(s.store.dir('shop'), 'v1', 'src', 'img', 'a.png'), 'utf8'),
    'theirs',
  );
  const opened = s.opened();
  const second = await savePictures(s.deps, { slug: 'shop', allowPrivate: false });
  assert.deepEqual([second.saved, second.left], [[], []]);
  assert.equal(s.opened(), opened);
});

test('a rework made before pictures were read has none to save', async () => {
  const s = setup([picture('a.png')], answering({ 'a.png': PNG }));
  await s.start();
  s.store.writeText('shop', 'before/inventory.json', '{"items":[]}');
  await assert.rejects(
    savePictures(s.deps, { slug: 'shop', allowPrivate: false }),
    (error) => error instanceof KitvasError && error.code === 'USAGE',
  );
  assert.equal(s.opened(), 1);
});

test('a page the policy refuses is SCAN_BLOCKED; a private address needs --allow-private', async () => {
  const blocked = setup([picture('a.png')], () => ({ state: 'blocked', url: 'http://10.0.0.5/' }));
  await blocked.start();
  await assert.rejects(
    savePictures(blocked.deps, { slug: 'shop', allowPrivate: false }),
    (error) => error instanceof KitvasError && error.code === 'SCAN_BLOCKED',
  );
  assert.equal(readBefore(blocked.store, 'shop')?.inventory.pictures?.[0]?.file, undefined);

  const s = setup([picture('a.png')], answering({ 'a.png': PNG }));
  await s.start();
  await savePictures(s.deps, { slug: 'shop', allowPrivate: false });
  assert.equal(await s.asked[0]?.policy(new URL('http://127.0.0.1/')), false);
  const open = setup([picture('a.png')], answering({ 'a.png': PNG }));
  await open.start();
  await savePictures(open.deps, { slug: 'shop', allowPrivate: true });
  assert.equal(await open.asked[0]?.policy(new URL('http://127.0.0.1/')), true);
});
