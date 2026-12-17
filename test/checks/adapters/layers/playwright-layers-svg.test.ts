// The layer walk's `svgMax` in a real browser: an inline svg longer than the hand-off's limit comes
// back whole when the visit asks for more, and as null when it asks for the limit. Skips without a
// browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { LAYER_SVG_MAX } from '../../../../src/checks/domain/page/layers.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const PAGE = join(PLUGIN_ROOT, 'test', 'fixtures', 'layers', 'long-svg.html');

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** The markup of the page's svg as the walk hands it back, or undefined without a browser. */
async function svgAt(svgMax: number): Promise<string | null | undefined> {
  if (session === undefined) return undefined;
  assert.ok(session.layers, 'the real browser walks layers');
  const report = await session.layers({
    page: PAGE,
    state: 'filled',
    width: 390,
    height: 844,
    svgMax,
  });
  if (report.state === 'failed') assert.fail(`the walk failed: ${report.error}`);
  const node = report.facts.nodes.find((layer) => layer.kind === 'svg');
  assert.ok(node, 'the page draws one svg layer');
  return node.svg;
}

test('markup over the limit comes back whole when the visit asks for more', {
  timeout: TEST_MS,
}, async (t) => {
  const markup = await svgAt(Number.MAX_SAFE_INTEGER);
  if (markup === undefined) return t.skip(NO_BROWSER);
  assert.ok(markup !== null && markup.length > LAYER_SVG_MAX, 'longer than the hand-off limit');
  assert.match(markup, /^<svg[^>]*xmlns=/);
  assert.match(markup, /<\/svg>$/);
});

test('the same markup is null at the hand-off limit', { timeout: TEST_MS }, async (t) => {
  const markup = await svgAt(LAYER_SVG_MAX);
  if (markup === undefined) return t.skip(NO_BROWSER);
  assert.equal(markup, null);
});
