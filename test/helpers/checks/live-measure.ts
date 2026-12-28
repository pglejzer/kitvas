// The measure of the real browser on pages a test writes, as the step `original` measures an
// original. Needs Chrome, Edge or Chromium; a test skips when none starts.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession, Measure, MeasureReport } from '../../../src/checks/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../tmp.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

export type Measured = Extract<MeasureReport, { state: 'measured' }>;

/** Runs `body` with a session of the real browser; skips when the machine has none. */
export async function inSession(
  t: TestContext,
  body: (session: BrowserSession) => Promise<void>,
): Promise<void> {
  let session: BrowserSession;
  try {
    session = await browser.open();
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip('no browser on this machine');
      return;
    }
    throw error;
  }
  try {
    await body(session);
  } finally {
    await session.close();
  }
}

/** A page as an original is drawn, with no build: a sheet, and a body that holds `#root`. */
export function writePage(file: string, css: string, body: string): string {
  const html = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8"><style>',
    css,
    '</style></head><body>',
    body,
    '</body></html>',
  ];
  writeFileSync(file, html.join('\n'));
  return file;
}

/**
 * One page measured as the step measures an original: no query, at 1280 px, four controls;
 * `states` are those a run kept of it, when it kept any; `clicks` the controls a copy is clicked on;
 * `heard` what is visited besides the controls.
 */
export async function measureOf(
  session: BrowserSession,
  page: string,
  states?: Measure['states'],
  clicks?: Measure['clicks'],
  heard?: Measure['heard'],
): Promise<Measured> {
  assert.ok(session.measure, 'this session measures');
  const report = await session.measure({
    page,
    search: '',
    width: 1280,
    height: 900,
    shot: page.replace(/\.html$/, '.png'),
    controls: 4,
    ...(states === undefined ? {} : { states }),
    ...(clicks === undefined ? {} : { clicks }),
    ...(heard === undefined ? {} : { heard }),
  });
  if (report.state === 'empty') assert.fail('the page draws nothing');
  if (report.state === 'failed') assert.fail(report.error);
  return report;
}
