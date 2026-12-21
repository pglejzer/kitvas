// What a catalog page gives back of `findDOMNode` (`client/frame/page/react/find-dom-node.ts`),
// through `BrowserSession.inspect` on a real catalog of an invented kit: a class component finds the
// first host node under it, or its text. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../../src/checks/ports/browser.ts';
import { createFolderKitStore } from '../../../../../src/kit/adapters/folder-store.ts';
import { buildCatalog } from '../../../../../src/render/index.ts';
import { NO_BROWSER, openSession } from '../../../../checks/adapters/site.ts';
import { closeRenderTools, renderTools } from '../../../../helpers/draft/render.ts';
import { copyKit, tinyKitJson } from '../../../../helpers/kit/kits.ts';
import { tempDir } from '../../../../helpers/tmp.ts';

const TEST_MS = 120_000;

/** A class component that writes the node name `findDOMNode` gives it into the page, once mounted. */
const PARTS = [
  '',
  "import { Component, type ReactNode } from 'react';",
  "import { findDOMNode } from 'react-dom';",
  '',
  'export class Finder extends Component<{ children?: ReactNode }> {',
  '  componentDidMount() {',
  '    const found = (findDOMNode as (instance: unknown) => Node | null)(this);',
  "    const out = document.getElementById('found');",
  "    if (out) out.textContent = found === null ? 'none' : found.nodeName;",
  '  }',
  '  render() {',
  '    return this.props.children;',
  '  }',
  '}',
  '',
].join('\n');

const examples = [
  {
    title: 'Element',
    code: '<p id="found">waiting</p>\n<Finder><i>x</i></Finder>',
    imports: ['Finder'],
  },
  {
    title: 'Text',
    code: '<p id="found">waiting</p>\n<Finder>plain words</Finder>',
    imports: ['Finder'],
  },
];

function finderKit(): string {
  const root = copyKit('tiny');
  appendFileSync(join(root, 'tiny', 'tsx', 'index.ts'), PARTS);
  const json = tinyKitJson() as { components: unknown[] };
  json.components.push({
    name: 'Finder',
    category: 'display',
    description: 'Finds its node.',
    import: { from: '@kit', name: 'Finder' },
    props: [{ name: 'children', type: 'node' }],
    examples,
  });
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
    const dir = join(tempDir('kitvas-find-node-'), 'tiny');
    const report = await buildCatalog(
      { kits: createFolderKitStore(finderKit()), ...tools },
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

test('finds-node: findDOMNode of a component gives the first host element under it', {
  timeout: TEST_MS,
}, async (t) => {
  const text = await textOf('Finder.1');
  if (text === undefined) return t.skip(NO_BROWSER);
  assert.match(text, /^I\b/);
});

test('finds-text: findDOMNode of a component that draws only text gives that text', {
  timeout: TEST_MS,
}, async (t) => {
  const text = await textOf('Finder.2');
  if (text === undefined) return t.skip(NO_BROWSER);
  assert.match(text, /^#text\b/);
});
