// An example of kit.json that `opens` shows its items once mounted, and one that is `server` is drawn
// by the server renderer with its script run, through `BrowserSession.inspect` on a real catalog of
// an invented kit. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../src/checks/ports/browser.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { buildCatalog } from '../../../src/render/index.ts';
import { closeRenderTools, renderTools } from '../../helpers/draft/render.ts';
import { copyKit, tinyKitJson } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER, openSession } from '../adapters/site.ts';

const TEST_MS = 120_000;

/** A fold: a button with `aria-expanded` that shows two items once pressed. */
const PARTS = [
  '',
  "import { useState } from 'react';",
  '',
  'export function Fold() {',
  '  const [open, setOpen] = useState(false);',
  '  return createElement(',
  "    'div',",
  '    null,',
  "    createElement('button', { 'aria-expanded': open, onClick: () => setOpen(!open) }, 'More'),",
  "    open ? createElement('ul', null, createElement('li', null, 'Apples'), createElement('li', null, 'Pears')) : null,",
  '  );',
  '}',
  '',
].join('\n');

const SERVER_CODE =
  '<p id="probe">waiting</p>\n' +
  "<script dangerouslySetInnerHTML={{ __html: \"document.getElementById('probe').textContent = 'server'\" }} />";

const part = (name: string, examples: object[]) => ({
  name,
  category: 'display',
  description: `Shows a ${name}.`,
  import: { from: '@kit', name },
  props: [],
  examples,
});

function foldKit(): string {
  const root = copyKit('tiny');
  appendFileSync(join(root, 'tiny', 'tsx', 'index.ts'), PARTS);
  const json = tinyKitJson() as { components: unknown[] };
  json.components.push(
    part('Fold', [
      { title: 'Closed', code: '<Fold />', imports: ['Fold'] },
      { title: 'Opened', code: '<Fold />', imports: ['Fold'], opens: true },
      {
        title: 'Opened with a hook line',
        code: 'const label = String(1);\n<p>{label}</p>\n<Fold />',
        imports: ['Fold'],
        opens: true,
      },
    ]),
    part('Page', [{ title: 'Server', code: SERVER_CODE, imports: [], server: true }]),
  );
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json, null, 2));
  return root;
}

const tools = renderTools();
let session: BrowserSession | undefined;
let page: Promise<string> | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
  await closeRenderTools(tools);
});

function catalogPage(): Promise<string> {
  page ??= (async () => {
    const dir = join(tempDir('kitvas-opened-'), 'tiny');
    const report = await buildCatalog(
      { kits: createFolderKitStore(foldKit()), ...tools },
      'tiny',
      dir,
    );
    assert.deepEqual(report.errors, []);
    return report.path;
  })();
  return page;
}

async function textOf(key: string): Promise<string | undefined> {
  const inspect = session?.inspect?.bind(session);
  if (inspect === undefined) return undefined;
  const report = await inspect({
    page: await catalogPage(),
    search: `?example=${key}`,
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
  });
  assert.equal(report.example, 'shown');
  return report.text;
}

test('an opens example shows its items at rest, one without stays closed', {
  timeout: TEST_MS,
}, async (t) => {
  const closed = await textOf('Fold.1');
  if (closed === undefined) return t.skip(NO_BROWSER);
  assert.ok(!closed.includes('Apples'), closed);
  assert.ok((await textOf('Fold.2'))?.includes('Apples'));
});

test('an opens example with a hook line is opened too', { timeout: TEST_MS }, async (t) => {
  const text = await textOf('Fold.3');
  if (text === undefined) return t.skip(NO_BROWSER);
  assert.ok(text.includes('1') && text.includes('Pears'), text);
});

test('a server example is put in as markup and its script runs', {
  timeout: TEST_MS,
}, async (t) => {
  const text = await textOf('Page.1');
  if (text === undefined) return t.skip(NO_BROWSER);
  assert.equal(text, 'server');
});
