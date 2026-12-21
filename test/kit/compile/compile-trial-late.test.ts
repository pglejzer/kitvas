// `trialKit`, the late unmarked rule: when the rounds end, a component none of whose variants drew,
// one of whose shown, clean variants has a page whose text holds the component's own words, is
// written `unmarked` and keeps the first such variant. React gives it no element of its own, and what
// it renders is on the page. The browser is a fake that draws from a table of codes; the package and
// its components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../src/compile/index.ts';
import type { DrawnExample } from '../../../src/kit/ports/draw.ts';
import {
  describedOf,
  drawing,
  examplesOf,
  kitOf,
  npmProject,
  type Page,
  piece,
  THREW,
  trial,
} from './trial-fixtures.ts';

/** The words a page shows for `code`: its text between the tags, spaces collapsed. */
const wordsOf = (code: string): string =>
  code
    .replace(/<[^>]*>/g, () => ' ')
    .replace(/\s+/g, () => ' ')
    .trim();

const flagged = (project: string, name: string) =>
  kitOf(project).components.find((one) => one.name === name)?.unmarked;

const codesOf = (project: string, name: string): string[] =>
  examplesOf(project, name).map((each) => each.code);

// A wrapper that passes its children on and has no element of its own: its mark lands nowhere, and
// alone, holding two empty spans, it shows nothing.
const RELAY = piece('RelayGroup', '<span /><span />');

const relayDraw = ({ code }: Page): Partial<DrawnExample> => {
  if (!code.includes('<RelayGroup')) return {};
  const text = wordsOf(code);
  return { tags: {}, content: text !== '', text };
};

test('a wrapper that passes its children on, whose button variant shows its words with no mark, is written unmarked with that variant', async () => {
  const project = npmProject([RELAY]);
  const report = await trial(project, describedOf([RELAY]), drawing(relayDraw).draw);
  assert.equal(flagged(project, 'RelayGroup'), true);
  assert.deepEqual(codesOf(project, 'RelayGroup'), [
    '<RelayGroup><button type="button">Relay group</button></RelayGroup>',
  ]);
  assert.deepEqual(report.open, []);
  assert.equal(report.drawn, 1);
});

// A trigger that renders only its one element child: alone, with words for children, it throws;
// holding a button it draws the button, and its mark lands nowhere.
const TRIGGER = piece('OpenTrigger', 'Open trigger');

const triggerDraw = ({ code }: Page): Partial<DrawnExample> => {
  if (!code.includes('<OpenTrigger')) return {};
  return code.includes('<button') ? { tags: {}, text: wordsOf(code) } : THREW;
};

test('a trigger that renders only its element child, whose alone throws, is written unmarked with its button variant', async () => {
  const project = npmProject([TRIGGER]);
  const report = await trial(project, describedOf([TRIGGER]), drawing(triggerDraw).draw);
  assert.equal(flagged(project, 'OpenTrigger'), true);
  assert.deepEqual(codesOf(project, 'OpenTrigger'), [
    '<OpenTrigger><button type="button">Open trigger</button></OpenTrigger>',
  ]);
  assert.deepEqual(report.open, []);
});

// A closed portal: alone it shows nothing; holding a button the page shows a box and other words
// (a close label), never its own words, which stay hidden while it is closed.
const SHADE = piece('ShadePortal', 'Shade portal');

const shadeDraw = ({ code }: Page): Partial<DrawnExample> => {
  if (!code.includes('<ShadePortal')) return {};
  return code.includes('<button')
    ? { tags: {}, content: true, text: 'Close' }
    : { tags: {}, content: false, text: '' };
};

test('a closed portal whose own words are hidden stays open and marked, though its page shows a box and other words', async () => {
  const project = npmProject([SHADE]);
  const report = await trial(project, describedOf([SHADE]), drawing(shadeDraw).draw);
  assert.equal(flagged(project, 'ShadePortal'), undefined);
  assert.deepEqual(report.open, ['ShadePortal']);
});

// Its words count only as whole words: Tip's page shows them only inside a longer word, Peek
// trigger's beside punctuation. Both throw alone and draw their button with no mark.
const TIP = piece('Tip', 'Tip');
const PEEK = piece('PeekTrigger', 'Peek trigger');

const wordDraw = ({ code }: Page): Partial<DrawnExample> => {
  const own = ['Tip', 'PeekTrigger'].find((name) => code.includes(`<${name}`));
  if (own === undefined) return {};
  if (!code.includes('<button')) return THREW;
  return { tags: {}, text: own === 'Tip' ? 'Tipping over' : '(Peek trigger), open.' };
};

test('words count only as whole words: one shown only inside a longer word stays open, one beside punctuation is written unmarked', async () => {
  const project = npmProject([TIP, PEEK]);
  const report = await trial(project, describedOf([TIP, PEEK]), drawing(wordDraw).draw);
  assert.equal(flagged(project, 'Tip'), undefined);
  assert.equal(flagged(project, 'PeekTrigger'), true);
  assert.deepEqual(report.open, ['Tip']);
});

// A part shown in its parent's whole, whose mark never lands; alone with no mark it draws, so the
// probe writes it unmarked. Its first drawing with content is the chained one of round 0.
const PANE_WHOLE = {
  title: 'Default',
  code: '<Pane><PaneItem>Pane item</PaneItem></Pane>',
  imports: ['Pane', 'PaneItem'],
};
const PANE: DescribedComponent = {
  ...piece('Pane', 'Pane words'),
  parts: ['PaneItem'],
  example: PANE_WHOLE,
};
const PANE_ITEM: DescribedComponent = { ...piece('PaneItem', 'Pane item'), example: PANE_WHOLE };

const paneDraw = ({ code }: Page): Partial<DrawnExample> => {
  if (!code.includes('<PaneItem')) return {};
  return { tags: /<Pane[\s>]/.test(code) ? { Pane: 'div' } : {}, text: wordsOf(code) };
};

test('a component the unmarked probe writes keeps the example it keeps today, its chained one', async () => {
  const project = npmProject([PANE, PANE_ITEM]);
  const report = await trial(project, describedOf([PANE, PANE_ITEM]), drawing(paneDraw).draw);
  assert.equal(flagged(project, 'PaneItem'), true);
  assert.deepEqual(codesOf(project, 'PaneItem'), ['<Pane><PaneItem>Pane item</PaneItem></Pane>']);
  assert.deepEqual(report.open, []);
});

// A trigger whose button variant shows its words with no mark, and whose mark lands once its name
// parent holds the button: the rule runs only when the rounds end, so the landed variant wins.
const HINT = piece('Hint', 'Hint words');
const HINT_TRIGGER = piece('HintTrigger', 'Hint trigger');

const hintDraw = ({ code }: Page): Partial<DrawnExample> => {
  if (!code.includes('<HintTrigger')) return {};
  if (!code.includes('<button')) return THREW;
  return /<Hint[\s>]/.test(code) ? { text: wordsOf(code) } : { tags: {}, text: wordsOf(code) };
};

test('a variant where the mark lands, found in a later round, wins over the late unmarked rule', async () => {
  const project = npmProject([HINT, HINT_TRIGGER]);
  const report = await trial(project, describedOf([HINT, HINT_TRIGGER]), drawing(hintDraw).draw);
  assert.equal(flagged(project, 'HintTrigger'), undefined);
  assert.deepEqual(codesOf(project, 'HintTrigger'), [
    '<Hint><HintTrigger><button type="button">Hint trigger</button></HintTrigger></Hint>',
  ]);
  assert.deepEqual(report.open, []);
});
