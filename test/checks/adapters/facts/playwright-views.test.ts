// The `views` pass in a real browser: each link whose click the page handles itself opens a view
// whose facts are read again; a click the page leaves to the browser is stopped. The pages are
// test/fixtures/checks/views*.html (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { measureFacts } from '../../../../src/checks/adapters/facts/playwright-facts.ts';
import { viewsPass } from '../../../../src/checks/adapters/facts/playwright-views.ts';
import { type PageFacts, VIEW_CAP } from '../../../../src/checks/domain/page/facts.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, type Page, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;
const LAPTOP = 1280;

before(openBrowser);
after(closeBrowser);

/** The views the pass opened, and what the page did meanwhile: its requests, address and tabs. */
async function follow(page: Page) {
  const start = page.url();
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  const opened = await viewsPass(page, () => measureFacts(page));
  return { opened, asked, start, url: page.url(), pages: page.context().pages().length };
}

/** A text block of the facts reads this, whole. */
const shows = (facts: PageFacts | undefined, text: string): boolean =>
  facts?.nodes.some((node) => node.text?.whole === text) === true;

test('a link the page handles opens a view, with its name and the facts read after it', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('views.html', follow, LAPTOP);
  if (seen === undefined) return t.skip(NO_BROWSER);
  const { views, left } = seen.opened;
  assert.deepEqual(
    views.map((view) => view.name),
    ['Security', 'Billing'],
  );
  assert.ok(shows(views[0]?.facts, 'Security settings'));
  assert.ok(shows(views[1]?.facts, 'Billing and plans'));
  // Each view's facts are read after its own link, not after the last one.
  assert.equal(shows(views[0]?.facts, 'Billing and plans'), false);
  assert.equal(left, 0);
});

test('a link the page leaves to the browser is stopped: no view, the page is never left, no tab opens', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('views.html', follow, LAPTOP);
  if (seen === undefined) return t.skip(NO_BROWSER);
  const names = seen.opened.views.map((view) => view.name);
  for (const name of ['Example site', 'Opens a tab', 'Other page']) {
    assert.equal(names.includes(name), false, name);
  }
  assert.equal(seen.url, seen.start);
  assert.equal(seen.pages, 1);
  assert.deepEqual(
    seen.asked.filter((url) => url.startsWith('https://example.com')),
    [],
  );
});

test('a link the page handles opens a view when the press is stopped on its way or its answer hidden', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('views-kept.html', follow, LAPTOP);
  if (seen === undefined) return t.skip(NO_BROWSER);
  const { views } = seen.opened;
  assert.deepEqual(
    views.map((view) => view.name),
    ['Plans', 'Support', 'Contact'],
  );
  assert.ok(shows(views[0]?.facts, 'Plans and prices'));
  assert.ok(shows(views[1]?.facts, 'Help and support'));
  assert.ok(shows(views[2]?.facts, 'Contact us'));
});

test('the cap holds: of 200 links the page handles, twelve open views and the rest are counted', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('views-cap.html', follow, LAPTOP);
  if (seen === undefined) return t.skip(NO_BROWSER);
  const { views, left } = seen.opened;
  assert.equal(VIEW_CAP, 12);
  assert.deepEqual(
    views.map((view) => view.name),
    Array.from({ length: VIEW_CAP }, (_, at) => `Article ${at + 1}`),
  );
  assert.ok(shows(views[VIEW_CAP - 1]?.facts, 'Article 12 in full'));
  assert.equal(left, 200 - VIEW_CAP);
  // The two links before them, to another site and to a new tab, were stopped.
  assert.equal(seen.url, seen.start);
  assert.equal(seen.pages, 1);
  assert.deepEqual(
    seen.asked.filter((url) => url.startsWith('https://example.com')),
    [],
  );
});
