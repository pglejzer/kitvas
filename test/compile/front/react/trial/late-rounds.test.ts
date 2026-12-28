// The late rounds: an open part stands in SVG, in a parent with data, in a parent's own prop or in a
// plain table, one whose prop may be a function gets it, a component kept with no box is given what it does not
// require, and one that drew only the words it was given holds an element instead. Every name is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import {
  boxRound,
  elementRound,
  partRound,
} from '../../../../../src/compile/domain/front/react/trial/late-rounds.ts';
import type {
  Drawing,
  Trial,
  Variant,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  lateUnmarked,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { SRC_SAMPLE } from '../../../../../src/compile/domain/front/react/values.ts';
import {
  CLEAN,
  drawing,
  drawn,
  ex,
  NO_MARKS,
  THREW,
  unit,
  withButton,
} from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** Each component's example drawn once, as `draws` says of its name. */
const first = (kit: DescribedComponent[], draws: Record<string, Drawing>): Trial =>
  drawn(
    new Map(),
    new Map(
      kit.map((c): [string, Variant[]] => [
        c.name,
        [{ example: c.alone ?? ex('', []), chain: [] }],
      ]),
    ),
    (name) => draws[name] ?? CLEAN,
  );

const codesOf = (round: Map<string, Variant[]>, name: string): string[] =>
  (round.get(name) ?? []).map((one) => one.example.code);

/** The component made only text, and its mark landed nowhere. */
const textOf = (name: string): Drawing =>
  drawing({
    shown: true,
    clean: true,
    tags: NO_MARKS,
    content: true,
    rendered: { [name]: '#text' },
  });

test('a component that drew only the words it was given is drawn holding an element, and keeps that example when it draws (Fade, Scope)', () => {
  const kit = [
    unit('Fade'),
    unit('Scope', {
      opening: '<Scope name="name">',
      alone: ex('<Scope name="name">Scope</Scope>', ['Scope']),
    }),
    unit('Card'),
  ];
  const trial = first(kit, { Fade: textOf('Fade'), Scope: textOf('Scope') });
  const unmarked = new Set(['Fade', 'Scope']);
  const round = elementRound(kit, trial, unmarked);
  // The one that drew an element costs no page.
  assert.deepEqual([...round.keys()], ['Fade', 'Scope']);
  assert.deepEqual(codesOf(round, 'Fade'), ['<Fade />', withButton('Fade')]);
  const scope = withButton('Scope', '<Scope name="name">');
  assert.deepEqual(codesOf(round, 'Scope'), ['<Scope />', scope]);

  // One draws the element, the other makes text of whatever it is given.
  const after = drawn(trial, round, (name, { example }) =>
    name === 'Fade' && example.code !== '<Fade />'
      ? drawing({ ...textOf(name), rendered: { [name]: 'button' } })
      : textOf(name),
  );
  const kept = chosenExamples(kit, after, unmarked);
  assert.equal(kept.get('Fade')?.code, withButton('Fade'));
  assert.equal(kept.get('Scope')?.code, '<Scope name="name">Scope</Scope>');
  // Nothing is asked twice.
  assert.equal(elementRound(kit, after, unmarked).size, 0);
});

// Failed as the words alone, or a button in their place: what it draws by itself was never shown.
test('a component that puts what it holds in place of what it draws itself is kept holding nothing (DayField, Hint)', () => {
  const kit = [unit('DayField'), unit('Hint'), unit('Page')];
  const trial = first(kit, { DayField: textOf('DayField'), Hint: textOf('Hint') });
  trial.set('Hint', [
    {
      example: ex('<Page><Hint open>Hint</Hint></Page>', ['Page', 'Hint']),
      chain: ['Page'],
      drawing: textOf('Hint'),
    },
  ]);
  const unmarked = new Set(['DayField', 'Hint']);
  const round = elementRound(kit, trial, unmarked);
  assert.deepEqual(codesOf(round, 'DayField'), ['<DayField />', withButton('DayField')]);
  const held = `<Page>${withButton('Hint', '<Hint open>')}</Page>`;
  assert.deepEqual(codesOf(round, 'Hint'), ['<Page><Hint /></Page>', held]);

  // The field draws an input by itself, the hint an empty box.
  const after = drawn(trial, round, (name, { example }) => {
    const alone = !example.code.includes('<button');
    const made = { ...textOf(name), rendered: { [name]: alone ? 'div' : 'button' } };
    return drawing({ ...made, blank: alone && name === 'Hint' ? ['Hint'] : [] });
  });
  const kept = chosenExamples(kit, after, unmarked);
  assert.equal(kept.get('DayField')?.code, '<DayField />');
  assert.equal(kept.get('Hint')?.code, held);
});

test('the element stands in the chain the words drew in; a component that takes no element, or holds its parts, stays as it is (Rail, Label, Group)', () => {
  const kit = [
    unit('Rail'),
    unit('RailGate'),
    unit('Label', { opening: null }),
    unit('Group', { alone: ex('<Group><Item>Item</Item></Group>', ['Group', 'Item']) }),
  ];
  const trial = first(kit, { Label: textOf('Label'), Group: textOf('Group') });
  trial.set('RailGate', [
    {
      example: ex('<Rail><RailGate>Rail gate</RailGate></Rail>', ['Rail', 'RailGate']),
      chain: ['Rail'],
      drawing: textOf('RailGate'),
    },
  ]);
  const unmarked = new Set(['RailGate', 'Label', 'Group']);
  const round = elementRound(kit, trial, unmarked);
  assert.deepEqual([...round.keys()], ['RailGate']);
  assert.deepEqual(
    round.get('RailGate')?.map((one) => one.chain),
    [['Rail'], ['Rail']],
  );
  assert.deepEqual(codesOf(round, 'RailGate'), [
    '<Rail><RailGate /></Rail>',
    `<Rail>${withButton('RailGate')}</Rail>`,
  ]);
});

/** The page shows an element of this tag that the component made, which spoils it: it stands in the wrong place. */
const misplaced = (name: string, tag: string): Drawing =>
  drawing({ shown: true, tags: { [name]: tag }, drawn: [] });

test('an open part that is an element of SVG stands in an svg with its numbers above nothing (ChartCell, Slice)', () => {
  const kit = [
    unit('ChartCell', {
      props: [
        { name: 'x', type: 'number', required: true },
        { name: 'width', type: 'number', required: true },
      ],
      alone: ex('<ChartCell x={0} width={0}>Chart cell</ChartCell>', ['ChartCell']),
    }),
    unit('Slice', { props: [{ name: 'value', type: 'number' }] }),
  ];
  const trial = first(kit, {
    ChartCell: misplaced('ChartCell', 'g'),
    Slice: misplaced('Slice', 'path'),
  });
  const round = partRound(kit, trial, NOTHING);
  assert.deepEqual(codesOf(round, 'ChartCell'), [
    '<svg><ChartCell x={50} width={50}>Chart cell</ChartCell></svg>',
    '<svg><ChartCell x={0} width={0}>Chart cell</ChartCell></svg>',
  ]);
  assert.deepEqual(codesOf(round, 'Slice'), [
    '<svg><Slice value={50}>Slice</Slice></svg>',
    '<svg><Slice>Slice</Slice></svg>',
  ]);
  const after = drawn(trial, round, () => CLEAN);
  assert.equal(
    chosenExamples(kit, after, NOTHING).get('Slice')?.code,
    '<svg><Slice value={50}>Slice</Slice></svg>',
  );
});

// Failed while the plain levels came only where no component draws one: a table that draws its rows
// from data shows no part it is given, and each part was tried in it alone.
test('an open part of a table stands in a table of plain elements, one that takes no text around a cell (SheetCell, SheetRow, SheetHead)', () => {
  const kit = [unit('Sheet'), unit('SheetCell'), unit('SheetRow'), unit('SheetHead')];
  const trial = first(kit, {
    Sheet: drawing({
      shown: true,
      clean: true,
      tags: { Sheet: 'div' },
      inner: { Sheet: ['table', 'tbody', 'td', 'thead', 'tr'] },
    }),
    SheetCell: misplaced('SheetCell', 'td'),
    SheetRow: misplaced('SheetRow', 'tr'),
    SheetHead: misplaced('SheetHead', 'thead'),
  });
  const round = partRound(kit, trial, NOTHING);
  const cell = '<table><tbody><tr><SheetCell>Sheet cell</SheetCell></tr></tbody></table>';
  const row = '<table><tbody><SheetRow><td>Sheet row</td></SheetRow></tbody></table>';
  assert.deepEqual(codesOf(round, 'SheetCell'), [cell]);
  assert.deepEqual(codesOf(round, 'SheetRow'), [row]);
  assert.deepEqual(codesOf(round, 'SheetHead'), [
    '<table><SheetHead><tr><td>Sheet head</td></tr></SheetHead></table>',
  ]);
  assert.deepEqual(round.get('SheetRow')?.[0]?.chain, []);
  assert.deepEqual(round.get('SheetRow')?.[0]?.example.imports, ['SheetRow']);
  const kept = chosenExamples(
    kit,
    drawn(trial, round, () => CLEAN),
    NOTHING,
  );
  assert.equal(kept.get('SheetCell')?.code, cell);
  assert.equal(kept.get('SheetRow')?.code, row);
});

const GRID_FULL =
  '<Grid sortBy={["Sort by"]} items={["Items"]} columns={[makeColumn({ id: "id" })]} top={() => makeTop()}>';
const GRID = unit('Grid', {
  props: [
    { name: 'sortBy', type: 'array' },
    { name: 'items', type: 'array' },
    { name: 'columns', type: 'union' },
    { name: 'top', type: 'union' },
  ],
  pairs: [{ value: 'sortBy', onChange: 'onUpdateSortBy' }],
  full: ex(`${GRID_FULL}Grid</Grid>`, ['Grid', 'makeColumn', 'makeTop']),
  fullOpening: GRID_FULL,
});

test('an open part stands in its parent given each of its lists, never a state, plain and as a row of a parent that draws a table (GridRow)', () => {
  const row = unit('GridRow', {
    alone: ex('<GridRow />', ['GridRow']),
    full: ex('<GridRow item={{ id: "id" }} />', ['GridRow']),
  });
  const kit = [GRID, row];
  const empty = drawing({ shown: true, clean: true, tags: NO_MARKS, rendered: { GridRow: '' } });
  const grid = drawing({
    shown: true,
    clean: true,
    tags: { Grid: 'div' },
    inner: { Grid: ['table', 'tr'] },
  });
  const trial = first(kit, { Grid: grid, GridRow: empty });
  const round = partRound(kit, trial, NOTHING);
  const full = '<GridRow item={{ id: "id" }} />';
  const items = '<Grid items={["Items"]}>';
  const columns = '<Grid columns={[makeColumn({ id: "id" })]}>';
  assert.deepEqual(codesOf(round, 'GridRow'), [
    ...[items, columns].flatMap((opening) => [
      `${opening}<GridRow /></Grid>`,
      `${opening}${full}</Grid>`,
      `${opening}<tbody><GridRow /></tbody></Grid>`,
      `${opening}<tbody>${full}</tbody></Grid>`,
    ]),
  ]);
  // Only the names the list writes are imported.
  assert.deepEqual(round.get('GridRow')?.[0]?.example.imports, ['Grid', 'GridRow']);
  assert.deepEqual(round.get('GridRow')?.[4]?.example.imports, ['Grid', 'makeColumn', 'GridRow']);
  // The parent drew: it is asked nothing.
  assert.deepEqual([...round.keys()], ['GridRow']);
});

test('a part with lists of its own is tried with them first; a parent that draws no table gives no row, and one with no list nothing (FeedRows, BoardPart)', () => {
  const feed = unit('Feed', {
    full: ex('<Feed items={["Items"]}>Feed</Feed>', ['Feed']),
    props: [{ name: 'items', type: 'array' }],
    fullOpening: '<Feed items={["Items"]}>',
  });
  const rows = unit('FeedRows', {
    props: [{ name: 'entries', type: 'array' }],
    full: ex('<FeedRows entries={["Entries"]}>Feed rows</FeedRows>', ['FeedRows']),
    fullOpening: '<FeedRows entries={["Entries"]}>',
  });
  const kit = [feed, rows, unit('Board'), unit('BoardPart')];
  const nothing = (name: string): Drawing =>
    drawing({ shown: true, clean: true, tags: NO_MARKS, rendered: { [name]: '' } });
  const trial = first(kit, { FeedRows: nothing('FeedRows'), BoardPart: nothing('BoardPart') });
  const round = partRound(kit, trial, NOTHING);
  assert.deepEqual([...round.keys()], ['FeedRows']);
  assert.deepEqual(codesOf(round, 'FeedRows'), [
    '<Feed items={["Items"]}><FeedRows entries={["Entries"]}>Feed rows</FeedRows></Feed>',
    '<Feed items={["Items"]}><FeedRows>Feed rows</FeedRows></Feed>',
  ]);
});

/** A parent whose list stands in its own prop `panel`, opened by a click. */
const FLYOUT = unit('Flyout', {
  props: [
    { name: 'panel', type: 'union' },
    { name: 'on', type: 'union' },
    { name: 'defaultOpen', type: 'boolean' },
  ],
  slots: ['panel'],
  clicked: 'on',
});
const FLYOUT_OPEN =
  '<Flyout panel={HELD} defaultOpen on="click"><button type="button">Flyout</button></Flyout>';

test('an open part stands in its parent’s own prop, the parent’s words in place, then in the parent opened; a part of it follows inside it (FlyoutList, FlyoutItem)', () => {
  const kit = [FLYOUT, unit('FlyoutItem'), unit('FlyoutList')];
  const trial = first(kit, { FlyoutItem: THREW, FlyoutList: THREW });
  const round = partRound(kit, trial, NOTHING);
  const list = '<FlyoutList>Flyout list</FlyoutList>';
  // Two pages for the one prop, none for the parent, which drew.
  assert.deepEqual([...round.keys()], ['FlyoutItem', 'FlyoutList']);
  const opened = FLYOUT_OPEN.replace('HELD', () => list);
  assert.deepEqual(codesOf(round, 'FlyoutList'), [
    `<Flyout panel={${list}}>Flyout</Flyout>`,
    opened,
  ]);
  assert.deepEqual(
    round.get('FlyoutList')?.map((one) => one.opens),
    [undefined, true],
  );
  assert.deepEqual(round.get('FlyoutList')?.[0]?.chain, ['Flyout']);
  assert.deepEqual(round.get('FlyoutList')?.[0]?.example.imports, ['Flyout', 'FlyoutList']);

  // The list draws only opened; its item draws nowhere yet.
  const after = drawn(trial, round, (name, { opens }) =>
    name === 'FlyoutList' && opens === true ? CLEAN : THREW,
  );
  const next = partRound(kit, after, NOTHING);
  assert.deepEqual([...next.keys()], ['FlyoutItem']);
  const held = '<FlyoutList><FlyoutItem>Flyout item</FlyoutItem></FlyoutList>';
  assert.deepEqual(codesOf(next, 'FlyoutItem'), [FLYOUT_OPEN.replace('HELD', () => held)]);
  assert.equal(next.get('FlyoutItem')?.[0]?.opens, true);
  assert.deepEqual(next.get('FlyoutItem')?.[0]?.chain, ['Flyout', 'FlyoutList']);
  // Nothing is asked twice.
  const last = drawn(after, next, () => THREW);
  assert.equal(partRound(kit, last, NOTHING).size, 0);
});

test('a part of another name stands in the prop of what provides the context it threw on; a required prop gives way to it (Actions)', () => {
  const pane = unit('Pane', {
    props: [{ name: 'content', type: 'node', required: true }],
    slots: ['content'],
    opening: null,
    alone: ex('<Pane content={<span>content</span>} />', ['Pane']),
  });
  const other = unit('Other', { slots: ['icon'] });
  const kit = [pane, other, unit('Actions')];
  const trial = first(kit, {
    Pane: drawing({ shown: true, clean: true, tags: { Pane: 'div' }, provides: { Pane: [4] } }),
    Actions: drawing({ missing: [4] }),
  });
  assert.deepEqual(codesOf(partRound(kit, trial, NOTHING), 'Actions'), [
    '<Pane content={<Actions>Actions</Actions>} />',
  ]);
});

test('a component whose required prop takes a function too is tried once with it, its zeros a size a person sees; one that drew is not (Rows, Lanes)', () => {
  const rows = (name: string): DescribedComponent =>
    unit(name, {
      alone: ex(`<${name} height={0} size={0}>Rows</${name}>`, [name]),
      called: ex(`<${name} height={0} size={() => 0}>Rows</${name}>`, [name]),
    });
  const kit = [rows('Rows'), rows('Lanes')];
  const trial = first(kit, { Rows: THREW });
  const round = partRound(kit, trial, NOTHING);
  assert.deepEqual([...round.keys()], ['Rows']);
  assert.deepEqual(codesOf(round, 'Rows'), ['<Rows height={50} size={() => 50}>Rows</Rows>']);
  assert.equal(
    partRound(
      kit,
      drawn(trial, round, () => THREW),
      NOTHING,
    ).size,
    0,
  );
});

/** The mark of `name` has a box. */
const boxOf = (name: string): Drawing =>
  drawing({ shown: true, clean: true, tags: { [name]: 'div' }, content: true });

const CHOICE = unit('Choice', {
  props: [{ name: 'options', type: 'array' }],
  full: ex('<Choice options={["Options"]}>Choice</Choice>', ['Choice']),
});
const COUNT = unit('Count', {
  props: [
    { name: 'active', type: 'boolean' },
    { name: 'value', type: 'union' },
  ],
  full: ex('<Count value="value">Count</Count>', ['Count']),
});

test('a component whose class landed with no box is tried once with what it does not require, and keeps the first form that shows a box (Choice, Count)', () => {
  const kit = [CHOICE, COUNT];
  const trial = first(kit, {});
  const round = boxRound(kit, trial, NOTHING);
  assert.deepEqual(codesOf(round, 'Choice'), [
    '<Choice options={["Options"]}>Choice</Choice>',
    '<Choice><button type="button">Choice</button></Choice>',
  ]);
  const both = '<Count active value="value">Count</Count>';
  assert.deepEqual(codesOf(round, 'Count'), [
    '<Count value="value">Count</Count>',
    '<Count active>Count</Count>',
    both,
    '<Count><button type="button">Count</button></Count>',
  ]);
  const after = drawn(trial, round, (name, { example }) =>
    name === 'Choice' || example.code === both ? boxOf(name) : CLEAN,
  );
  const kept = chosenExamples(kit, after, NOTHING);
  assert.equal(kept.get('Choice')?.code, '<Choice options={["Options"]}>Choice</Choice>');
  assert.equal(kept.get('Count')?.code, both);
});

test('a component that never shows a box keeps its first example and is tried once only (Choice, Count)', () => {
  const kit = [CHOICE, COUNT];
  const trial = first(kit, {});
  const after = drawn(trial, boxRound(kit, trial, NOTHING), (name) =>
    name === 'Choice' ? CLEAN : THREW,
  );
  const kept = chosenExamples(kit, after, NOTHING);
  assert.equal(kept.get('Choice')?.code, '<Choice>Choice</Choice>');
  assert.equal(kept.get('Count')?.code, '<Count>Count</Count>');
  assert.equal(boxRound(kit, after, NOTHING).size, 0);
});

// Failed while an element of no size counted as a box: a group of choices with no choice.
test('a component whose element has no size is tried once with what it does not require, and keeps the form that has one (Choice)', () => {
  const kit = [CHOICE];
  const trial = first(kit, { Choice: { ...boxOf('Choice'), content: false } });
  const round = boxRound(kit, trial, NOTHING);
  assert.deepEqual(codesOf(round, 'Choice'), [
    '<Choice options={["Options"]}>Choice</Choice>',
    '<Choice><button type="button">Choice</button></Choice>',
  ]);
  const after = drawn(trial, round, () => boxOf('Choice'));
  assert.equal(
    chosenExamples(kit, after, NOTHING).get('Choice')?.code,
    '<Choice options={["Options"]}>Choice</Choice>',
  );
});

/** The mark of `name` has a box, and nothing is in it. */
const blankOf = (name: string): Drawing => ({ ...boxOf(name), blank: [name] });

// Failed while an empty box counted as shown: a card drawn with none of its props.
test('a component whose box is blank is tried with what it does not require, and keeps the first form that shows something (Choice, Count)', () => {
  const kit = [CHOICE, COUNT];
  const trial = first(kit, { Choice: blankOf('Choice'), Count: blankOf('Count') });
  const round = boxRound(kit, trial, NOTHING);
  assert.deepEqual([...round.keys()], ['Choice', 'Count']);
  // One form of the second still shows an empty box.
  const active = '<Count active>Count</Count>';
  const after = drawn(trial, round, (name, { example }) =>
    example.code === '<Count value="value">Count</Count>' ? blankOf(name) : boxOf(name),
  );
  const kept = chosenExamples(kit, after, NOTHING);
  assert.equal(kept.get('Choice')?.code, '<Choice options={["Options"]}>Choice</Choice>');
  assert.equal(kept.get('Count')?.code, active);
  assert.equal(boxRound(kit, after, NOTHING).size, 0);
});

// Failed while the full example came first: every number and class was written beside the content.
test('a blank component is tried first with what it may show alone, then so in its chain, then with the rest (BoardCard)', () => {
  const card = unit('BoardCard', {
    props: [{ name: 'size', type: 'number', required: true }],
    alone: ex('<BoardCard size={0} />', ['BoardCard']),
    full: ex('<BoardCard size={0} head={makeHead()} max={0} />', ['BoardCard', 'makeHead']),
    content: { attrs: ' head={makeHead()}', imports: ['makeHead'] },
  });
  const kit = [unit('Board'), card];
  const trial = first(kit, { Board: boxOf('Board'), BoardCard: blankOf('BoardCard') });
  const round = boxRound(kit, trial, NOTHING);
  const shown = '<BoardCard head={makeHead()} size={0} />';
  assert.deepEqual(codesOf(round, 'BoardCard').slice(0, 4), [
    shown,
    `<Board>${shown}</Board>`,
    '<BoardCard max={0} size={0} />',
    card.full?.code,
  ]);
  assert.deepEqual(round.get('BoardCard')?.[0]?.example.imports, ['BoardCard', 'makeHead']);
  const after = drawn(trial, round, boxOf);
  assert.equal(chosenExamples(kit, after, NOTHING).get('BoardCard')?.code, shown);
});

/** A blank component with `attrs` in its full example, drawn first empty. */
const fullOf = (name: string, attrs: string, imports: string[] = []): DescribedComponent =>
  unit(name, { full: ex(`<${name}${attrs}>${name}</${name}>`, [name, ...imports]) });

// Failed while the full example was the first to write a number: every other prop came with it.
test('a blank component is tried with one thing it does not require at a time, and keeps the one that shows something (Riser)', () => {
  const kit = [fullOf('Riser', ' prefix="prefix" delay={{ a: { b: 0 } }} height={0}')];
  const trial = first(kit, { Riser: blankOf('Riser') });
  const round = boxRound(kit, trial, NOTHING);
  assert.deepEqual(codesOf(round, 'Riser'), [
    '<Riser height={0}>Riser</Riser>',
    '<Riser prefix="prefix">Riser</Riser>',
    '<Riser delay={{ a: { b: 0 } }}>Riser</Riser>',
    '<Riser prefix="prefix" delay={{ a: { b: 0 } }} height={0}>Riser</Riser>',
    '<Riser><button type="button">Riser</button></Riser>',
  ]);
  const after = drawn(trial, round, (name, { example }) =>
    example.code.includes('height') ? boxOf(name) : blankOf(name),
  );
  assert.equal(
    chosenExamples(kit, after, NOTHING).get('Riser')?.code,
    '<Riser height={0}>Riser</Riser>',
  );
});

test('what shows comes first among the single ones, each with the names it uses, and one that needs two keeps the full example (Plate)', () => {
  const src = `src="${SRC_SAMPLE}"`;
  const attrs = ` label="label" size={0} ${src} mark={<Dot at={0} />} rows={[makeRow({ id: "id" })]}`;
  const kit = [fullOf('Plate', attrs, ['Dot', 'makeRow'])];
  const trial = first(kit, { Plate: blankOf('Plate') });
  const round = boxRound(kit, trial, NOTHING);
  const singles = [
    'rows={[makeRow({ id: "id" })]}',
    'mark={<Dot at={0} />}',
    src,
    'size={0}',
    'label="label"',
  ];
  assert.deepEqual(
    codesOf(round, 'Plate').slice(0, 5),
    singles.map((one) => `<Plate ${one}>Plate</Plate>`),
  );
  assert.deepEqual(
    [0, 1, 2].map((i) => round.get('Plate')?.[i]?.example.imports),
    [['Plate', 'makeRow'], ['Plate', 'Dot'], ['Plate']],
  );
  const after = drawn(trial, round, (name, { example }) =>
    example.code.includes('rows') && example.code.includes('size') ? boxOf(name) : blankOf(name),
  );
  assert.equal(
    chosenExamples(kit, after, NOTHING).get('Plate')?.code,
    `<Plate${attrs}>Plate</Plate>`,
  );
});

test('a component that stays blank keeps its example, before a form with no box, and is tried once only (Choice)', () => {
  const kit = [CHOICE];
  const trial = first(kit, { Choice: blankOf('Choice') });
  const after = drawn(trial, boxRound(kit, trial, NOTHING), (name, { example }) =>
    example.code.includes('options') ? CLEAN : blankOf(name),
  );
  assert.equal(chosenExamples(kit, after, NOTHING).get('Choice')?.code, '<Choice>Choice</Choice>');
  assert.equal(boxRound(kit, after, NOTHING).size, 0);
});

test('one drawn by its model stays first, blank or not (Choice)', () => {
  const kit = [CHOICE];
  const trial = first(kit, { Choice: boxOf('Choice') });
  const opened = ex('<Choice open>Choice</Choice>', ['Choice']);
  trial.get('Choice')?.push({
    example: opened,
    chain: [],
    model: true,
    drawing: blankOf('Choice'),
  });
  assert.equal(chosenExamples(kit, trial, NOTHING).get('Choice')?.code, opened.code);
});

// Failed while the chain came before it: a group whose styles hide bare words was kept in its name
// parent, one choice of the group.
test('a component whose words have no box is tried with a button in their place after its own forms and before its chain (ChoiceSet)', () => {
  const set = unit('ChoiceSet', {
    props: [{ name: 'on', type: 'boolean' }],
    opening: '<ChoiceSet>',
  });
  const kit = [unit('Choice', {}), set];
  const trial = first(kit, { Choice: boxOf('Choice') });
  const round = boxRound(kit, trial, NOTHING);
  const button = '<ChoiceSet><button type="button">Choice set</button></ChoiceSet>';
  const chained = '<Choice><ChoiceSet on>Choice set</ChoiceSet></Choice>';
  assert.deepEqual(codesOf(round, 'ChoiceSet').slice(0, 3), [
    '<ChoiceSet on>Choice set</ChoiceSet>',
    button,
    chained,
  ]);
  const after = drawn(trial, round, (_, { example }) =>
    example.code === button || example.code === chained ? boxOf('ChoiceSet') : CLEAN,
  );
  assert.equal(chosenExamples(kit, after, NOTHING).get('ChoiceSet')?.code, button);
});

// Failed while the parts held no value of their parent's choice: each stood closed in its example.
test('a part kept with no box is tried with the value its parent chooses by written on both (PaneText, Slide)', () => {
  const holder = (name: string) =>
    unit(name, {
      props: [
        { name: 'modelValue', type: 'union' },
        { name: 'onUpdateModelValue', type: 'callback' },
      ],
    });
  const pane = unit('Pane', {
    props: [{ name: 'value', type: 'number', required: true }],
    opening: '<Pane value={0}>',
  });
  const slide = unit('Slide', { props: [{ name: 'value', type: 'union' }] });
  const kit = [holder('Panes'), pane, unit('PaneText'), holder('Slides'), slide];
  const trial = first(kit, { Panes: boxOf('Panes'), Pane: boxOf('Pane'), Slides: boxOf('Slides') });
  const landed = (name: string) => drawing({ shown: true, clean: true, classed: [name] });
  trial.set('PaneText', [
    {
      example: ex('<Panes><Pane value={0}><PaneText>Pane text</PaneText></Pane></Panes>', []),
      chain: ['Panes', 'Pane'],
      drawing: landed('PaneText'),
    },
  ]);
  trial.set('Slide', [
    {
      example: ex('<Slides><Slide>Slide</Slide></Slides>', []),
      chain: ['Slides'],
      drawing: landed('Slide'),
    },
  ]);
  const round = boxRound(kit, trial, NOTHING);
  const inChain = (name: string) =>
    round.get(name)?.find((one) => one.chain.length > 0)?.example.code;
  assert.equal(
    inChain('PaneText'),
    '<Panes modelValue={0}><Pane value={0}><PaneText>Pane text</PaneText></Pane></Panes>',
  );
  assert.equal(
    inChain('Slide'),
    '<Slides modelValue="value"><Slide value="value">Slide</Slide></Slides>',
  );
});

// Failed while the word itself was written: the package refused a word for a list.
test('a parent that chooses its parts by a list is given the value in one (FoldText)', () => {
  const folds = unit('Folds', {
    props: [
      { name: 'modelValue', type: 'array' },
      { name: 'onUpdateModelValue', type: 'callback' },
    ],
  });
  const fold = unit('Fold', {
    props: [{ name: 'value', type: 'string', required: true }],
    opening: '<Fold value="value">',
  });
  const kit = [folds, fold, unit('FoldText')];
  const trial = first(kit, { Folds: boxOf('Folds'), Fold: boxOf('Fold') });
  trial.set('FoldText', [
    {
      example: ex('<Folds><Fold value="value"><FoldText>Fold text</FoldText></Fold></Folds>', []),
      chain: ['Folds', 'Fold'],
      drawing: drawing({ shown: true, clean: true, classed: ['FoldText'] }),
    },
  ]);
  assert.ok(
    codesOf(boxRound(kit, trial, NOTHING), 'FoldText').includes(
      '<Folds modelValue={["value"]}><Fold value="value"><FoldText>Fold text</FoldText></Fold></Folds>',
    ),
  );
});

test('a component that shows a box, or that is open, is given no other form (Choice, Count)', () => {
  const kit = [CHOICE, COUNT];
  const rendered = drawing({
    shown: true,
    clean: true,
    classed: ['Count'],
    rendered: { Count: 'span' },
    content: true,
  });
  assert.equal(
    boxRound(kit, first(kit, { Choice: boxOf('Choice'), Count: rendered }), NOTHING).size,
    0,
  );
  assert.equal(boxRound(kit, first(kit, { Choice: THREW, Count: THREW }), NOTHING).size, 0);
});

test('a part kept with no box is tried alone and in the chain it stands in, its wrapper’s flags on (Notice)', () => {
  const board = unit('Board', { props: [{ name: 'raised', type: 'boolean' }] });
  const notice = unit('Notice', {
    props: [{ name: 'label', type: 'string' }],
    full: ex('<Notice label="label">Notice</Notice>', ['Notice']),
  });
  const kit = [board, notice];
  const trial = first(kit, { Board: boxOf('Board') });
  trial.set('Notice', [
    {
      example: ex('<Board><Notice>Notice</Notice></Board>', ['Board', 'Notice']),
      chain: ['Board'],
      drawing: drawing({ shown: true, clean: true, classed: ['Board', 'Notice'] }),
    },
  ]);
  const round = boxRound(kit, trial, NOTHING);
  assert.deepEqual([...round.keys()], ['Notice']);
  assert.deepEqual(codesOf(round, 'Notice'), [
    '<Notice label="label">Notice</Notice>',
    '<Notice>Notice</Notice>',
    '<Notice><button type="button">Notice</button></Notice>',
    '<Board raised><Notice label="label">Notice</Notice></Board>',
    '<Board raised><Notice>Notice</Notice></Board>',
  ]);
  assert.deepEqual(round.get('Notice')?.[3]?.chain, ['Board']);
});

test('a part React made something of already is asked nothing more (GridCell)', () => {
  const kit = [GRID, unit('GridCell')];
  const trial = first(kit, {
    GridCell: drawing({
      shown: true,
      clean: true,
      tags: NO_MARKS,
      rendered: { GridCell: 'span' },
    }),
  });
  assert.equal(partRound(kit, trial, NOTHING).size, 0);
  assert.deepEqual(lateUnmarked(kit, trial, NOTHING), ['GridCell']);
});

/** The page of a part that missed the context 7 and shows nothing itself, inside a holder that shows. */
const readsSeven = (name: string): Drawing => ({
  ...drawing({ shown: true, clean: true, tags: { [name]: 'li' }, content: true }),
  drawn: [],
  classed: [name],
  rendered: { [name]: '' },
  misses: { [name]: [7] },
});

/** `name` mounted and out of layout, giving the context 7; `content`: the page shows something. */
const givesSeven = (name: string, content: boolean): Drawing => ({
  ...drawing({ shown: true, clean: true, tags: { [name]: 'ul' }, content }),
  drawn: [],
  classed: [name],
  rendered: { [name]: '' },
  provides: { [name]: [7] },
});

// Failed while a group hidden until it holds a choice kept words alone: its page showed nothing.
test('a holder that shows nothing is tried around the part that reads what it gives, where that part drew (ChoiceSet)', () => {
  const set = unit('ChoiceSet');
  const item = unit('Item');
  const kit = [set, item, unit('Other')];
  const trial: Trial = new Map([
    [
      'ChoiceSet',
      [
        {
          example: ex('<ChoiceSet>Choice set</ChoiceSet>', ['ChoiceSet']),
          chain: [],
          drawing: givesSeven('ChoiceSet', false),
        },
      ],
    ],
    [
      'Item',
      [
        {
          example: ex('<Picker open><Item>Item</Item></Picker>', ['Picker', 'Item']),
          chain: ['Picker'],
          drawing: readsSeven('Item'),
        },
      ],
    ],
    [
      'Other',
      [{ example: ex('<Other>Other</Other>', ['Other']), chain: [], drawing: boxOf('Other') }],
    ],
  ]);
  const round = boxRound(kit, trial, NOTHING);
  const around = '<Picker open><ChoiceSet><Item>Item</Item></ChoiceSet></Picker>';
  assert.equal(codesOf(round, 'ChoiceSet').at(-1), around);
  assert.deepEqual(round.get('ChoiceSet')?.at(-1)?.chain, ['Picker']);
  assert.deepEqual(round.get('ChoiceSet')?.at(-1)?.example.imports, [
    'Picker',
    'Item',
    'ChoiceSet',
  ]);
  // The holder has no box there either, but its page shows something.
  const after = drawn(trial, round, (name, { example }) =>
    givesSeven(name, example.code === around),
  );
  assert.equal(chosenExamples(kit, after, NOTHING).get('ChoiceSet')?.code, around);
});

test('a context every component of a base gives says nothing of the parts of one (Base)', () => {
  const names = ['Alpha', 'Beta', 'Gamma'];
  const kit = [...names, 'Item'].map((name) => unit(name));
  const trial = first(kit, {
    ...Object.fromEntries(names.map((name) => [name, givesSeven(name, false)])),
    Item: readsSeven('Item'),
  });
  assert.ok(
    codesOf(boxRound(kit, trial, NOTHING), 'Alpha').every((code) => !code.includes('Item')),
  );
});
