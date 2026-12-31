import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  type BrowserInput,
  type BrowserRules,
  browserChecks,
  otherPairs,
  otherValues,
} from '../../../src/checks/index.ts';
import type { DraftOption } from '../../../src/shared/index.ts';
import { fakeBrowser, t } from '../../helpers/draft/checks.ts';

const DIR = join('drafts', 'shop', 'v1');
const NO_RULES: BrowserRules = { visit: [], states: [], deep: [], deepWidth: [] };

const COLUMNS: DraftOption = {
  id: 'columns',
  label: 'Columns',
  default: '3',
  values: [
    { id: '2', label: '2' },
    { id: '3', label: '3' },
    { id: '4', label: '4' },
  ],
};
const THEME: DraftOption = {
  id: 'theme',
  label: 'Theme',
  default: 'light',
  values: [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
  ],
};

const DENSITY: DraftOption = {
  id: 'density',
  label: 'Density',
  default: 'cosy',
  values: [
    { id: 'cosy', label: 'Cosy' },
    { id: 'tight', label: 'Tight' },
  ],
};

const input = (over: Partial<BrowserInput> = {}): BrowserInput => ({
  versionDir: DIR,
  states: ['filled', 'empty'],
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

test('the other values are every value but the default, in the options order', () => {
  assert.deepEqual(otherValues([COLUMNS, THEME]), [
    { id: 'columns', value: '2' },
    { id: 'columns', value: '4' },
    { id: 'theme', value: 'dark' },
  ]);
  assert.deepEqual(otherValues([]), []);
});

test('a version without options makes the visits it always made', async () => {
  const fake = fakeBrowser();
  const result = await browserChecks(fake.browser, input(), NO_RULES);
  assert.equal(fake.visits.length, 12);
  assert.ok(fake.visits.every((visit) => Object.keys(visit.options).length === 0));
  assert.deepEqual(result.optionShots, []);
});

test('the pairs are each other value of one option with each of a later option, never within one', () => {
  assert.deepEqual(otherPairs([COLUMNS, THEME]), [
    [
      { id: 'columns', value: '2' },
      { id: 'theme', value: 'dark' },
    ],
    [
      { id: 'columns', value: '4' },
      { id: 'theme', value: 'dark' },
    ],
  ]);
  assert.deepEqual(otherPairs([COLUMNS]), []);
  assert.deepEqual(otherPairs([]), []);
  const three = otherPairs([COLUMNS, THEME, DENSITY]).map((pair) =>
    pair.map((other) => `${other.id}=${other.value}`).join(' '),
  );
  assert.deepEqual(three, [
    'columns=2 theme=dark',
    'columns=2 density=tight',
    'columns=4 theme=dark',
    'columns=4 density=tight',
    'theme=dark density=tight',
  ]);
});

test('two options of two values add the four single visits, then the pair, at both main widths', async () => {
  const two: DraftOption = { ...COLUMNS, values: COLUMNS.values.slice(0, 2), default: '2' };
  const options: DraftOption[] = [two, THEME];
  const fake = fakeBrowser();
  const result = await browserChecks(fake.browser, input({ options }), NO_RULES);
  const added = fake.visits.slice(12);
  assert.equal(fake.visits.length, 12 + 6);
  assert.deepEqual(
    added.map((visit) => [visit.state, visit.width, visit.options, visit.passes.length > 0]),
    [
      ['filled', 390, { columns: '3' }, true],
      ['filled', 1280, { columns: '3' }, true],
      ['filled', 390, { theme: 'dark' }, true],
      ['filled', 1280, { theme: 'dark' }, true],
      ['filled', 390, { columns: '3', theme: 'dark' }, true],
      ['filled', 1280, { columns: '3', theme: 'dark' }, true],
    ],
  );
  assert.equal(added[2]?.screenshot, join(DIR, 'build', 'shots', 'filled-390.theme-dark.png'));
  assert.equal(
    added[4]?.screenshot,
    join(DIR, 'build', 'shots', 'filled-390.columns-3.theme-dark.png'),
  );
  // The pair has no default shot to be held against: only the single values are option shots.
  assert.deepEqual(
    result.optionShots.map((shot) => shot.file),
    [
      'build/shots/filled-390.columns-3.png',
      'build/shots/filled-1280.columns-3.png',
      'build/shots/filled-390.theme-dark.png',
      'build/shots/filled-1280.theme-dark.png',
    ],
  );
  assert.equal(result.optionShots[0]?.base, 'build/shots/filled-390.png');
  // The shots of the states stay the states'.
  assert.equal(result.shots.length, 12);
});

test('a finding seen only with columns=2 carries that option; one seen by default carries none', async () => {
  const fake = fakeBrowser((visit) => ({
    pageErrors: [...(visit.options.columns === '2' ? ['only two columns'] : []), 'everywhere'],
  }));
  const result = await browserChecks(
    fake.browser,
    input({ states: ['filled'], options: [COLUMNS] }),
    NO_RULES,
  );
  const only = result.findings.filter((finding) =>
    JSON.stringify(finding.message.params).includes('only two columns'),
  );
  assert.ok(only.length > 0);
  assert.ok(only.every((finding) => finding.options?.[0]?.id === 'columns'));
  assert.ok(only.every((finding) => finding.options?.[0]?.value === '2'));
  const everywhere = result.findings.filter((finding) =>
    JSON.stringify(finding.message.params).includes('everywhere'),
  );
  const byDefault = everywhere.filter((finding) => (finding.options ?? []).length === 0);
  assert.ok(byDefault.length > 0);
  // The same finding of a value comes tagged too: the merge makes it the default one.
  assert.ok(everywhere.some((finding) => finding.options?.[0]?.value === '2'));
});

test('a finding seen only with two values on together carries both options', async () => {
  const fake = fakeBrowser((visit) => ({
    pageErrors:
      visit.options.columns === '2' && visit.options.theme === 'dark' ? ['only the pair'] : [],
  }));
  const result = await browserChecks(
    fake.browser,
    input({ states: ['filled'], options: [COLUMNS, THEME] }),
    NO_RULES,
  );
  const only = result.findings.filter((finding) =>
    JSON.stringify(finding.message.params).includes('only the pair'),
  );
  assert.ok(only.length > 0);
  assert.ok(
    only.every(
      (finding) =>
        finding.options?.length === 2 &&
        finding.options[0]?.id === 'columns' &&
        finding.options[0]?.value === '2' &&
        finding.options[1]?.id === 'theme' &&
        finding.options[1]?.value === 'dark',
    ),
  );
});
