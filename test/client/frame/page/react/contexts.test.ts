// What a catalog page reads of React's contexts (`client/frame/page/react/contexts.ts`), through
// `BrowserSession.inspect` on a real catalog of an invented kit: the contexts read with no provider
// above, the contexts each kit component provides, and what React made of each kit component. Skips
// when this machine has no browser.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InspectReport } from '../../../../../src/checks/ports/browser.ts';
import { NO_BROWSER } from '../../../../checks/adapters/site.ts';
import { part, partsPage } from './parts-page.ts';

const TEST_MS = 120_000;

/**
 * Two contexts, created in this order: the shelf's (id 0, default `null`) and the tint's (id 1,
 * default `plain`). `ShelfItem` throws without a shelf; `Swatch` draws the default tint. `Shelf`
 * provides its context itself, `Drawer` through `Lining`, an inner component the kit does not
 * export, and `Matte` provides the tint's default value. `Ledger` draws a table in a div. The parts
 * after it drop the props they are given, so no element carries their mark: `Heading` draws a table
 * head, `Quiet` nothing, `Words` text alone, `Folded` a hidden element, `Late` a hidden element and
 * then a shown one, `Teller` and `Bulletin` a live region, empty with no children. `Tray` reads the
 * shelf and draws without one, `Tag` draws a `Swatch`, and `Dab`, exported as `Daub` too, reads the
 * tint. `Slab`, exported as `Slate` too, is a box with a size of its own, and `Frame` draws words
 * before what it holds.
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
  'export function Chest({ children, ...rest }: Holds) {',
  '  return createElement(Drawer, rest, children);',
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
  'export function Heading({ children }: Holds) {',
  "  return createElement('thead', null, createElement('tr', null, createElement('th', null, children)));",
  '}',
  '',
  'export function Quiet(_props: Holds) {',
  '  return null;',
  '}',
  '',
  // What it holds stands before its own element.
  'export function Lead({ children }: Holds) {',
  "  return [children, createElement('i', { key: 'a' }, 'lead')];",
  '}',
  '',
  'export function Words({ children }: Holds) {',
  '  return children;',
  '}',
  '',
  'export function Folded({ children }: Holds) {',
  "  return createElement('div', { hidden: true }, createElement('span', null, children));",
  '}',
  '',
  'export function Late({ children }: Holds) {',
  "  return [createElement('i', { key: 'a', hidden: true }), createElement('b', { key: 'b' }, children)];",
  '}',
  '',
  'export function Teller({ children }: Holds) {',
  "  return createElement('div', { role: 'status' }, children);",
  '}',
  '',
  'export function Bulletin({ children }: Holds) {',
  "  return createElement('p', { 'aria-live': 'polite' }, children);",
  '}',
  '',
  'function Plate({ children }: Holds) {',
  "  return createElement(TintContext.Provider, { value: 'warm' }, createElement('p', { role: 'note' }, children));",
  '}',
  '',
  'export { Plate, Plate as Platter };',
  '',
  'export function Tray({ children, ...rest }: Holds) {',
  '  useContext(ShelfContext);',
  "  return createElement('div', rest, children);",
  '}',
  '',
  'export function Tag(rest: Holds) {',
  '  return createElement(Swatch, rest);',
  '}',
  '',
  'function Dab(rest: Holds) {',
  "  return createElement('span', rest, useContext(TintContext));",
  '}',
  '',
  'export { Dab, Dab as Daub };',
  '',
  'function Slab({ children }: Holds) {',
  "  return createElement('div', { style: { padding: 8 } }, children);",
  '}',
  '',
  'export { Slab, Slab as Slate };',
  '',
  'export function Frame({ children }: Holds) {',
  "  return createElement('div', null, 'Framed', children);",
  '}',
  '',
].join('\n');

const look = partsPage(PARTS, [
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
  part('Chest', { code: '<Chest><Swatch /></Chest>', imports: ['Chest', 'Swatch'] }),
  part('Matte', { code: '<Matte><Swatch /></Matte>', imports: ['Matte', 'Swatch'] }),
  part('Swatch', { code: '<Swatch />', imports: ['Swatch'] }),
  part('Ledger', { code: '<Ledger />', imports: ['Ledger'] }),
  part('Heading', { code: '<table><Heading>Total</Heading></table>', imports: ['Heading'] }),
  part('Quiet', { code: '<Quiet />', imports: ['Quiet'] }),
  part('Words', { code: '<Words>Plain words</Words>', imports: ['Words'] }),
  part('Lead', { code: '<Lead>Plain words</Lead>', imports: ['Lead'] }),
  part('Folded', { code: '<Folded>Kept</Folded>', imports: ['Folded'] }),
  part('Late', { code: '<Late>Shown</Late>', imports: ['Late'] }),
  part(
    'Teller',
    { code: '<Teller />', imports: ['Teller'] },
    { code: '<Teller>Saved</Teller>', imports: ['Teller'] },
    { code: '<Teller><svg width="16" height="16" /></Teller>', imports: ['Teller'] },
  ),
  part(
    'Bulletin',
    { code: '<Bulletin />', imports: ['Bulletin'] },
    { code: '<Bulletin>Closed today</Bulletin>', imports: ['Bulletin'] },
  ),
  part('Plate', { code: '<Plate>Held</Plate>', imports: ['Plate'] }),
  part('Tray', { code: '<Tray><Swatch /></Tray>', imports: ['Tray', 'Swatch'] }),
  part(
    'Tag',
    { code: '<Tag />', imports: ['Tag'] },
    // The tint is missing already when the tag reads it.
    { code: '<Swatch />\n<Tag />', imports: ['Swatch', 'Tag'] },
  ),
  part('Dab', { code: '<Dab />', imports: ['Dab'] }),
  part(
    'Slab',
    { code: '<Slab />', imports: ['Slab'] },
    { code: '<Slab><svg width="16" height="16" /></Slab>', imports: ['Slab'] },
    { code: '<Slab><button type="button" /></Slab>', imports: ['Slab'] },
    { code: '<Slab>Said</Slab>', imports: ['Slab'] },
    { code: '<Slab><span hidden>Kept</span></Slab>', imports: ['Slab'] },
  ),
  part('Frame', { code: '<Frame><Slab /></Frame>', imports: ['Frame', 'Slab'] }),
]);

/** What the page read of React's contexts alone. */
const contextsOf = (report: InspectReport | undefined) => ({
  missing: report?.contexts.missing,
  provides: report?.contexts.provides,
});

test('a context read with no provider above is missing, in read order; its holder provides it', {
  timeout: TEST_MS,
}, async (t) => {
  const alone = await look('ShelfItem.1');
  if (alone === undefined) return t.skip(NO_BROWSER);
  // The part throws without its shelf: the read is still noted, once.
  assert.equal(alone.example, 'failed');
  assert.deepEqual(contextsOf(alone), { missing: [0], provides: {} });
  // A part that draws the default does not throw, and its read is missing too.
  assert.deepEqual(contextsOf(await look('Swatch.1')), { missing: [1], provides: {} });
  // Two reads: the tint's comes first on the page, whatever the ids.
  assert.deepEqual((await look('ShelfItem.2'))?.contexts.missing, [1, 0]);
  // The holder drawn with the part inside lists the context under its name.
  const held = await look('Shelf.1');
  assert.equal(held?.example, 'shown');
  assert.deepEqual(contextsOf(held), { missing: [], provides: { Shelf: [0] } });
});

test('each missing context is noted under every kit component its reader stands in, and under no other', {
  timeout: TEST_MS,
}, async (t) => {
  // The tray misses the shelf itself and the tint through what it holds; the swatch only the tint.
  const tray = await look('Tray.1');
  if (tray === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(tray.contexts.missing, [0, 1]);
  assert.deepEqual(tray.contexts.misses, { Tray: [0, 1], Swatch: [1] });
  // A part that reads through a kit component inside it misses it too, also as a later reader.
  assert.deepEqual((await look('Tag.1'))?.contexts.misses, { Tag: [1], Swatch: [1] });
  const later = await look('Tag.2');
  assert.deepEqual(later?.contexts.missing, [1]);
  assert.deepEqual(later?.contexts.misses, { Tag: [1], Swatch: [1] });
  // One function under two names misses it under both; a provider above leaves nothing missed.
  assert.deepEqual((await look('Dab.1'))?.contexts.misses, { Dab: [1], Daub: [1] });
  assert.deepEqual((await look('Drawer.1'))?.contexts.misses, {});
});

test('a provider inside an inner component the kit does not export is listed under the kit holder', {
  timeout: TEST_MS,
}, async (t) => {
  const deep = await look('Drawer.1');
  if (deep === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(deep.contexts.provides, { Drawer: [1] });
  assert.deepEqual(deep.contexts.through, {});
  // Under two holders, each context goes to the kit component nearest above its provider.
  assert.deepEqual((await look('Drawer.2'))?.contexts.provides, { Shelf: [0], Drawer: [1] });
});

// Failed while the drawer alone was listed: nothing said that a chest gives what its drawer does.
test('what a kit component another one draws provides is listed under the one the example writes too', {
  timeout: TEST_MS,
}, async (t) => {
  const chest = await look('Chest.1');
  if (chest === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(chest.contexts.provides, { Drawer: [1] });
  assert.deepEqual(chest.contexts.through, { Chest: [1] });
});

test('a context with a provider above is not missing, even when the provider gives the default', {
  timeout: TEST_MS,
}, async (t) => {
  const deep = await look('Drawer.1');
  if (deep === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(deep.contexts.missing, []);
  // The matte provides the tint's own default: the read returns the default with a provider above.
  const matte = await look('Matte.1');
  assert.deepEqual(contextsOf(matte), { missing: [], provides: { Matte: [1] } });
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
  const alone = await look('ShelfItem.1', { warm: '1' });
  if (alone === undefined) return t.skip(NO_BROWSER);
  assert.equal(alone.example, 'failed');
  assert.deepEqual(contextsOf(alone), { missing: [0], provides: {} });
  // The shelf's read of the example before is not noted again; the ids stay those of the catalog.
  const swatch = await look('Swatch.1', { warm: '1' });
  assert.equal(swatch?.example, 'shown');
  assert.deepEqual(contextsOf(swatch), { missing: [1], provides: {} });
  assert.deepEqual(swatch?.contexts.misses, { Swatch: [1] });
  // A third example on the same page: only its own elements, and its own provider.
  const shelf = await look('Shelf.1', { warm: '1' });
  assert.equal(shelf?.example, 'shown');
  assert.deepEqual(contextsOf(shelf), { missing: [], provides: { Shelf: [0] } });
  assert.deepEqual(shelf?.contexts.rendered, { Shelf: 'ul', ShelfItem: 'li' });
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

test('each kit component is read as the tag of its first element in layout, its mark kept or not', {
  timeout: TEST_MS,
}, async (t) => {
  const heading = await look('Heading.1');
  if (heading === undefined) return t.skip(NO_BROWSER);
  // No element of the page carries the mark.
  assert.deepEqual(heading.marks, []);
  assert.deepEqual(heading.contexts.rendered, { Heading: 'thead' });
  // Each kit component of a page has its own, a provider's holder too.
  assert.deepEqual((await look('Drawer.2'))?.contexts.rendered, {
    Shelf: 'ul',
    Drawer: 'section',
    Swatch: 'span',
  });
  // An element out of layout is passed over for the first one in it.
  assert.deepEqual((await look('Late.1'))?.contexts.rendered, { Late: 'b' });
});

test('a kit component whose text stands first reads #text, one with nothing in layout the empty text', {
  timeout: TEST_MS,
}, async (t) => {
  const words = await look('Words.1');
  if (words === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(words.contexts.rendered, { Words: '#text' });
  assert.deepEqual((await look('Lead.1'))?.contexts.rendered, { Lead: '#text' });
  assert.deepEqual((await look('Quiet.1'))?.contexts.rendered, { Quiet: '' });
  assert.deepEqual((await look('Folded.1'))?.contexts.rendered, { Folded: '' });
  // The shelf item threw: React mounted no kit component.
  assert.deepEqual((await look('ShelfItem.1'))?.contexts.rendered, {});
});

test('the hosts of a kit component are the tags of every element React made under it, hidden ones too', {
  timeout: TEST_MS,
}, async (t) => {
  const ledger = await look('Ledger.1');
  if (ledger === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(ledger.hosts, { Ledger: ['div', 'table', 'tbody', 'td', 'tr'] });
  assert.deepEqual((await look('Folded.1'))?.hosts, { Folded: ['div', 'span'] });
  assert.deepEqual((await look('Shelf.1'))?.hosts, { Shelf: ['li', 'ul'], ShelfItem: ['li'] });
  // Mounted, with no element: listed with none.
  assert.deepEqual((await look('Quiet.1'))?.hosts, { Quiet: [] });
  assert.deepEqual((await look('Words.1'))?.hosts, { Words: [] });
});

test('a kit component whose first element is a live region that shows nothing is silent', {
  timeout: TEST_MS,
}, async (t) => {
  const teller = await look('Teller.1');
  if (teller === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(teller.silent, ['Teller']);
  assert.deepEqual((await look('Bulletin.1'))?.silent, ['Bulletin']);
  // One that says something or shows a graphic, and one with no element in layout, are not.
  assert.deepEqual((await look('Teller.2'))?.silent, []);
  assert.deepEqual((await look('Teller.3'))?.silent, []);
  assert.deepEqual((await look('Bulletin.2'))?.silent, []);
  assert.deepEqual((await look('Folded.1'))?.silent, []);
});

test('a kit component in layout that shows no text, no graphic and no control is blank, whatever its holder shows', {
  timeout: TEST_MS,
}, async (t) => {
  const slab = await look('Slab.1');
  if (slab === undefined) return t.skip(NO_BROWSER);
  // One function under two names is blank under both.
  assert.deepEqual([...slab.blank].sort(), ['Slab', 'Slate']);
  // A graphic, a button with no words, and words; hidden words show nothing.
  assert.deepEqual((await look('Slab.2'))?.blank, []);
  assert.deepEqual((await look('Slab.3'))?.blank, []);
  assert.deepEqual((await look('Slab.4'))?.blank, []);
  assert.deepEqual([...((await look('Slab.5'))?.blank ?? [])].sort(), ['Slab', 'Slate']);
  // The words are the frame's.
  assert.deepEqual([...((await look('Frame.1'))?.blank ?? [])].sort(), ['Slab', 'Slate']);
  // An empty live region is blank too; text alone, and nothing in layout, are not.
  assert.deepEqual((await look('Teller.1'))?.blank, ['Teller']);
  assert.deepEqual((await look('Words.1'))?.blank, []);
  assert.deepEqual((await look('Folded.1'))?.blank, []);
});

test("a kit component's role is the role attribute of its first element in layout, for the names whose first element has one", {
  timeout: TEST_MS,
}, async (t) => {
  const teller = await look('Teller.2');
  if (teller === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(teller.roles, { Teller: 'status' });
  // An element with no role, one with no element in layout, and a page of several components.
  assert.deepEqual((await look('Bulletin.1'))?.roles, {});
  assert.deepEqual((await look('Folded.1'))?.roles, {});
  assert.deepEqual((await look('Shelf.1'))?.roles, {});
});

test('one function exported under two names is read under both, its provider under one', {
  timeout: TEST_MS,
}, async (t) => {
  // The page names the function after its last export, `Platter`; `Plate` is the same value.
  const plate = await look('Plate.1');
  if (plate === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(plate.contexts.rendered, { Plate: 'p', Platter: 'p' });
  assert.deepEqual(plate.hosts, { Plate: ['p'], Platter: ['p'] });
  assert.deepEqual(plate.roles, { Plate: 'note', Platter: 'note' });
  assert.deepEqual(plate.contexts.provides, { Platter: [1] });
  // Two different functions are not mixed: a page of several keeps each its own.
  assert.deepEqual((await look('Drawer.2'))?.contexts.rendered, {
    Shelf: 'ul',
    Drawer: 'section',
    Swatch: 'span',
  });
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
