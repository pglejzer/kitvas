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
  const { lines } = revealed;
  assert.ok(lines.includes('Popup text'), lines.join(' | '));
  assert.ok(lines.includes('Second line'), lines.join(' | '));
  assert.ok(!lines.includes('Drawn from the start'), lines.join(' | '));
});

test('an opener made anew after the walk is pressed, and links are read by name', {
  timeout: TEST_MS,
}, async (t) => {
  const revealed = await withFixture('reveal-swap.html', async (page) => {
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForSelector('#bar[data-made="again"]');
    return revealPass(page);
  });
  if (revealed === undefined) return t.skip(NO_BROWSER);
  const names = ['Shop', 'Your account', 'Summer sale', 'Basket', 'Free delivery Details'];
  for (const line of names) {
    assert.ok(revealed.actions.includes(line), `${line}: ${revealed.actions.join(' | ')}`);
  }
});

// KB-391: something opens inside a block, so the block's whole text is a line that was not there.
test('the sentence of a block in which something opened is no name of a control', {
  timeout: TEST_MS,
}, async (t) => {
  const revealed = await withFixture('reveal.html', async (page) => {
    await page.evaluate(() => {
      document.body.innerHTML =
        '<section><p>Books about the world</p>' +
        '<button type="button" aria-expanded="false">Buy in the app</button></section>';
      const button = document.querySelector('button');
      button?.addEventListener('click', () => {
        button.insertAdjacentHTML('afterend', '<p>Use the code APP1</p>');
      });
    });
    return revealPass(page);
  });
  if (revealed === undefined) return t.skip(NO_BROWSER);
  const sentence = 'Books about the world Buy in the app Use the code APP1';
  assert.ok(revealed.lines.includes(sentence), revealed.lines.join(' | '));
  assert.ok(!revealed.actions.includes(sentence), revealed.actions.join(' | '));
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
      lines.push((await page.evaluate(shownLines)).lines);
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
    assert.ok(read.revealed.lines.includes(line), line);
  }
  // What was shown before is not revealed, and a control that opens nothing is never pressed.
  assert.ok(!read.revealed.lines.includes('Always here'));
  // Text the page never draws is not read through a container that holds it.
  assert.ok(
    read.revealed.lines.every((line) => !line.includes('Never shown')),
    read.revealed.lines.join(' | '),
  );
  assert.deepEqual(read.after, {
    menu: 'false',
    list: false,
    toggle: 'false',
    faq: false,
    plain: 'Plain',
  });
});
