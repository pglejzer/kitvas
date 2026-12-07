// The ground a focus ring is read against, in a real browser. The page is
// test/fixtures/checks/focus-ground.html. Browser tests skip when there is no browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { PageFacts } from '../../../../src/checks/domain/page/facts.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const PAGE = join(PLUGIN_ROOT, 'test', 'fixtures', 'checks', 'focus-ground.html');

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

async function walk(): Promise<PageFacts | undefined> {
  if (session === undefined) return undefined;
  const report = await session.visit({
    page: PAGE,
    state: 'filled',
    width: 390,
    height: 844,
    screenshot: null,
    card: null,
    passes: ['focus'],
    options: {},
  });
  assert.ok(report.facts, `no facts: ${JSON.stringify(report.pageErrors)}`);
  return report.facts;
}

/** The ground each stop's ring was read against, by the button's id attribute. */
function grounds(facts: PageFacts): Record<string, string | null> {
  return Object.fromEntries(
    facts.focus.map((stop) => [facts.nodes[stop.node]?.domId ?? '', stop.ringGround]),
  );
}

test('the ground beside a ring is never a tooltip the focus opened', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await walk();
  if (facts === undefined) return t.skip(NO_BROWSER);
  const read = grounds(facts);
  assert.equal(read['tip-js'], '#ffffffff');
  assert.equal(read['tip-css'], '#ffffffff');
});

test('a button in a dark bar has the bar as the ground of its ring', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await walk();
  if (facts === undefined) return t.skip(NO_BROWSER);
  assert.equal(grounds(facts).bar, '#25292eff');
});

test('a ring drawn inside the box is read against the control, one outside against the panel', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await walk();
  if (facts === undefined) return t.skip(NO_BROWSER);
  const read = grounds(facts);
  assert.equal(read.inside, '#d0d7deff');
  assert.equal(read.outside, '#1f2328ff');
});

test('a ring drawn inside the box over a light inset rim is read against the rim, not the fill', {
  timeout: TEST_MS,
}, async (t) => {
  const facts = await walk();
  if (facts === undefined) return t.skip(NO_BROWSER);
  assert.equal(grounds(facts).rimmed, '#ffffffff');
});
