// A project's colour swaps in the builds: a draft and a catalog of a kit with its colours written
// into its styles take the variables, the draft's own sheet does not.

import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildCatalog, buildDraft } from '../../../src/render/index.ts';
import { catalogDir } from '../../../src/shared/index.ts';
import { shopDraft } from '../../helpers/draft/drafts.ts';
import { closeRenderTools, renderTools, writeShopSections } from '../../helpers/draft/render.ts';
import { copyKit } from '../../helpers/kit/kits.ts';
import { layeredStore, tempProject, writeText } from '../../kit/helpers/project-kit.ts';

const colors = (value: string): string =>
  JSON.stringify({ schemaVersion: 1, swaps: [{ color: '#fff', role: 'ground', value }] });

test('a draft and a catalog take the swaps in the kit part, and a changed file builds both again', async () => {
  const root = copyKit('tiny');
  appendFileSync(
    join(root, 'tiny', 'scss', 'index.scss'),
    '\n.tiny-card {\n  background: #fff;\n}\n',
  );
  const project = tempProject();
  const kits = layeredStore(project, root);
  const add = (name: string, text: string): void =>
    writeText(join(project, '.kitvas', 'additions', 'tiny', name), text);

  const { store, root: drafts } = shopDraft();
  const draftDir = join(drafts, 'shop');
  writeShopSections(draftDir);
  writeText(
    join(draftDir, 'v1', 'src', 'scss', 'sections', 'hero.scss'),
    '.hero {\n  background: #fff;\n}\n',
  );
  const dir = catalogDir(project, 'tiny');
  const css = (folder: string, name: string): string =>
    readFileSync(join(folder, 'build', 'css', name), 'utf8');
  const draftCss = (): string => css(join(draftDir, 'v1'), 'index.css');

  const tools = renderTools();
  try {
    const deps = { kits, ...tools };
    const build = async () => {
      const draft = await buildDraft({ drafts: store, ...deps }, 'shop');
      const catalog = await buildCatalog(deps, 'tiny', dir);
      assert.deepEqual([...draft.errors, ...catalog.errors], []);
      return [draft.cached, catalog.cached];
    };

    await build();
    for (const text of [draftCss(), css(dir, 'index.css')]) {
      assert.ok(text.includes('.tiny-card {\n  background: #fff;'));
      assert.ok(!text.includes('--kit-swap'));
    }

    add('tokens.dark.json', '{}');
    add('colors.dark.json', colors('#161616'));
    assert.deepEqual(await build(), [false, false]);
    for (const text of [draftCss(), css(dir, 'index.css')]) {
      assert.ok(
        text.includes('.tiny-card {\n  background: var(--kit-swap-ground-ffffff, #fff);'),
        text,
      );
      assert.ok(
        text.includes('[data-opt-theme="dark"] {\n  --kit-swap-ground-ffffff: #161616;\n}'),
        text,
      );
    }
    assert.ok(draftCss().includes('.hero {\n  background: #fff;'));
    assert.ok(css(dir, 'kit.css').includes('.tiny-card {\n  background: #fff;'));
    assert.ok(!css(dir, 'kit.css').includes('--kit-swap'));
    assert.deepEqual(await build(), [true, true]);

    // The typeface of a theme the project adds: its sheet stands beside the token files.
    writeText(join(project, '.kitvas', 'additions', 'tiny', 'fonts', 'look.woff2'), 'font');
    add('fonts.css', '@font-face {\n  font-family: Look;\n  src: url(./fonts/look.woff2);\n}\n');
    assert.deepEqual(await build(), [false, false]);
    for (const text of [draftCss(), css(dir, 'index.css')]) {
      assert.match(text, /font-family: Look;\s+src: url\("?data:font\/woff2;base64,/);
    }

    add('colors.dark.json', colors('#222'));
    assert.deepEqual(await build(), [false, false]);
    assert.ok(draftCss().includes('--kit-swap-ground-ffffff: #222222;'));
    assert.ok(css(dir, 'index.css').includes('--kit-swap-ground-ffffff: #222222;'));
  } finally {
    await closeRenderTools(tools);
  }
});
