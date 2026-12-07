// In-page links followed in a real browser, on test/fixtures/checks/anchors.html opened from disk as
// a draft's page is. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

// Failed while the visit read only what the page drew at load: a target its hash draws was not found.
test('a link whose target is not drawn is followed: a target its hash draws is found, one never drawn is not', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const report = await session.visit({
    page: join(PLUGIN_ROOT, 'test', 'fixtures', 'checks', 'anchors.html'),
    state: 'filled',
    width: 390,
    height: 844,
    screenshot: null,
    card: null,
    passes: [],
    options: {},
  });
  const facts = report.facts;
  assert.ok(facts, `no facts: ${JSON.stringify(report.pageErrors)}`);
  // The visit's own facts are the page at load: the links were followed in a page of their own.
  assert.equal(
    facts.nodes.some((node) => node.domId === 'release-2'),
    false,
  );
  assert.deepEqual(facts.followed, ['release-2']);
});
