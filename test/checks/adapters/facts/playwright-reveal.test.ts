// The `reveal` pass in a real browser (KB-318): what a person finds behind the page's openers. The
// page is test/fixtures/checks/reveal.html (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { revealPass, shownLines } from '../../../../src/checks/adapters/facts/playwright-reveal.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;

before(openBrowser);
after(closeBrowser);

test('a line the page drew from the start is never revealed, whatever closes over it', {
  timeout: TEST_MS,
}, async (t) => {
  const revealed = await withFixture('reveal-lingering.html', (page) => revealPass(page));
  if (revealed === undefined) return t.skip(NO_BROWSER);
  assert.ok(revealed.includes('Popup text'), revealed.join(' | '));
  assert.ok(revealed.includes('Second line'), revealed.join(' | '));
  assert.ok(!revealed.includes('Drawn from the start'), revealed.join(' | '));
});

// Failed with "element.children is not iterable" on the input, and found neither paragraph with
// the select: on a form, a field named `children` answers `element.children`.
test('the lines of a form with a field named children are all read', {
  timeout: TEST_MS,
}, async (t) => {
  const fields = ['<input name="children">', '<select name="children"><option>0</option></select>'];
  const read = await withFixture('reveal.html', async (page) => {
    const lines: string[][] = [];
    for (const field of fields) {
      await page.setContent(`<form><p>Adults</p>${field}<p>Rooms</p></form>`);
      lines.push(await page.evaluate(shownLines));
    }
    return lines;
  });
  if (read === undefined) return t.skip(NO_BROWSER);
  for (const lines of read) {
    assert.ok(lines.includes('Adults') && lines.includes('Rooms'), lines.join(' | '));
  }
});

test('the reveal pass reads what a menu, a disclosure and a details show, and closes them again', {
  timeout: TEST_MS,
}, async (t) => {
  const read = await withFixture('reveal.html', async (page) => {
    const revealed = await revealPass(page);
    const after = await page.evaluate(() => ({
      menu: document.getElementById('menu')?.getAttribute('aria-expanded'),
      list: document.getElementById('menu-list') !== null,
      toggle: document.getElementById('toggle')?.getAttribute('aria-expanded'),
      faq: document.getElementById('faq')?.hasAttribute('open'),
      plain: document.getElementById('plain')?.textContent,
    }));
    return { revealed, after };
  });
  if (read === undefined) return t.skip(NO_BROWSER);
  // Each link on its own, also where two side by side make one line, and a sentence with its bold word.
  for (const line of ['Features', 'GitHub', 'Pricing', 'Yes, it is free.']) {
    assert.ok(read.revealed.includes(line), line);
  }
  // What was shown before is not revealed, and a control that opens nothing is never pressed.
  assert.ok(!read.revealed.includes('Always here'));
  // Text the page never draws is not read through a container that holds it.
  assert.ok(
    read.revealed.every((line) => !line.includes('Never shown')),
    read.revealed.join(' | '),
  );
  assert.deepEqual(read.after, {
    menu: 'false',
    list: false,
    toggle: 'false',
    faq: false,
    plain: 'Plain',
  });
});
