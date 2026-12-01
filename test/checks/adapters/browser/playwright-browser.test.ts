// A visit in a real browser, as `playwright-browser.ts` reads it: axe's own reason for a contrast
// it could not decide, focus guards among axe's nodes, the usage read after the page's controls
// were used, and the uses that run only when the visit asks for them. The pages are in
// test/fixtures/checks/ (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { PageFacts } from '../../../../src/checks/domain/page/facts.ts';
import type { PageReport } from '../../../../src/checks/domain/page/page.ts';
import type { BrowserSession, Pass } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const PAGES = join(PLUGIN_ROOT, 'test', 'fixtures', 'checks');

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** One visit of a fixture page at 1280 × 900, where the uses run; undefined without a browser. */
async function visit(file: string, passes: Pass[] = []): Promise<PageReport | undefined> {
  if (session === undefined) return undefined;
  return session.visit({
    page: join(PAGES, file),
    state: 'filled',
    width: 1280,
    height: 900,
    screenshot: null,
    card: null,
    passes,
    options: {},
  });
}

function factsOf(report: PageReport): PageFacts {
  assert.ok(report.facts, `no facts: ${JSON.stringify(report.pageErrors)}`);
  return report.facts;
}

/** The walk's index of the node with this id attribute. */
function indexOf(facts: PageFacts, id: string): number {
  const index = facts.nodes.findIndex((node) => node.domId === id);
  assert.notEqual(index, -1, `no node #${id}`);
  return index;
}

test('the unsure read keeps axe reason: a symbol on a flat ground, text over a gradient', {
  timeout: TEST_MS,
}, async (t) => {
  const symbols = await visit('axe-read.html');
  if (symbols === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(symbols);
  const reasons = new Map(symbols.contrastUnsure.map((entry) => [entry.node, entry.reason]));
  // axe does not measure "←" and "→": its reason is the symbol, not the ground.
  assert.equal(reasons.get(indexOf(facts, 'back')), 'nonBmp');
  assert.equal(reasons.get(indexOf(facts, 'next')), 'nonBmp');
  const gradient = await visit('unsure.html');
  assert.deepEqual(
    gradient?.contrastUnsure.map((entry) => entry.reason),
    ['bgGradient'],
  );
});

test('a focus guard among axe nodes is marked; a real control in a hidden region is not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('axe-read.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const hidden = report.violations.find((violation) => violation.id === 'aria-hidden-focus');
  assert.ok(hidden, 'axe reports aria-hidden-focus');
  const guards = Object.fromEntries(hidden.nodes.map((node) => [node.element ?? '', node.guard]));
  assert.deepEqual(guards, {
    // Empty, aria-hidden, a tabindex and no box: one inline with no width, one fixed at 1 × 1.
    'sections/Toolbar:i': true,
    'sections/Tabs:i': true,
    // aria-hidden over a button with a label and a box.
    'sections/Panel:div': false,
  });
});

test('the usage is read after the uses: a component only a control shows is in it', {
  timeout: TEST_MS,
}, async (t) => {
  const used = await visit('usage.html', ['press']);
  if (used === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(used.usage.map((record) => record.id).sort(), [
    'sections/Hero:Card',
    'sections/Hero:Drawer',
  ]);
  // With nothing used the drawer is never drawn.
  const still = await visit('usage.html');
  assert.deepEqual(
    still?.usage.map((record) => record.id),
    ['sections/Hero:Card'],
  );
});

test('a use that leaves the page keeps the usage read before it', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('press-leave.html', ['press', 'forms', 'views']);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(factsOf(report).pressLeft?.name, 'Install');
  // The page it went to has no usage at all: it must not stand for the draft's.
  assert.deepEqual(
    report.usage.map((record) => record.id),
    ['sections/Top:Button'],
  );
});

test('the forms and views passes run only when the visit asks, and say what their caps left out', {
  timeout: TEST_MS,
}, async (t) => {
  const forms = await visit('forms-cap.html', ['forms']);
  if (forms === undefined) return t.skip(NO_BROWSER);
  assert.equal(factsOf(forms).refused.length, 5);
  assert.deepEqual(forms.leftOut, { forms: 1, views: 0 });
  const unasked = await visit('forms-cap.html');
  assert.ok(unasked);
  assert.deepEqual(factsOf(unasked).refused, []);
  assert.deepEqual(unasked.leftOut, { forms: 0, views: 0 });
  const views = await visit('views.html', ['views']);
  assert.deepEqual(
    views?.views.map((view) => view.name),
    ['Security', 'Billing'],
  );
  assert.deepEqual(views?.leftOut, { forms: 0, views: 0 });
  const plain = await visit('views.html');
  assert.deepEqual(plain?.views, []);
});
