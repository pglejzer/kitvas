// `Inspect.matches` and `Inspect.painted`: the selectors that match something on the page, and the
// elements that still paint a colour in its role, the images and the text of low contrast; nothing
// unless asked. The page is written here. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type {
  BrowserSession,
  Inspect,
  InspectReport,
} from '../../../../src/checks/ports/browser.ts';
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

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const PAGE = `<!doctype html><html><head><style>
body { background: #000; }
.card { background: white; border: 0 solid #abcdef; width: 200px; height: 40px; }
.knob { display: block; background: #fff; width: 10px; height: 10px; }
.dot::before { content: ''; display: block; width: 4px; height: 4px; background: #fff; }
.edge { border-top: 1px solid #abcdef; }
.themed { --acme-surface: #FFF; }
.faint { color: #999; background: #aaa; }
.gone { display: none; background: #fff; }
</style></head><body><div id="root">
<div class="card"><span class="knob"></span></div>
<div class="dot"></div>
<div class="edge"></div>
<div class="themed"><div></div></div>
<div class="gone"></div>
<img src="${PIXEL}" width="10" height="10" alt="">
<p class="faint">Faint words</p>
</div></body></html>`;

/** The report of the page; undefined with no browser. */
async function reportOf(
  asked: Pick<Inspect, 'matches' | 'painted'>,
): Promise<InspectReport | undefined> {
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
    ...asked,
  });
}

test('what still paints an asked colour in its role, the images and the faint text are told', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await reportOf({
    matches: ['.card', '.none', ':root', '<bad'],
    painted: [
      { color: '#ffffff', role: 'ground', except: '.knob' },
      { color: '#abcdef', role: 'line' },
      { color: '#ffffff', role: '--acme-surface' },
      { color: '#ffffff', role: 'text' },
    ],
  });
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(report.matched, ['.card']);
  assert.deepEqual(report.stays, [
    { color: '#ffffff', role: 'ground', element: 'div.card' },
    { color: '#ffffff', role: 'ground', element: 'div.dot::before' },
    { color: '#abcdef', role: 'line', element: 'div.edge' },
    { color: '#ffffff', role: '--acme-surface', element: 'div.themed' },
  ]);
  assert.equal(report.images, 1);
  assert.equal(report.lowContrast.length, 1);
  const [faint] = report.lowContrast;
  assert.equal(faint?.element, 'p.faint');
  assert.equal(faint?.text, 'Faint words');
  assert.ok(faint !== undefined && faint.ratio > 1 && faint.ratio < 2);
});

test('nothing of it is read unless it is asked', { timeout: TEST_MS }, async (t) => {
  const report = await reportOf({});
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(
    [report.matched, report.stays, report.images, report.lowContrast],
    [[], [], 0, []],
  );
});
