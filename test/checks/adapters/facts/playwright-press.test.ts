// The `press` pass in a real browser: what using each control did to the page. The pages are
// test/fixtures/checks/press*.html (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { effectOf, pressPass } from '../../../../src/checks/adapters/facts/playwright-press.ts';
import type { PageFacts } from '../../../../src/checks/domain/page/facts.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, type Page, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;

/** What using each control did, when only the reads matter. */
const readsOf = async (page: Page, facts: PageFacts) => (await pressPass(page, facts)).press;

/** The walk's index of the node with this id attribute. */
function indexOf(facts: PageFacts, id: string): number {
  const index = facts.nodes.findIndex((node) => node.domId === id);
  assert.notEqual(index, -1, `no node #${id}`);
  return index;
}

before(openBrowser);
after(closeBrowser);

test('the effect is page for anything outside the scope, a dialog, an address, a scroll or moved focus', () => {
  const none = { own: false, outside: false, moved: false, address: false, scrolled: false };
  assert.equal(effectOf(none, 0), 'none');
  assert.equal(effectOf({ ...none, own: true }, 0), 'own');
  assert.equal(effectOf({ ...none, own: true, outside: true }, 0), 'page');
  assert.equal(effectOf(none, 1), 'page');
  assert.equal(effectOf({ ...none, address: true }, 0), 'page');
  assert.equal(effectOf({ ...none, scrolled: true }, 0), 'page');
  assert.equal(effectOf({ ...none, own: true, moved: true }, 0), 'page');
});

test('the press pass tells what each kind of control did', { timeout: TEST_MS }, async (t) => {
  const used = await withFixture('press.html', pressPass);
  if (used === undefined) return t.skip(NO_BROWSER);
  const reads = used.press;
  // The pass ran to its end: no use left the page.
  assert.equal(used.pressLeft, null);
  const byName = new Map(reads.map((read) => [read.name, read]));
  const shape = (name: string): [string, string] | undefined => {
    const read = byName.get(name);
    return read === undefined ? undefined : [read.kind, read.effect];
  };
  // Buttons.
  assert.deepEqual(shape('No handler'), ['button', 'none']);
  assert.deepEqual(shape('Own label'), ['button', 'own']);
  assert.deepEqual(shape('Elsewhere'), ['button', 'page']);
  assert.deepEqual(shape('Alerts'), ['button', 'page']);
  // A jump to another part of the page is seen, also while its scroll still eases in.
  assert.deepEqual(shape('Jumps down'), ['button', 'page']);
  // A group of toggles: one read, with the first member that is not on.
  assert.deepEqual(shape('Own B'), ['choice', 'own']);
  assert.deepEqual(shape('Page B'), ['choice', 'page']);
  for (const member of ['Own A', 'Own C', 'Page A', 'Page C']) {
    assert.equal(byName.has(member), false, member);
  }
  // Selects outside a form.
  assert.deepEqual(shape('Plain select'), ['select', 'none']);
  assert.deepEqual(shape('Live select'), ['select', 'page']);
  // A search field that filters a list.
  assert.deepEqual(shape('Search items'), ['search', 'page']);
  // Never used: a select in a form, a submit button in a form, a link.
  for (const name of ['Form select', 'Send', 'Read the billing guide']) {
    assert.equal(byName.has(name), false, name);
  }
  assert.equal(reads.length, 10);
});

test('a modal dialog a control opened is closed before the next control is used', {
  timeout: TEST_MS,
}, async (t) => {
  const reads = await withFixture('press-modal.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  const shapes = reads.map((read) => [read.name, read.kind, read.effect]);
  // Behind an open modal the page is inert: without the close, the search reads `none`.
  assert.deepEqual(shapes, [
    ['Open details', 'button', 'page'],
    ['After the dialog', 'button', 'own'],
    ['Filter rows', 'search', 'page'],
  ]);
});

test('a control is used with a real pointer, and a menu it opened is closed before the next', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('press-pointer.html', async (page, facts) => {
    const reads = await readsOf(page, facts);
    const menuHidden = await page.evaluate(() => document.getElementById('menu')?.hidden);
    return { reads, menuHidden };
  });
  if (seen === undefined) return t.skip(NO_BROWSER);
  // A Radix menu trigger opens on pointer down: a bare click event reads it as dead.
  assert.deepEqual(
    seen.reads.map((read) => [read.name, read.kind, read.effect]),
    [
      ['More actions', 'button', 'page'],
      ['Rename', 'button', 'own'],
    ],
  );
  assert.equal(seen.menuHidden, true);
});

test('the press pass gives nothing on a page with no control', { timeout: TEST_MS }, async (t) => {
  const used = await withFixture('text.html', pressPass);
  if (used === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(used, { press: [], pressLeft: null });
});

test('a control of the current page is not used; its neighbours are', {
  timeout: TEST_MS,
}, async (t) => {
  const reads = await withFixture('press-nav.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  const names = reads.map((read) => read.name);
  // aria-current="page" marks where the person is: pressing it changes nothing by design.
  assert.equal(names.includes('People'), false);
  // aria-current="false" marks no current page.
  assert.deepEqual(
    reads
      .filter((read) => read.name === 'Overview' || read.name === 'Reports')
      .map((read) => [read.name, read.kind, read.effect]),
    [
      ['Overview', 'button', 'page'],
      ['Reports', 'button', 'page'],
    ],
  );
});

test('a control the use before it disabled is not used', { timeout: TEST_MS }, async (t) => {
  const reads = await withFixture('press-nav.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(
    reads.filter(({ name }) => name.endsWith('page')).map(({ name, effect }) => [name, effect]),
    [['Last page', 'page']],
  );
});

test('a button that scrolls to a section is not dead when the one before it scrolled to the same place', {
  timeout: TEST_MS,
}, async (t) => {
  const reads = await withFixture('press-scroll.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  const effect = (name: string) => reads.find((read) => read.name === name)?.effect;
  assert.equal(effect('See pricing'), 'page');
  assert.equal(effect('Compare plans'), 'page');
});

test('a summary is used: opening its own details is own, a toggle that changes the page is page', {
  timeout: TEST_MS,
}, async (t) => {
  const reads = await withFixture('press-nav.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  const shape = (name: string) => {
    const read = reads.find((one) => one.name === name);
    return read === undefined ? undefined : [read.kind, read.effect];
  };
  assert.deepEqual(shape('Shipping'), ['button', 'own']);
  assert.deepEqual(shape('Returns'), ['button', 'page']);
});

test('a use that leaves the page ends the pass and tells how many controls it left unused', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('press-leave.html', async (page, facts) => ({
    used: await pressPass(page, facts),
    install: indexOf(facts, 'install'),
  }));
  if (seen === undefined) return t.skip(NO_BROWSER);
  // Install is first of five and sets location.href: the four after it are never used.
  assert.deepEqual(seen.used.pressLeft, { node: seen.install, name: 'Install', unused: 4 });
  const names = seen.used.press.map((read) => read.name);
  for (const name of ['Pricing', 'Docs', 'Blog', 'Contact']) {
    assert.equal(names.includes(name), false, name);
  }
});

test('a panel a use opened is covered when the next field paints over its middle', {
  timeout: TEST_MS,
}, async (t) => {
  const reads = await withFixture('press-covered.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  const coveredOf = (name: string) => reads.find((read) => read.name === name)?.covered;
  // Its field's z-index 0 makes a stacking context, so the field after it paints over the panel.
  assert.equal(coveredOf('Department'), true);
  // The same panel drawn on body is on top of every field.
  assert.equal(coveredOf('Country'), false);
  // A panel that lets the pointer through (one still coming in) is not hit where it is on top.
  assert.equal(coveredOf('City'), false);
});

test('a use that pulls text over text of another parent tells the new pair, and only that one', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('press-overlap.html', async (page, facts) => ({
    reads: await readsOf(page, facts),
    chip: indexOf(facts, 'chip-one'),
    other: indexOf(facts, 'chip-two'),
    line: indexOf(facts, 'line-one'),
  }));
  if (seen === undefined) return t.skip(NO_BROWSER);
  const overlapOf = (name: string) => seen.reads.find((read) => read.name === name)?.overlapping;
  const pairs = overlapOf('Pull up')?.map(([a, b]) => [a, b]);
  // Both floating chips are covered by the line; the pair that overlapped from the start is no news.
  assert.deepEqual(pairs, [
    [seen.chip, seen.line],
    [seen.other, seen.line],
  ]);
  // A colour change makes no new pair, and a pair already present is not told again.
  assert.deepEqual(overlapOf('Recolour'), []);
});

test('text a use moved out of a clipping box overlaps nothing', { timeout: TEST_MS }, async (t) => {
  const reads = await withFixture('press-overlap.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(reads.find((read) => read.name === 'Move slide')?.overlapping, []);
});

test('text that scrolling alone moved apart, or that a closed details no longer draws, is no new overlap', {
  timeout: TEST_MS,
}, async (t) => {
  const reads = await withFixture('press-layers.html', readsOf);
  if (reads === undefined) return t.skip(NO_BROWSER);
  // At 390 x 844, in page px. The first use closes the details, so all below it moves up by 20.
  // - `Shipping` closes the details: its text is drawn no more and keeps a box at 60..80, where the
  //   paragraph after the details now stands.
  // - `Save for later` (984..1014) scrolls the page to 170: the link of the sticky bar (170..210)
  //   stands over the paragraph at 180..200.
  // - `Pick one`, the last in a list 100 high, scrolls that list by 230: the rows scrolled out of its
  //   view keep boxes over the text above the list and over the button above that.
  assert.deepEqual(
    reads.map((read) => [read.name, read.effect, read.overlapping]),
    [
      ['Shipping', 'own', []],
      ['Save for later', 'own', []],
      ['Pick one', 'own', []],
    ],
  );
});

test('text behind a panel a use made full screen is no new overlap; text pulled over its own layer is', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('press-full.html', async (page, facts) => ({
    reads: await readsOf(page, facts),
    upper: indexOf(facts, 'upper'),
    lower: indexOf(facts, 'lower'),
  }));
  if (seen === undefined) return t.skip(NO_BROWSER);
  // At 390 x 844, in page px: heading 0..20, intro 20..40, upper 40..60, lower 60..80, `Pull up`
  // 80..110, then the panel: its text 110..130 and `Full screen` 130..160.
  // - `Pull up` moves the lower paragraph up by 20, to 40..60, onto the upper one.
  // - `Full screen` puts the panel's text at 0..20, over the heading, and its button at 20..50,
  //   over the paragraphs, all behind the opaque panel.
  assert.deepEqual(
    seen.reads.map((read) => [read.name, read.effect, read.overlapping]),
    [
      ['Pull up', 'page', [[seen.upper, seen.lower]]],
      ['Full screen', 'page', []],
    ],
  );
});

test('a dialog marked by its role is closed before the next use, so a later menu is not covered', {
  timeout: TEST_MS,
}, async (t) => {
  // Before the fix: the dialog was never counted, stayed open, and its wrapper covered the menu.
  const seen = await withFixture('press-dialog.html', async (page, facts) => {
    const reads = await readsOf(page, facts);
    const wrapHidden = await page.evaluate(() => document.getElementById('wrap')?.hidden);
    return { reads, wrapHidden };
  });
  if (seen === undefined) return t.skip(NO_BROWSER);
  assert.equal(seen.reads.find((read) => read.name === 'Open menu')?.covered, false);
  assert.equal(seen.wrapHidden, true);
});

test('an alert dialog marked by its role is closed before the next use, so a later menu is not covered', {
  timeout: TEST_MS,
}, async (t) => {
  // Before the fix: the alert dialog was never counted, stayed open, and its wrapper covered the menu.
  const seen = await withFixture('press-alertdialog.html', async (page, facts) => {
    const reads = await readsOf(page, facts);
    const wrapHidden = await page.evaluate(() => document.getElementById('wrap')?.hidden);
    return { reads, wrapHidden };
  });
  if (seen === undefined) return t.skip(NO_BROWSER);
  assert.equal(seen.reads.find((read) => read.name === 'Open menu')?.covered, false);
  assert.equal(seen.wrapHidden, true);
});
