import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { type PublishedDraft, publishDraft } from '../../../src/render/index.ts';
import { shopDraft, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { closeRenderTools, renderTools, writeShopSections } from '../../helpers/draft/render.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';

const kits = createFolderKitStore(FIXTURE_KITS);

/** A `shop` draft with its sections, `files` written over them, published with the real tools. */
async function published(files: Record<string, string>): Promise<PublishedDraft | undefined> {
  const { store: drafts, root } = shopDraft();
  writeShopSections(join(root, 'shop'));
  writeVersionFiles(drafts, 'shop', 1, files);
  const tools = renderTools();
  try {
    return await publishDraft({ drafts, kits, ...tools }, 'shop');
  } finally {
    await closeRenderTools(tools);
  }
}

test('the published script and sheet are the page alone, with no trace of the studio', async () => {
  const page = await published({
    'src/scss/sections/hero.scss':
      '/* a note of the maker */\n.hero {\n  color: var(--kit-color-ink);\n}\n',
  });
  assert.ok(page);
  const { js, css, ...about } = page;
  assert.deepEqual(about, { version: 1, base: 'v1', title: 'Shop', images: [] });

  for (const words of ['Shop', 'State: ', 'Buy']) assert.ok(js.includes(words), words);
  // No element ids, no file of the draft or of a package, no name of the studio's runtime.
  for (const trace of ['data-ks', 'jsxDEV', '.tsx', '__KITVAS_', 'node_modules/react']) {
    assert.ok(!js.includes(trace), trace);
  }
  assert.doesNotMatch(js, /v1(?:\/|\\+|\\u002[fF])src/);
  // The script parses and its modules start; with no root element it draws nothing.
  runInNewContext(js, {
    document: { getElementById: () => null },
    URLSearchParams,
    window: { location: { search: '' } },
  });

  assert.ok(css.includes('.hero{'), "the draft's own rule");
  assert.ok(css.includes('--kit-color-ink:'), "the kit's tokens");
  assert.ok(css.includes('.tiny-button'), "the kit's style files");
  assert.ok(!css.includes('/*'), 'no comment, so none that names a file');
});

test('a draft that does not build is not published', async () => {
  assert.equal(
    await published({ 'src/tsx/sections/Hero.tsx': 'export function Hero( {\n' }),
    undefined,
  );
});

test('the pictures of the version are named from its img folder', async () => {
  const page = await published({
    'src/img/shop/logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
  });
  assert.deepEqual(page?.images, ['shop/logo.svg']);
});
