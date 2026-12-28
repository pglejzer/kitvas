// What runs in a package's page and in its copy's, on a form with a field named `children`: there
// the field answers `form.children`. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  standRoots,
  swapIn,
} from '../../../../src/checks/adapters/layers/playwright-measure-page.ts';
import {
  noteOutside,
  OUTSIDE_MARKS,
  opensOutside,
} from '../../../../src/checks/adapters/reference/playwright-outside.ts';
import { standFixed } from '../../../../src/checks/adapters/reference/playwright-walk-page.ts';
import { closeBrowser, openBrowser, withFixture } from '../facts/fixture-page.ts';
import { NO_BROWSER } from '../site.ts';

before(openBrowser);
after(closeBrowser);

// Each of them failed with "is not iterable": the input answered for the form's children.
test('a form with a field named children is walked like any other element', {
  timeout: 120_000,
}, async (t) => {
  const read = await withFixture('reveal.html', async (page) => {
    await page.setContent(
      `<div id="root"></div>
      <form><input name="children"><p hidden>Menu</p></form>`,
    );
    await page.evaluate(noteOutside, { own: '#root', ...OUTSIDE_MARKS });
    await page.evaluate(() => {
      document.querySelector('p')?.removeAttribute('hidden');
    });
    const opened = await page.evaluate(opensOutside);

    // A form with no box of its own gives the roots inside it.
    const root = '<form style="display:contents"><input name="children"></form>';
    await page.setContent(`<div id="root">${root}</div>`);
    await page.evaluate(standRoots);
    await page.evaluate(standFixed, { within: '#root > *', id: 'fixed' });

    // The path of a scrolled element goes through the form.
    await page.setContent(
      `<div id="root"><form><input name="children">
        <div id="pane" style="height:20px;overflow:auto"><p style="height:90px">Long</p></div>
      </form></div>`,
    );
    await page.evaluate(() => {
      document.getElementById('pane')?.scrollTo(0, 30);
    });
    await page.evaluate(swapIn, '<p>Kept</p>');
    return { opened, swapped: await page.locator('#root').innerHTML() };
  });
  if (read === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(read, { opened: true, swapped: '<p>Kept</p>' });
});
