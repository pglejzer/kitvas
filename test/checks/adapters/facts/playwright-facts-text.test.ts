// What the facts walk reads of text, fixed bars and scrolling rows in a real browser: the lines of
// a text with inline chips, the word a line break cuts, where a sticky bar sits and whether a row
// shows its scrollbar. The pages are test/fixtures/checks/chips.html, broken-word.html,
// sticky-gap.html and scroll-row.html (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { measureFacts } from '../../../../src/checks/adapters/facts/playwright-facts.ts';
import type { FactNode, PageFacts } from '../../../../src/checks/domain/page/facts.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;

before(openBrowser);
after(closeBrowser);

function find(facts: PageFacts, id: string): FactNode {
  const found = facts.nodes.find((node) => node.domId === id);
  assert.ok(found, `no node #${id}`);
  return found;
}

function textOf(facts: PageFacts, id: string): NonNullable<FactNode['text']> {
  const text = find(facts, id).text;
  assert.ok(text, `#${id} is a text block`);
  return text;
}

test('a paragraph whose words are mostly chips and fills two lines reads as two lines of a real length', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('chips.html', async (_page, read) => read);
  if (facts === undefined) return t.skip(NO_BROWSER);
  const text = textOf(facts, 'wide');
  assert.equal(text.lines, 2);
  assert.ok(text.longest >= 30, `longest ${text.longest}`);
});

test('a paragraph with chips squeezed into a narrow column still reads as a narrow column', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('chips.html', async (_page, read) => read);
  if (facts === undefined) return t.skip(NO_BROWSER);
  const text = textOf(facts, 'squeezed');
  assert.ok(text.lines >= 3, `lines ${text.lines}`);
  assert.ok(text.longest < 25, `longest ${text.longest}`);
});

test('a word the line break cuts is named with a bar at the break', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('broken-word.html', async (_page, read) => read);
  if (facts === undefined) return t.skip(NO_BROWSER);
  const broken = textOf(facts, 'cut').broken;
  assert.ok(broken !== null, 'the word is cut');
  assert.equal(broken.split('|').length, 2);
  assert.equal(broken.replace('|', ''), 'kitvascomposeextension');
  assert.ok(!broken.startsWith('|') && !broken.endsWith('|'));
});

test('a line that ends at a hyphen or at a space cuts no word', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('broken-word.html', async (_page, read) => read);
  if (facts === undefined) return t.skip(NO_BROWSER);
  assert.equal(textOf(facts, 'hyphen').broken, null);
  assert.equal(textOf(facts, 'plain').broken, null);
});

test('a line break separates words in a text block and in the name of a link', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('broken-word.html', async (page) => {
    await page.setContent(
      `<!doctype html><body id="root">
        <p id="bare">Foo<br>Bar</p>
        <p id="bold"><b>Foo</b><br>Bar</p>
        <a id="link" href="/a">Free delivery<br>Details</a>
      </body>`,
    );
    return measureFacts(page);
  });
  if (facts === undefined) return t.skip(NO_BROWSER);
  for (const id of ['bare', 'bold']) {
    assert.equal(textOf(facts, id).whole, 'Foo Bar', id);
    assert.equal(textOf(facts, id).sample, 'Foo Bar', id);
  }
  const action = find(facts, 'link').action;
  assert.deepEqual(
    [action?.name, action?.text],
    ['Free delivery Details', 'Free delivery Details'],
  );
});

test('a row that scrolls with its scrollbar shown says by how much, a hidden scrollbar says nothing', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('scroll-row.html', async (_page, read) => read);
  if (facts === undefined) return t.skip(NO_BROWSER);
  assert.equal(find(facts, 'bar').scrollbarOver, 100);
  assert.equal(find(facts, 'thin-none').scrollbarOver, null);
  assert.equal(find(facts, 'webkit-none').scrollbarOver, null);
});

test('a sticky bar is read with its top edge in the viewport', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await withFixture('sticky-gap.html', async (_page, read) => read);
  if (facts === undefined) return t.skip(NO_BROWSER);
  const bars = facts.fixed.map((bar) => ({
    id: facts.nodes[bar.node]?.domId,
    height: Math.round(bar.height),
    top: Math.round(bar.top),
  }));
  assert.deepEqual(bars, [
    { id: 'site', height: 57, top: 0 },
    { id: 'toolbar', height: 40, top: 76 },
  ]);
});
