// The measure of one page for `original` of `kit verify`, with a fake browser whose page never
// answers: the measure gives up at its limit instead of holding the run for good.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import {
  MEASURE_TIMEOUT_MS,
  measurePage,
} from '../../../../src/checks/adapters/layers/playwright-measure.ts';

type PlaywrightBrowser = import('playwright-core').Browser;

test('a page that never answers fails its measure at the limit, and its context is closed', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let closed = 0;
    const browser = {
      newContext: async () => ({
        route: async () => undefined,
        newPage: () => new Promise(() => undefined),
        close: async () => {
          closed += 1;
        },
      }),
    } as unknown as PlaywrightBrowser;
    let report: unknown;
    const measured = measurePage(browser, {
      page: 'C:/nowhere/index.html',
      search: '?example=Tiny.1',
      width: 1280,
      height: 800,
      shot: 'C:/nowhere/Tiny.1.png',
      controls: 4,
    }).then((answer) => {
      report = answer;
    });
    // The context is made before the limit starts.
    await new Promise((done) => setImmediate(done));
    mock.timers.tick(MEASURE_TIMEOUT_MS - 1);
    await new Promise((done) => setImmediate(done));
    assert.equal(report, undefined);
    mock.timers.tick(1);
    await measured;
    assert.deepEqual(report, {
      state: 'failed',
      error: `the page did not answer within ${MEASURE_TIMEOUT_MS / 1000} s`,
    });
    assert.equal(closed, 1);
  } finally {
    mock.timers.reset();
  }
});
