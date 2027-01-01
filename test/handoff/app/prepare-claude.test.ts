import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeHandoffFiles } from '../../../src/handoff/adapters/node-handoff-files.ts';
import {
  CLAUDE_LIMITS,
  type PrepareClaudeDeps,
  prepareClaude,
  recordSend,
} from '../../../src/handoff/index.ts';
import type { PublishedDraft } from '../../../src/render/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { NOW, shopDraft, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { writeShopBuild } from '../../helpers/handoff/handoff-fixtures.ts';

const PAGE: PublishedDraft = {
  version: 1,
  base: 'v1',
  title: 'Shop',
  js: 'document.dataset.theme="dark";i="../img/logo.svg";',
  css: 'a{b:url(../img/logo.svg)}[data-theme=dark]{}',
  images: [],
};

/** `size` answers in place of the real size of a picture. */
function setup(page: Partial<PublishedDraft> = {}, size?: number) {
  const { store } = shopDraft();
  writeShopBuild(store);
  const files = createNodeHandoffFiles();
  const read: string[] = [];
  const deps: PrepareClaudeDeps = {
    drafts: store,
    files: {
      ...files,
      size: (path) => size ?? files.size(path),
      readBytes(path) {
        read.push(path);
        return files.readBytes(path);
      },
    },
    publish: async () => ({ ...PAGE, ...page }),
    t: (key, params) => `${key} ${JSON.stringify(params ?? {})}`,
  };
  const dir = join(store.dir('shop'), 'v1', 'handoff', 'claude');
  const text = (file: string): string => readFileSync(join(dir, file), 'utf8');
  return { store, deps, dir, text, read };
}

const input = { slug: 'shop', about: undefined };

async function failure(run: Promise<unknown>): Promise<KitvasError> {
  try {
    await run;
  } catch (error) {
    if (error instanceof KitvasError) return error;
    throw error;
  }
  throw new Error('expected a KitvasError');
}

test('a draft with no pictures gives a package of three files that stand together', async () => {
  const { deps, dir, text } = setup();
  const answer = await prepareClaude(deps, input);
  assert.deepEqual(readdirSync(dir).sort(), ['index.css', 'index.html', 'index.js']);
  assert.deepEqual(
    answer.files.map((file) => file.path),
    ['index.html', 'index.css', 'index.js'],
  );
  assert.equal(
    answer.size,
    answer.files.reduce((sum, file) => sum + Buffer.byteLength(text(file.path)), 0),
  );
  assert.equal(answer.dir, dir);
  assert.equal(answer.title, 'Shop');
  assert.equal(answer.earlier, null);
  assert.deepEqual(answer.unreviewed, []);
  const html = text('index.html');
  assert.ok(html.includes('<link rel="stylesheet" href="index.css">'));
  assert.ok(html.includes('<script src="index.js"></script>'));
  assert.ok(!html.includes('claude:search'));
  for (const file of [html, text('index.css'), text('index.js')]) {
    assert.ok(!file.includes('../'), file);
    assert.ok(!file.includes(dir), file);
  }
});

test("the draft's theme is not the one claude.ai writes for its viewer", async () => {
  const { deps, text } = setup();
  await prepareClaude(deps, input);
  assert.equal(text('index.js'), 'document.dataset.kitTheme="dark";i="img/logo.svg";');
  assert.equal(text('index.css'), 'a{b:url(img/logo.svg)}[data-kit-theme=dark]{}');
});

test('what the page is about goes in as text, never as markup', async () => {
  const { deps, text } = setup();
  await prepareClaude(deps, { slug: 'shop', about: 'A "shop" <b> & more' });
  assert.ok(
    text('index.html').includes(
      '<meta name="claude:search" content="A &quot;shop&quot; &lt;b&gt; &amp; more">',
    ),
  );
});

test('pictures go in beside the page, and a second call replaces the folder', async () => {
  const { store, deps, dir } = setup({ images: ['shop/logo.svg', 'photo.avif'] });
  writeVersionFiles(store, 'shop', 1, {
    'src/img/shop/logo.svg': '<svg/>',
    'src/img/photo.avif': 'x',
  });
  const first = await prepareClaude(deps, input);
  assert.equal(readFileSync(join(dir, 'img', 'shop', 'logo.svg'), 'utf8'), '<svg/>');
  assert.deepEqual(first.files.at(-2), { path: 'img/shop/logo.svg', size: 6 });
  assert.deepEqual(first.unreviewed, ['img/photo.avif']);
  writeFileSync(join(dir, 'left-over.txt'), 'x');
  await prepareClaude(deps, input);
  assert.ok(!existsSync(join(dir, 'left-over.txt')));
});

test('earlier names the page of the newest claude send, whatever was sent after it', async () => {
  const { store, deps } = setup();
  const record = { drafts: store, now: () => NOW };
  const claude = (id: string, version: number) =>
    recordSend(record, 'shop', {
      target: 'claude',
      version,
      state: 'sent',
      page: { id, url: `https://claude.ai/artifact/${id}`, version: null },
    });
  claude('first0000', 1);
  claude('second000', 2);
  recordSend(record, 'shop', {
    target: 'figma',
    version: 2,
    sendId: 'k7x2m9qa',
    state: 'sent',
    lastStep: null,
    file: { key: 'a'.repeat(22), url: 'https://www.figma.com/design/x' },
    page: null,
    frames: [],
    fontsMissing: [],
  });
  assert.deepEqual((await prepareClaude(deps, input)).earlier, {
    at: NOW.toISOString(),
    version: 2,
    id: 'second000',
    url: 'https://claude.ai/artifact/second000',
    pageVersion: null,
  });
});

test('a draft that does not build is HANDOFF_BUILD_FAILED', async () => {
  const { deps } = setup();
  const error = await failure(prepareClaude({ ...deps, publish: async () => undefined }, input));
  assert.equal(error.code, 'HANDOFF_BUILD_FAILED');
});

test('a package over a limit of claude.ai is refused before any picture is read', async () => {
  const many = Array.from({ length: CLAUDE_LIMITS.files - 2 }, (_, at) => `${at}.png`);
  const cases: { page: Partial<PublishedDraft>; size?: number; key: string }[] = [
    { page: { images: many }, size: 1, key: 'handoff.claude.tooLarge.count' },
    {
      page: { images: ['a.png'] },
      size: CLAUDE_LIMITS.file + 1,
      key: 'handoff.claude.tooLarge.file',
    },
    {
      page: { images: ['a.png', 'b.png', 'c.png'] },
      size: CLAUDE_LIMITS.file,
      key: 'handoff.claude.tooLarge.all',
    },
  ];
  for (const { page, size, key } of cases) {
    const { deps, dir, read } = setup(page, size);
    const error = await failure(prepareClaude(deps, input));
    assert.equal(error.code, 'HANDOFF_TOO_LARGE', key);
    assert.ok(String(error.params.detail).startsWith(key), key);
    assert.deepEqual(read, [], key);
    assert.ok(!existsSync(dir), key);
  }
});
