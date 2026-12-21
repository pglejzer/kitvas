// The invariant of a rework: a page's own markup passes the protected list proposed from it. The
// page is `responsive.html` of the fixture site (read its README), surveyed at both widths in a real
// browser. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { proposeProtected } from '../../../../src/checks/app/propose-protected.ts';
import { heldItems, type Surveyed, surveyVisit } from '../../../../src/checks/app/start-rework.ts';
import { protectedFindings } from '../../../../src/checks/domain/rework/rework.ts';
import type { BrowserSession, SurveyReport } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, openSession, refusing, type Site, serveSite } from '../site.ts';

const TEST_MS = 120_000;
const WINDOWS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

let session: BrowserSession | undefined;
let site: Site;

before(async () => {
  site = await serveSite();
  session = await openSession();
});

after(async () => {
  await session?.close();
  await site.close();
});

/** The page at both widths, or undefined when there is no browser to survey with. */
async function surveyBoth(): Promise<Surveyed[] | undefined> {
  const open = session;
  if (open?.survey === undefined) return undefined;
  const surveyed: Surveyed[] = [];
  for (const { width, height } of WINDOWS) {
    const report: SurveyReport = await open.survey({
      url: `${site.origin}/responsive.html`,
      width,
      height,
      shot: join(tempDir('kitvas-invariant-'), `${width}.png`),
      policy: refusing(),
    });
    assert.equal(report.state, 'surveyed', JSON.stringify(report));
    if (report.state === 'surveyed') surveyed.push({ width, report });
  }
  return surveyed;
}

test('the list proposed from a page holds that page: no item missing at any width, none unfound', {
  timeout: TEST_MS,
}, async (t) => {
  const surveyed = await surveyBoth();
  if (surveyed === undefined) return t.skip(NO_BROWSER);
  const { items, unfound } = proposeProtected({ items: heldItems(surveyed) });
  assert.deepEqual(unfound, []);
  // Each width's own search field and main action are asked for at that width only.
  const widthsOf = (find: string): number[] | undefined =>
    items.find((item) => item.find === find)?.widths;
  assert.deepEqual(widthsOf('Search products'), [390]);
  assert.deepEqual(widthsOf('Search among millions of products'), [1280]);
  assert.deepEqual(widthsOf('Start free trial'), [1280]);
  // The logo is an svg with no name of its own: the link around it names it. The header links
  // sit in a row with no box of its own, and show.
  assert.equal(items.find((item) => item.id === 'brand')?.find, 'Go to the home page');
  assert.deepEqual(
    items.filter((item) => item.id.startsWith('nav-')).map((item) => item.find),
    ['Go to the home page', 'Pricing', 'Docs'],
  );
  const visits = surveyed.map(({ width, report }) => surveyVisit(report.facts, width));
  assert.deepEqual(protectedFindings(items, visits), []);
});
