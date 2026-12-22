// The visits of a rework ask for each section's crop; a screen draft's visits do not. Both ask for
// the Insert pane's small picture of each section.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { type BrowserInput, type BrowserRules, browserChecks } from '../../../src/checks/index.ts';
import { fakeBrowser, t } from '../../helpers/draft/checks.ts';

const DIR = join('drafts', 'shop', 'v1');
const NO_RULES: BrowserRules = { visit: [], states: [], deep: [], deepWidth: [] };

const input = (over: Partial<BrowserInput> = {}): BrowserInput => ({
  versionDir: DIR,
  states: ['empty', 'filled'],
  ids: [],
  sources: [],
  catalog: [],
  deep: false,
  screen: null,
  baseline: 'filled',
  defaultState: 'filled',
  pages: 1,
  t,
  ...over,
});

test('a rework crops its sections at both main widths, in the default state only', async () => {
  const fake = fakeBrowser();
  await browserChecks(fake.browser, input({ kind: 'rework' }), NO_RULES);
  const asked = fake.visits.filter((one) => one.sections !== undefined);
  assert.deepEqual(
    asked.map((one) => [one.state, one.width, one.sections]),
    [
      ['filled', 390, join(DIR, 'build', 'shots', 'sections')],
      ['filled', 1280, join(DIR, 'build', 'shots', 'sections')],
    ],
  );
});

test('a screen and a rework ask for the section pictures once, a craft board never', async () => {
  for (const kind of ['screen', 'rework', 'craft'] as const) {
    const fake = fakeBrowser();
    await browserChecks(fake.browser, input({ kind }), NO_RULES);
    const asked = fake.visits.filter((one) => one.cards !== undefined);
    assert.deepEqual(
      asked.map((one) => [one.state, one.width, one.cards]),
      kind === 'craft' ? [] : [['filled', 1280, join(DIR, 'build', 'shots', 'cards')]],
      kind,
    );
  }
});

test('a screen draft asks for no crop', async () => {
  const fake = fakeBrowser();
  await browserChecks(fake.browser, input(), NO_RULES);
  assert.equal(
    fake.visits.some((one) => one.sections !== undefined),
    false,
  );
});
