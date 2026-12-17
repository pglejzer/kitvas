// The `forms` pass in a real browser: each form filled as its fields ask, nothing sent, and the
// browser asked which fields it refuses. The pages are test/fixtures/checks/forms*.html (read its
// README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { formsPass } from '../../../../src/checks/adapters/facts/playwright-forms.ts';
import { FORM_CAP } from '../../../../src/checks/domain/page/facts.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;
/** The fields of the first form of forms.html, by their labels. */
const REGISTER = [
  'Date of birth',
  'Start date',
  'Arrival',
  'Currency code',
  'Email',
  'Invite code',
];

before(openBrowser);
after(closeBrowser);

test('a field whose pattern refuses the format its placeholder shows is refused; a matching one is not', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('forms.html', async (page, facts) => ({
    filled: await formsPass(page),
    birth: facts.nodes.findIndex((node) => node.domId === 'birth'),
  }));
  if (seen === undefined) return t.skip(NO_BROWSER);
  // "Start date" shows mm/dd/yyyy, which its pattern takes; "Arrival" shows a month by its name, and
  // "Currency code" and "Email" show no format, so nothing says what a person would type: they are
  // left empty, and never refused.
  assert.deepEqual(
    seen.filled.refused.filter((one) => REGISTER.includes(one.name)),
    [{ node: seen.birth, name: 'Date of birth', constraint: 'pattern' }],
  );
  assert.equal(seen.filled.left, 0);
});

test('nothing is sent, no key is pressed, no field hears a thing, and every field keeps its value', {
  timeout: TEST_MS,
}, async (t) => {
  const seen = await withFixture('forms.html', async (page) => {
    await formsPass(page);
    return page.evaluate(() => ({
      heard: (window as unknown as { heard: string[] }).heard,
      values: Array.from(document.querySelectorAll('input'), (input) => [input.id, input.value]),
    }));
  });
  if (seen === undefined) return t.skip(NO_BROWSER);
  // A submit, an Enter in "Invite code" (which sends its form) or text typed into the search
  // (which fetches) would each show up here.
  assert.deepEqual(seen.heard, []);
  assert.deepEqual(seen.values, [
    ['birth', ''],
    ['start', ''],
    ['arrival', ''],
    ['currency', ''],
    ['email', ''],
    ['code', ''],
    ['find', ''],
    ['password', 'secret1'],
    ['avatar', ''],
  ]);
});

test('password, file and search fields are left alone, though the browser would refuse each', {
  timeout: TEST_MS,
}, async (t) => {
  const filled = await withFixture('forms.html', (page) => formsPass(page));
  if (filled === undefined) return t.skip(NO_BROWSER);
  // The search and the picture are required and empty; the password does not match its pattern.
  const names = filled.refused.map((one) => one.name);
  for (const name of ['Find a team', 'Password', 'Picture']) {
    assert.equal(names.includes(name), false, name);
  }
});

test('the cap holds: of six forms five are filled, and the one left out is counted', {
  timeout: TEST_MS,
}, async (t) => {
  const filled = await withFixture('forms-cap.html', (page) => formsPass(page));
  if (filled === undefined) return t.skip(NO_BROWSER);
  assert.equal(FORM_CAP, 5);
  assert.deepEqual(
    filled.refused.map((one) => [one.name, one.constraint]),
    [1, 2, 3, 4, 5].map((at) => [`Date ${at}`, 'pattern']),
  );
  assert.equal(filled.left, 1);
});
