// `InspectReport.counts`: the spacing, radii, shadows and sizes of type of what `#root` draws, counted by value,
// and only when `Inspect.counts` is asked. The pages are written here. Skips when this machine has
// no browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession, InspectReport } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

const PAGE = `<!doctype html><html><head><style>
.card { padding: 8px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); font-size: 14px; }
.outside { padding: 40px; border-radius: 20px; font-size: 30px; }
</style></head><body>
<div class="outside">outside</div>
<div id="root"><div class="card">one</div><div class="card">two</div></div>
</body></html>`;

/** The report of the page; undefined with no browser. */
async function reportOf(asked: boolean): Promise<InspectReport | undefined> {
  const look = session?.inspect?.bind(session);
  if (look === undefined) return undefined;
  const page = join(tempDir('kitvas-inspect-'), 'page.html');
  writeFileSync(page, PAGE);
  return look({
    page,
    search: '?example=Card.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
    ...(asked ? { counts: true } : {}),
  });
}

test('the values under #root are counted by use, and nothing outside it', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await reportOf(true);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(report.counts.spacing, [{ value: '8px', count: 2 }]);
  assert.deepEqual(report.counts.radii, [{ value: '6px', count: 2 }]);
  assert.equal(report.counts.shadows.length, 1);
  assert.equal(report.counts.shadows[0]?.count, 2);
  assert.deepEqual(report.counts.sizes, [{ value: '14px', count: 2 }]);
});

test('nothing is counted unless it is asked', { timeout: TEST_MS }, async (t) => {
  const report = await reportOf(false);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(report.counts, { spacing: [], radii: [], shadows: [], sizes: [] });
});
