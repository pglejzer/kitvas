// `trialKit`, the late unmarked rule: when the rounds end, a component none of whose variants drew,
// one of whose shown, clean variants has a page whose text holds the component's own words, is
// written `unmarked` and keeps the first such variant. React gives it no element of its own, and what
// it renders is on the page. The browser is a fake that draws from a table of codes; the package and
// its components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../src/compile/index.ts';
import type { DrawnExample } from '../../../../src/kit/ports/draw.ts';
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

// A part that passes its children on inside its name parent: React made text of it there, its mark
// lands nowhere. Its sibling, which draws, would give it one more place.
const RAIL = piece('Rail', 'Rail words');
const RAIL_STOP = piece('RailStop', 'Rail stop');
const RAIL_GATE = piece('RailGate', 'Rail gate');

const railDraw = ({ code }: Page): Partial<DrawnExample> => {
  if (!code.includes('<RailGate')) return {};
  return /<Rail[\s>]/.test(code)
    ? { tags: { Rail: 'div' }, rendered: { RailGate: '#text' } }
    : THREW;
};

test('a part React made something of in its own chain is drawn in its own variants only, then written unmarked with the first such one', async () => {
  const all = [RAIL, RAIL_STOP, RAIL_GATE];
  const project = npmProject(all);
  const { calls, draw } = drawing(railDraw);
  const report = await trial(project, describedOf(all), draw);
  // Round 0, the probe with no mark, then the button, the name chain and the button in it.
  const gate = ['RailGate.1'];
  assert.deepEqual(
    calls.map((call) => call.keys),
    [undefined, gate, gate, gate, gate],
  );
  assert.equal(flagged(project, 'RailGate'), true);
  assert.deepEqual(codesOf(project, 'RailGate'), ['<Rail><RailGate>Rail gate</RailGate></Rail>']);
  assert.deepEqual(report.open, []);
});

// The end round, once the rounds offer nothing: an open component whose first shown, clean variant's
// page holds a closed expander button is drawn once more with the mount opening it, and keeps that
// example, marked, when it lands.

/** `answer`, and the code of every page drawn with the mount opening it. */
function opening(answer: (page: Page) => Partial<DrawnExample>) {
  const opened: string[] = [];
  const browser = drawing((page) => {
    if (page.opens) opened.push(page.code);
    return answer(page);
  });
  return { opened, draw: browser.draw };
}

// A menu with its own trigger: its list throws outside it and is not rendered inside it while closed.
const FOLD = piece('FoldMenu', 'Fold menu');
const FOLD_LIST = piece('FoldMenuList', 'Fold menu list');

const foldDraw = ({ code, opens }: Page): Partial<DrawnExample> => {
  if (!/<FoldMenu[\s>]/.test(code)) return code.includes('<FoldMenuList') ? THREW : {};
  if (opens) return {};
  return { tags: { FoldMenu: 'div' }, expands: true };
};

test('a part of a menu with its own trigger keeps its first clean variant, marked to be opened by the mount, when it lands opened', async () => {
  const project = npmProject([FOLD, FOLD_LIST]);
  const { opened, draw } = opening(foldDraw);
  const report = await trial(project, describedOf([FOLD, FOLD_LIST]), draw);
  const [kept] = examplesOf(project, 'FoldMenuList');
  assert.equal(kept?.opens, true);
  assert.equal(kept?.code.includes('<FoldMenu>') && kept.code.includes('<FoldMenuList'), true);
  // The menu itself drew closed: it costs no page and keeps its example as it is.
  assert.deepEqual(opened, [kept?.code]);
  assert.equal(examplesOf(project, 'FoldMenu')[0]?.opens, undefined);
  assert.deepEqual(report.open, []);
});

// A picker's popover: alone it warns; holding a button it makes that button its closed trigger and
// renders nothing of its own.
const PEEK_CARD = piece('PeekCard', 'Peek card');

const peekDraw = ({ code, opens }: Page): Partial<DrawnExample> => {
  if (!code.includes('<PeekCard')) return {};
  if (!code.includes('<button')) return { clean: false, tags: {} };
  return opens ? {} : { tags: {}, expands: true };
};

test('a popover whose button variant shows a closed trigger keeps that variant, marked to be opened by the mount', async () => {
  const project = npmProject([PEEK_CARD]);
  const { opened, draw } = opening(peekDraw);
  const report = await trial(project, describedOf([PEEK_CARD]), draw);
  const code = '<PeekCard><button type="button">Peek card</button></PeekCard>';
  assert.deepEqual(
    examplesOf(project, 'PeekCard').map((one) => [one.code, one.opens]),
    [[code, true]],
  );
  assert.deepEqual(opened, [code]);
  assert.equal(flagged(project, 'PeekCard'), undefined);
  assert.deepEqual(report.open, []);
});

test('with no closed expander button on its page nothing is drawn opened, and the component stays open', async () => {
  const project = npmProject([SHADE]);
  const { opened, draw } = opening(shadeDraw);
  const report = await trial(project, describedOf([SHADE]), draw);
  assert.deepEqual(opened, []);
  assert.equal(examplesOf(project, 'ShadePortal')[0]?.opens, undefined);
  assert.deepEqual(report.open, ['ShadePortal']);
});

// The end round draws through the same session: what is done on a page goes by its key, and the
// kept example says when the server renderer draws it.

// It renders nothing and listens for a key.
const KEY_WATCH = piece('KeyWatch', 'Key watch');

test('a component that only listens is drawn once more with its listeners fired, and counts as drawn when one ran', async () => {
  const project = npmProject([KEY_WATCH]);
  let fired = 0;
  const browser = drawing(({ act }) => {
    if (act?.fire === true) fired += 1;
    return {
      tags: {},
      content: false,
      rendered: { KeyWatch: '' },
      hosts: { KeyWatch: [] },
      effects: {
        KeyWatch: act?.fire === true ? ['listens:keydown', 'fired:keydown'] : ['listens:keydown'],
      },
    };
  });
  const report = await trial(project, describedOf([KEY_WATCH]), browser.draw);
  assert.equal(fired, 1);
  assert.deepEqual(report.open, []);
  assert.equal(report.drawn, 1);
});

// It renders its script in server markup alone, and nothing in the browser.
const MODE_SCRIPT = piece('ModeScript', 'Mode script');

test('a component that renders only on the server keeps its example marked for the server renderer, when that markup changes the page', async () => {
  const project = npmProject([MODE_SCRIPT]);
  const browser = drawing(({ server }) => ({
    tags: {},
    content: false,
    rendered: { ModeScript: '' },
    hosts: { ModeScript: server ? ['script'] : [] },
    effects: server ? { ModeScript: ['html@data-mode'] } : {},
  }));
  const report = await trial(project, describedOf([MODE_SCRIPT]), browser.draw);
  assert.deepEqual(
    examplesOf(project, 'ModeScript').map((one) => [one.code, one.server]),
    [['<ModeScript>Mode script</ModeScript>', true]],
  );
  assert.deepEqual(report.open, []);
});

// Failed while only React's word told that a table part stands outside a table: it says none for a
// caption, and HTML dropped the tag of the original.
test('a table caption that draws alone is still shown in its table', async () => {
  const caption = piece('GridCaption', 'Grid caption');
  const kit = [caption, piece('GridTable', '')];
  const project = npmProject(kit);
  const draw = ({ code }: Page): Partial<DrawnExample> => ({
    tags: {
      ...(code.includes('<GridTable') ? { GridTable: 'table' } : {}),
      ...(code.includes('<GridCaption') ? { GridCaption: 'caption' } : {}),
    },
  });
  await trial(project, describedOf(kit), drawing(draw).draw);
  assert.deepEqual(codesOf(project, 'GridCaption'), [
    '<GridTable><GridCaption>Grid caption</GridCaption></GridTable>',
  ]);
});

// Failed while it counted as drawn once a try of it was clean: outside an `svg` it has no size.
test('a part of a drawing that is clean alone is still shown in an `svg`', async () => {
  const kit = [piece('Cell', '')];
  const project = npmProject(kit);
  await trial(project, describedOf(kit), drawing(() => ({ tags: { Cell: 'g' } })).draw);
  assert.deepEqual(codesOf(project, 'Cell'), ['<svg><Cell></Cell></svg>']);
});

// Failed while only the last context read was asked for: a Vue component reads each of its own
// before its render, which threw on the first, and nothing gives the last.
test('a part that read several contexts before it threw stands in what gives one of them', async () => {
  const kit = [piece('Rail', 'Rail'), piece('Fold', 'Fold')];
  const project = npmProject(kit);
  const draw = ({ code }: Page): Partial<DrawnExample> => {
    if (code.includes('<Rail')) {
      const tags = code.includes('<Fold') ? { Rail: 'ul', Fold: 'li' } : { Rail: 'ul' };
      return { tags, provides: { Rail: [1] } };
    }
    return {
      shown: false,
      errors: ['Nothing to read.'],
      missing: [1, 2],
      misses: { Fold: [1, 2] },
    };
  };
  await trial(project, describedOf(kit), drawing(draw).draw);
  assert.deepEqual(codesOf(project, 'Fold'), ['<Rail><Fold>Fold</Fold></Rail>']);
});
