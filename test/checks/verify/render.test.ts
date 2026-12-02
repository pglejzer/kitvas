// The step `render` and the kit's fonts: the first family of each font token is asked on the page
// of the first example (`Inspect.fonts`), and a family the page cannot draw is an issue of the
// token that names it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseExamples } from '../../../src/checks/app/verify/example-parse.ts';
import { renderStep } from '../../../src/checks/app/verify/render.ts';
import type { InspectReport } from '../../../src/checks/index.ts';
import type { FlatToken } from '../../../src/kit/index.ts';
import { ACME_CATALOG, acmeLoaded, catalog, fakeBundler, fakeInspector } from './support.ts';

const PAGE = catalog().path;

const family = (name: string, value: string | string[]): FlatToken => ({
  path: ['font', name],
  type: 'fontFamily',
  value,
});

/** `render` over two shown examples with these tokens; the first page answers `fonts`. */
async function render(tokens: FlatToken[], fonts: InspectReport['fonts']) {
  const { kit } = acmeLoaded();
  const bundler = fakeBundler();
  const inspector = fakeInspector({ '?example=Button.1': { fonts } });
  const result = await renderStep({
    build: catalog({ shown: ['Button.1', 'Button.2'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(bundler, kit),
    reported: new Set(),
    inspect: inspector.inspect,
    bundler,
    forwards: [],
    tokens,
    limit: 1,
  });
  return { result, asked: inspector.asked };
}

test('a font family the page cannot draw is a render issue', async () => {
  const { result, asked } = await render(
    [
      family('plain', ['Invented Sans']),
      family('brand', ['Invented Sans', 'serif']),
      family('body', ['Inter', 'sans-serif']),
      { path: ['font', 'weightBold'], type: 'fontWeight', value: 700 },
    ],
    { 'Invented Sans': false, Inter: true },
  );
  // Each family is asked once, on the first page only: the fonts are the page's, not an example's.
  assert.deepEqual(asked, [
    {
      page: PAGE,
      search: '?example=Button.1',
      width: 1280,
      height: 800,
      vars: [],
      fonts: ['Invented Sans', 'Inter'],
    },
    { page: PAGE, search: '?example=Button.2', width: 1280, height: 800, vars: [], fonts: [] },
  ]);
  // One issue for each token whose family does not draw.
  assert.deepEqual(result, {
    state: 'failed',
    issues: [
      {
        step: 'render',
        path: 'tokens.font.plain',
        key: 'kitIssue.fontMissing',
        params: { family: 'Invented Sans', token: 'font.plain' },
      },
      {
        step: 'render',
        path: 'tokens.font.brand',
        key: 'kitIssue.fontMissing',
        params: { family: 'Invented Sans', token: 'font.brand' },
      },
    ],
  });
});

test('a generic family is never one', async () => {
  // A stack that starts with a generic family is asked by that family alone; the families after
  // the first are never asked, though the second here would not draw.
  const { result, asked } = await render(
    [
      family('code', 'monospace'),
      family('ui', ['system-ui', 'Invented Sans']),
      family('body', ['Inter', 'sans-serif']),
    ],
    { monospace: true, 'system-ui': true, Inter: true },
  );
  assert.deepEqual(asked[0]?.fonts, ['monospace', 'system-ui', 'Inter']);
  assert.deepEqual(result, { state: 'passed', issues: [] });
});
