import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createFolderKitStore } from '../../src/kit/adapters/folder-store.ts';
import { type BuildReport, buildDraft } from '../../src/render/index.ts';
import { shopDraft } from '../helpers/draft/drafts.ts';
import { renderTools, writeShopSections } from '../helpers/draft/render.ts';
import { FIXTURE_KITS } from '../helpers/kit/kits.ts';
import { keysAt, parseJson } from './helpers/json.ts';

const kits = createFolderKitStore(FIXTURE_KITS);

const QUOTE_TSX = [
  "import { Button } from '@kit';",
  '',
  'export function Quote() {',
  '  return (',
  '    <div className="quote">',
  '      <Button>Save</Button>',
  '    </div>',
  '  );',
  '}',
  '',
].join('\n');

const board = (x: number): string =>
  JSON.stringify({
    schemaVersion: 1,
    things: [{ name: 'Quote', x, y: 0, box: 320, card: 1280 }],
  });

function workshop() {
  const { store, root } = shopDraft();
  const dir = join(root, 'shop');
  writeShopSections(dir);
  const tools = renderTools();
  const build = (): Promise<BuildReport> => buildDraft({ drafts: store, kits, ...tools }, 'shop');
  const close = async (): Promise<void> => {
    await tools.bundler.dispose();
    await tools.styles.dispose();
  };
  const read = (...parts: string[]): string => readFileSync(join(dir, 'v1', ...parts), 'utf8');
  return { store, build, close, read };
}

test('a bundle with a thing draws it asked for ?thing=; one with no thing has no trace of it', async () => {
  const shop = workshop();
  try {
    await shop.build();
    const plain = shop.read('build', 'js', 'index.js');
    assert.ok(!plain.includes('Object.hasOwn(Board'));

    shop.store.writeText('shop', 'v1/board/things.json', board(0));
    shop.store.writeText('shop', 'v1/src/tsx/board/Quote.tsx', QUOTE_TSX);
    shop.store.writeText('shop', 'v1/src/scss/board/quote.scss', '.quote {\n  margin: 0;\n}\n');
    const report = await shop.build();
    assert.deepEqual(report.errors, []);
    const js = shop.read('build', 'js', 'index.js');
    assert.ok(js.includes('Object.hasOwn(Board'));
    const ids = keysAt(parseJson(shop.read('build', 'json', 'ids.json')), 'ids');
    assert.ok(ids.includes('board/Quote:div'));
    assert.ok(shop.read('build', 'css', 'index.css').includes('.quote {'));
  } finally {
    await shop.close();
  }
});

test("placeThing's file leaves the build's key: build, place, build answers cached", async () => {
  const shop = workshop();
  try {
    shop.store.writeText('shop', 'v1/board/things.json', board(0));
    shop.store.writeText('shop', 'v1/src/tsx/board/Quote.tsx', QUOTE_TSX);
    shop.store.writeText('shop', 'v1/src/scss/board/quote.scss', '.quote {\n}\n');
    assert.equal((await shop.build()).cached, false);
    shop.store.writeText('shop', 'v1/board/things.json', board(500));
    assert.equal((await shop.build()).cached, true);
    shop.store.writeText('shop', 'v1/src/scss/board/quote.scss', '.quote {\n  margin: 1px;\n}\n');
    assert.equal((await shop.build()).cached, false);
  } finally {
    await shop.close();
  }
});
