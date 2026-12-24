// The late rounds: an open part stands in SVG or in a parent with data, and a component that drew only
// the words it was given holds an element instead. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import {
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
import {
  CLEAN,
  drawing,
  drawn,
  ex,
  NO_MARKS,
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
  assert.deepEqual(codesOf(round, 'Fade'), [withButton('Fade')]);
  const scope = withButton('Scope', '<Scope name="name">');
  assert.deepEqual(codesOf(round, 'Scope'), [scope]);

  // One draws the element, the other makes text of whatever it is given.
  const after = drawn(trial, round, (name) =>
    name === 'Fade' ? drawing({ ...textOf(name), rendered: { [name]: 'button' } }) : textOf(name),
  );
  const kept = chosenExamples(kit, after, unmarked);
  assert.equal(kept.get('Fade')?.code, withButton('Fade'));
  assert.equal(kept.get('Scope')?.code, '<Scope name="name">Scope</Scope>');
  // Nothing is asked twice.
  assert.equal(elementRound(kit, after, unmarked).size, 0);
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
  assert.deepEqual(round.get('RailGate')?.[0]?.chain, ['Rail']);
  assert.deepEqual(codesOf(round, 'RailGate'), [`<Rail>${withButton('RailGate')}</Rail>`]);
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
