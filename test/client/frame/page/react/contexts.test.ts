// What a catalog page reads of React's contexts (`client/frame/page/react/contexts.ts`), through
// `BrowserSession.inspect` on a real catalog of an invented kit: the contexts read with no provider
// above, and the contexts each kit component provides. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession, InspectReport } from '../../../../../src/checks/ports/browser.ts';
import { createFolderKitStore } from '../../../../../src/kit/adapters/folder-store.ts';
import { buildCatalog } from '../../../../../src/render/index.ts';
import { NO_BROWSER, openSession } from '../../../../checks/adapters/site.ts';
import { closeRenderTools, renderTools } from '../../../../helpers/draft/render.ts';
import { copyKit, tinyKitJson } from '../../../../helpers/kit/kits.ts';
import { tempDir } from '../../../../helpers/tmp.ts';

const TEST_MS = 120_000;

/**
 * Two contexts, created in this order: the shelf's (id 0, default `null`) and the tint's (id 1,
 * default `plain`). `ShelfItem` throws without a shelf; `Swatch` draws the default tint. `Shelf`
 * provides its context itself, `Drawer` through `Lining`, an inner component the kit does not
 * export, and `Matte` provides the tint's default value. `Ledger` draws a table in a div.
 */
const PARTS = [
  '',
  "import { createContext, type ReactNode, useContext } from 'react';",
  '',
  'type Holds = { children?: ReactNode };',
  '',
  'const ShelfContext = createContext<string | null>(null);',
  "const TintContext = createContext('plain');",
  '',
  'export function Shelf({ children, ...rest }: Holds) {',
  "  return createElement(ShelfContext.Provider, { value: 'oak' }, createElement('ul', rest, children));",
  '}',
  '',
  'export function ShelfItem({ children, ...rest }: Holds) {',
  "  if (useContext(ShelfContext) === null) throw new Error('A shelf item stands on a shelf.');",
  "  return createElement('li', rest, children);",
  '}',
  '',
  'function Lining({ children }: Holds) {',
  "  return createElement(TintContext.Provider, { value: 'warm' }, children);",
  '}',
  '',
  'export function Drawer({ children, ...rest }: Holds) {',
  "  return createElement('section', rest, createElement(Lining, null, children));",
  '}',
  '',
  'export function Matte({ children, ...rest }: Holds) {',
  "  return createElement(TintContext.Provider, { value: 'plain' }, createElement('div', rest, children));",
  '}',
  '',
  'export function Swatch(rest: Holds) {',
  '  const tint = useContext(TintContext);',
  "  return createElement('span', { ...rest, 'data-tint': tint }, tint);",
  '}',
  '',
  'export function Ledger(rest: Holds) {',
  '  return createElement(',
  "    'div',",
  '    rest,',
  "    createElement('table', null, createElement('tbody', null, createElement('tr', null, createElement('td', null, 'Total')))),",
  '  );',
  '}',
  '',
].join('\n');

/** A component of the invented kit, with its examples. */
const part = (name: string, ...examples: { code: string; imports: string[] }[]) => ({
  name,
  category: 'display',
  description: `Shows a ${name}.`,
  import: { from: '@kit', name },
  props: [{ name: 'children', type: 'node' }],
  examples: examples.map((example, index) => ({ title: `${name} ${index + 1}`, ...example })),
});

/** A copy of the tiny kit that also exports the parts above, each with its examples. */
function shelfKit(): string {
  const root = copyKit('tiny');
  appendFileSync(join(root, 'tiny', 'tsx', 'index.ts'), PARTS);
  const json = tinyKitJson() as { components: unknown[] };
  json.components.push(
    part('Shelf', {
      code: '<Shelf><ShelfItem>Apples</ShelfItem></Shelf>',
      imports: ['Shelf', 'ShelfItem'],
    }),
    part(
      'ShelfItem',
      { code: '<ShelfItem>Pears</ShelfItem>', imports: ['ShelfItem'] },
      // Two reads with no provider, the tint's first.
      { code: '<Swatch />\n<ShelfItem>Plums</ShelfItem>', imports: ['Swatch', 'ShelfItem'] },
    ),
    part(
      'Drawer',
      { code: '<Drawer><Swatch /></Drawer>', imports: ['Drawer', 'Swatch'] },
      // The tint's provider stands nearer the drawer than the shelf.
      {
        code: '<Shelf><Drawer><Swatch /></Drawer></Shelf>',
        imports: ['Shelf', 'Drawer', 'Swatch'],
      },
    ),
    part('Matte', { code: '<Matte><Swatch /></Matte>', imports: ['Matte', 'Swatch'] }),
    part('Swatch', { code: '<Swatch />', imports: ['Swatch'] }),
    part('Ledger', { code: '<Ledger />', imports: ['Ledger'] }),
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

/** The catalog page of the invented kit, built once by the first test that asks. */
function catalogPage(): Promise<string> {
  page ??= (async () => {
    const dir = join(tempDir('kitvas-contexts-'), 'tiny');
    const kits = createFolderKitStore(shelfKit());
    const report = await buildCatalog({ kits, ...tools }, 'tiny', dir);
    assert.deepEqual(report.errors, []);
    return report.path;
  })();
  return page;
}

/**
 * One look at an example of the invented kit, on a page kept loaded when `warm` names the build;
 * undefined without a browser.
 */
async function look(key: string, warm?: string): Promise<InspectReport | undefined> {
  const inspect = session?.inspect?.bind(session);
  if (inspect === undefined) return undefined;
  return inspect({
    page: await catalogPage(),
    search: `?example=${key}`,
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
    ...(warm === undefined ? {} : { warm }),
  });
}

test('a context read with no provider above is missing, in read order; its holder provides it', {
  timeout: TEST_MS,
}, async (t) => {
  const alone = await look('ShelfItem.1');
  if (alone === undefined) return t.skip(NO_BROWSER);
  // The part throws without its shelf: the read is still noted, once.
  assert.equal(alone.example, 'failed');
  assert.deepEqual(alone.contexts, { missing: [0], provides: {} });
  // A part that draws the default does not throw, and its read is missing too.
  assert.deepEqual((await look('Swatch.1'))?.contexts, { missing: [1], provides: {} });
  // Two reads: the tint's comes first on the page, whatever the ids.
  assert.deepEqual((await look('ShelfItem.2'))?.contexts.missing, [1, 0]);
  // The holder drawn with the part inside lists the context under its name.
  const held = await look('Shelf.1');
  assert.equal(held?.example, 'shown');
  assert.deepEqual(held?.contexts, { missing: [], provides: { Shelf: [0] } });
});

test('a provider inside an inner component the kit does not export is listed under the kit holder', {
  timeout: TEST_MS,
}, async (t) => {
  const deep = await look('Drawer.1');
  if (deep === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(deep.contexts.provides, { Drawer: [1] });
  // Under two holders, each context goes to the kit component nearest above its provider.
  assert.deepEqual((await look('Drawer.2'))?.contexts.provides, { Shelf: [0], Drawer: [1] });
});

test('a context with a provider above is not missing, even when the provider gives the default', {
  timeout: TEST_MS,
}, async (t) => {
  const deep = await look('Drawer.1');
  if (deep === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(deep.contexts.missing, []);
  // The matte provides the tint's own default: the read returns the default with a provider above.
  const matte = await look('Matte.1');
  assert.deepEqual(matte?.contexts, { missing: [], provides: { Matte: [1] } });
});

test('a context keeps its id on every page of one catalog, whichever example the page draws', {
  timeout: TEST_MS,
}, async (t) => {
  const swatch = await look('Swatch.1');
  if (swatch === undefined) return t.skip(NO_BROWSER);
  const item = await look('ShelfItem.1');
  const shelf = await look('Shelf.1');
  const drawer = await look('Drawer.1');
  // The id a part misses on its own page is the id its holder provides on another.
  assert.deepEqual(item?.contexts.missing, shelf?.contexts.provides.Shelf);
  assert.deepEqual(swatch.contexts.missing, drawer?.contexts.provides.Drawer);
  // Looked at again after other pages, the first page gives the same ids.
  assert.deepEqual((await look('Swatch.1'))?.contexts, swatch.contexts);
});

test('a page kept loaded starts each example with none of the reads or the tree of the one before', {
  timeout: TEST_MS,
}, async (t) => {
  const alone = await look('ShelfItem.1', '1');
  if (alone === undefined) return t.skip(NO_BROWSER);
  assert.equal(alone.example, 'failed');
  assert.deepEqual(alone.contexts, { missing: [0], provides: {} });
  // The shelf's read of the example before is not noted again; the ids stay those of the catalog.
  const swatch = await look('Swatch.1', '1');
  assert.equal(swatch?.example, 'shown');
  assert.deepEqual(swatch?.contexts, { missing: [1], provides: {} });
  // A third example on the same page: only its own elements, and its own provider.
  const shelf = await look('Shelf.1', '1');
  assert.equal(shelf?.example, 'shown');
  assert.deepEqual(shelf?.contexts, { missing: [], provides: { Shelf: [0] } });
  assert.deepEqual(shelf?.marks, ['Shelf.1:Shelf', 'Shelf.1:ShelfItem']);
  assert.deepEqual(shelf?.errors, []);
});

test('the tags inside a kit component drawn on a catalog page are read', {
  timeout: TEST_MS,
}, async (t) => {
  const ledger = await look('Ledger.1');
  if (ledger === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(ledger.inner['Ledger.1:Ledger'], ['table', 'tbody', 'td', 'tr']);
  const shelf = await look('Shelf.1');
  assert.deepEqual(shelf?.inner, { 'Shelf.1:Shelf': ['li'], 'Shelf.1:ShelfItem': [] });
});

test('reading the contexts changes nothing the page draws', { timeout: TEST_MS }, async (t) => {
  const shelf = await look('Shelf.1');
  if (shelf === undefined) return t.skip(NO_BROWSER);
  const drawn = (report: InspectReport | undefined) => ({
    example: report?.example,
    errors: report?.errors,
    marks: report?.marks,
    drawn: report?.drawn,
    tags: report?.tags,
  });
  // As the page drew it before it read React's contexts.
  assert.deepEqual(drawn(shelf), {
    example: 'shown',
    errors: [],
    marks: ['Shelf.1:Shelf', 'Shelf.1:ShelfItem'],
    drawn: ['Shelf.1:Shelf', 'Shelf.1:ShelfItem'],
    tags: { 'Shelf.1:Shelf': 'ul', 'Shelf.1:ShelfItem': 'li' },
  });
  assert.deepEqual(drawn(await look('Drawer.2')), {
    example: 'shown',
    errors: [],
    marks: ['Drawer.2:Shelf', 'Drawer.2:Drawer', 'Drawer.2:Swatch'],
    drawn: ['Drawer.2:Shelf', 'Drawer.2:Drawer', 'Drawer.2:Swatch'],
    tags: { 'Drawer.2:Shelf': 'ul', 'Drawer.2:Drawer': 'section', 'Drawer.2:Swatch': 'span' },
  });
});
