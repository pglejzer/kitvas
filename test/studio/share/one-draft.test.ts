import assert from 'node:assert/strict';
import fs, { mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import {
  addVersion,
  createDraft,
  type DraftStore,
  deleteDraft,
  setLink,
} from '../../../src/drafts/index.ts';
import type { BuildMemory } from '../../../src/studio/frame/build-memory.ts';
import { createComments } from '../../../src/studio/share/comments/comments.ts';
import { oneDraft } from '../../../src/studio/share/one-draft.ts';
import { NOW, TINY, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { SHOW, sharedShop } from '../../helpers/studio/sharing.ts';
import { fakeAssets, writeFakeBuild } from '../../helpers/studio/studio.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { t } from '../../helpers/translate.ts';

const LATER = new Date(NOW.getTime() + 60_000);
const NO_QUERY = new URLSearchParams();

const share = (store: DraftStore, memory?: BuildMemory) =>
  oneDraft(
    {
      drafts: store,
      t,
      assets: fakeAssets,
      skin: '',
      memory,
      comments: createComments({
        dir: tempDir(),
        drafts: store,
        now: () => NOW,
        changed: () => undefined,
      }),
    },
    'shop',
  );

const buildOf = (store: DraftStore): string => join(store.dir('shop'), 'v1', 'build');

const THEME = JSON.stringify({
  schemaVersion: 1,
  options: [
    {
      id: 'theme',
      label: 'Theme',
      default: 'light',
      values: [
        { id: 'light', label: 'Light' },
        { id: 'dark', label: 'Dark' },
      ],
    },
  ],
});

test('a state is named only when the version is built and has the state, the option and the width', async () => {
  const { store } = sharedShop();
  writeVersionFiles(store, 'shop', 1, { 'src/json/options.json': THEME });
  const draft = await share(store);
  assert.equal(draft.stateLabel(SHOW), 'With data');
  assert.equal(draft.stateLabel({ ...SHOW, choice: { theme: 'dark' }, width: 777 }), 'With data');
  assert.equal(draft.stateLabel({ ...SHOW, choice: { theme: 'neon' } }), null);
  assert.equal(draft.stateLabel({ ...SHOW, choice: { constructor: 'dark' } }), null);
  assert.equal(draft.stateLabel({ ...SHOW, state: 'empty' }), null);
  assert.equal(draft.stateLabel({ ...SHOW, width: 319 }), null);
  assert.equal(draft.stateLabel({ ...SHOW, width: 2561 }), null);
  assert.equal(draft.stateLabel({ ...SHOW, version: 2 }), null);
  addVersion(store, 'shop', LATER);
  assert.equal(draft.stateLabel({ ...SHOW, version: 2 }), null, 'there, but not built');
});

test('a page leaves with the choice its address asks for, and only the four folders are there', async () => {
  const { store } = sharedShop();
  writeVersionFiles(store, 'shop', 1, {
    'src/json/options.json': THEME,
    'build/html/index.html': '<!doctype html><html><body></body></html>',
    'build/shots/filled-390.png': 'png',
    'build/img/mark.svg': '<svg></svg>',
  });
  const draft = await share(store);
  const page = await draft.file(1, 'html/index.html', new URLSearchParams('opt-theme=dark'));
  assert.match(String(page?.body), /<html data-opt-theme="dark">/);
  assert.equal(page?.packed, undefined);
  const mark = await draft.file(1, 'img/mark.svg', NO_QUERY);
  assert.deepEqual(mark, { body: Buffer.from('<svg></svg>'), type: 'image/svg+xml' });
  for (const name of ['shots/filled-390.png', 'json/ids.json', '../../draft.json', 'html']) {
    assert.equal(await draft.file(1, name, NO_QUERY), null, name);
  }
});

test('a draft made again under the same name is not shared', async () => {
  const { store } = sharedShop();
  const draft = await share(store);
  assert.ok(await draft.file(1, 'html/index.html', NO_QUERY));
  deleteDraft(store, 'shop', NOW);
  const isGone = async (when: string): Promise<void> => {
    assert.equal(draft.there(), false, when);
    assert.equal(draft.stateLabel(SHOW), null, when);
    assert.equal(await draft.file(1, 'html/index.html', NO_QUERY), null, when);
    assert.deepEqual(draft.things(1), [], when);
    assert.deepEqual(draft.links(1), [], when);
    const host = { id: 'host', name: 'Nina', tone: 0, host: true };
    const add = { act: 'add', text: 'Hello', element: null } as const;
    assert.equal(draft.comments.act(host, add, 1), false, when);
    assert.deepEqual(draft.comments.view(1)('host'), [], when);
  };
  await isGone('deleted');
  createDraft(store, { slug: 'shop', title: 'Another', kit: TINY, now: LATER });
  writeFakeBuild(store);
  await isGone('made again');
});

test('a file reached through a link is not there', async () => {
  const outside = tempDir();
  for (const folder of ['img', 'html']) mkdirSync(join(outside, folder));
  writeFileSync(join(outside, 'private.png'), 'private');
  writeFileSync(join(outside, 'img', 'mark.png'), 'private');
  writeFileSync(join(outside, 'html', 'index.html'), 'private');

  const { store } = sharedShop();
  writeVersionFiles(store, 'shop', 1, { 'build/img/mark.png': 'png' });
  const draft = await share(store);
  // The list of the files is made before the links come, so each read has to look for them.
  assert.ok(await draft.file(1, 'img/mark.png', NO_QUERY));
  const build = buildOf(store);
  symlinkSync(outside, join(build, 'img', 'away'), 'junction');
  draft.built();
  assert.equal(await draft.file(1, 'img/away/private.png', NO_QUERY), null);
  assert.ok(await draft.file(1, 'img/mark.png', NO_QUERY), 'its own file is still there');

  const hidden = async (name: string): Promise<void> => {
    assert.equal(await draft.file(1, name, NO_QUERY), null, `${name}, by the old list`);
    draft.built();
    assert.equal(await draft.file(1, name, NO_QUERY), null, `${name}, by a new one`);
  };
  renameSync(join(build, 'img'), join(tempDir(), 'img'));
  symlinkSync(join(outside, 'img'), join(build, 'img'), 'junction');
  await hidden('img/mark.png');

  assert.ok(await draft.file(1, 'html/index.html', NO_QUERY));
  renameSync(build, join(tempDir(), 'build'));
  symlinkSync(outside, build, 'junction');
  await hidden('html/index.html');
});

test('a guest asking in a loop does not hold the studio', async (context) => {
  const { store } = sharedShop();
  const draft = await share(store);
  const walk = context.mock.method(fs, 'readdirSync');
  syncBuiltinESMExports();
  try {
    const ask = (name: string) =>
      Promise.all(Array.from({ length: 200 }, () => draft.file(1, name, NO_QUERY)));
    const pages = await ask('html/index.html');
    assert.ok(pages.every((page) => page !== null));
    const once = walk.mock.callCount();
    assert.ok(once > 0 && once <= 4, `each folder read once: ${once}`);
    // A name that is not there asks the same list.
    assert.ok((await ask('html/none.html')).every((page) => page === null));
    assert.equal(walk.mock.callCount(), once);
  } finally {
    walk.mock.restore();
    syncBuiltinESMExports();
  }
});

test('a packed file is the file', async () => {
  const { store } = sharedShop();
  let reads = 0;
  // Every packing reads the file once, through the studio's own memory of its builds.
  const memory: BuildMemory = {
    remember: () => undefined,
    read: () => {
      reads += 1;
      return undefined;
    },
  };
  const draft = await share(store, memory);
  const file = join(buildOf(store), 'js', 'index.js');
  const two = await Promise.all([
    draft.file(1, 'js/index.js', NO_QUERY),
    draft.file(1, 'js/index.js', NO_QUERY),
  ]);
  for (const one of two) {
    assert.equal(one?.packed, true);
    assert.deepEqual(gunzipSync(one?.body ?? ''), readFileSync(file));
  }
  assert.equal(reads, 1, 'two guests cause one packing');

  writeFileSync(file, 'document.title = "a longer script of the next build";');
  draft.built();
  const next = await draft.file(1, 'js/index.js', NO_QUERY);
  assert.deepEqual(gunzipSync(next?.body ?? ''), readFileSync(file));
  assert.equal(reads, 2);
});

test('an image and the guest script are each one buffer for all who ask', async () => {
  const { store } = sharedShop();
  writeVersionFiles(store, 'shop', 1, { 'build/img/mark.png': 'png' });
  const draft = await share(store);
  const mark = () => draft.file(1, 'img/mark.png', NO_QUERY);
  const [one, two] = await Promise.all([mark(), mark()]);
  assert.deepEqual(one?.body, Buffer.from('png'));
  assert.equal(one?.packed, undefined);
  assert.equal(two?.body, one?.body);

  writeVersionFiles(store, 'shop', 1, { 'build/img/mark.png': 'a longer picture' });
  draft.built();
  assert.deepEqual((await mark())?.body, Buffer.from('a longer picture'));

  const [first, second] = await Promise.all([draft.asset('guest.js'), draft.asset('guest.js')]);
  assert.equal(second?.body, first?.body);
  assert.equal((await draft.asset('guest.js'))?.body, first?.body);
});

test("a guest's copy names no folder of the computer", async () => {
  const { store } = sharedShop();
  const outside = '../../../../../../Users/ada/my work/node_modules/';
  const drive = 'C:/Users/ada/my work/node_modules/';
  const script = (up: string, whole: string): string =>
    [
      `  // ${up}index.js`,
      `  // ${whole}index.js`,
      `    "${up}index.js"(exports, module) {`,
      `    "${whole}index.js"(exports, module) {`,
      `  }, this, { fileName: "${up}Button.tsx", lineNumber: 1 });`,
      `  }, this, { fileName: "${whole}Button.tsx", lineNumber: 1 });`,
      '  var own = [',
      '    "../img/a.png",',
      '    "../../img/a.png",',
      '    "C:/sales/a.csv"',
      '  ];',
    ].join('\n');
  const sheet = (up: string, whole: string): string =>
    [`/* ${up}reset.css */`, `/* ${whole}reset.css */`, 'a { color: red; }'].join('\n');
  writeVersionFiles(store, 'shop', 1, {
    'build/js/index.js': script(outside, drive),
    'build/css/index.css': sheet(outside, drive),
  });
  const draft = await share(store);
  const given = async (name: string): Promise<string> =>
    gunzipSync((await draft.file(1, name, NO_QUERY))?.body ?? '').toString('utf8');
  assert.equal(await given('js/index.js'), script('', ''));
  assert.equal(await given('css/index.css'), sheet('', ''));
});

test('a thing says where it lies and nothing of its source; a link never says where it leads', async () => {
  const { store } = sharedShop();
  const id = 'sections/Hero:section/Button';
  const place = { file: 'src/tsx/sections/Hero.tsx', line: 1, column: 1, tag: 'a' };
  const thing = { name: 'PriceCard', x: 10, y: -20, box: 300, card: 1280, fit: true };
  writeVersionFiles(store, 'shop', 1, {
    'build/json/ids.json': JSON.stringify({ schemaVersion: 1, ids: { [id]: place } }),
    'board/things.json': JSON.stringify({
      schemaVersion: 1,
      things: [
        {
          ...thing,
          home: { anchor: id, place: 'after' },
          variant: { request: 'private-request', index: 0 },
        },
      ],
    }),
  });
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  writeVersionFiles(store, 'cart', 1, {
    'build/json/ids.json': JSON.stringify({ schemaVersion: 1, ids: {} }),
    'build/html/index.html': '<!doctype html>',
  });
  setLink(store, 'shop', id, { draft: 'cart' }, NOW);
  const draft = await share(store);
  assert.deepEqual(draft.things(1), [thing]);
  assert.deepEqual(draft.links(1), [id]);
});

test('the guest script and the fonts are the only assets', async () => {
  const draft = await share(sharedShop().store);
  const script = await draft.asset('guest.js');
  assert.equal(gunzipSync(script?.body ?? '').toString(), 'export {};');
  const font = await draft.asset('fonts/figtree-latin-wght-normal.woff2');
  assert.equal(font?.type, 'font/woff2');
  for (const name of ['draft.js', 'fonts/other.woff2', 'constructor']) {
    assert.equal(await draft.asset(name), null, name);
  }
});
