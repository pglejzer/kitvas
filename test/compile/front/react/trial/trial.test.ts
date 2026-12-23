import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedProvider } from '../../../../../src/compile/domain/described.ts';
import { describeReact } from '../../../../../src/compile/domain/front/react/describe.ts';
import { inChain } from '../../../../../src/compile/domain/front/react/trial/chains.ts';
import type { Trial } from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  firstRound,
  nextRound,
  PROVIDER_SAMPLE,
  providerSample,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import { chosenExamples } from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../../fixtures/react-facts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  ex,
  perRound,
  played,
  THREW,
  triedOf,
  unit,
  untilDone,
  withButton,
} from '../../../fixtures/react-trial.ts';

// The Sheet family: SheetItem is a static part shown in Sheet's whole; SheetGroup and
// SheetTrigger are exports of their own.
const SHEET_WHOLE = ex('<Sheet><SheetItem>Sheet item</SheetItem></Sheet>', ['Sheet', 'SheetItem']);
const sheet = [
  unit('Sheet', { parts: ['SheetItem'], example: SHEET_WHOLE }),
  unit('SheetItem', {
    import: { from: 'shapes-kit', name: 'Sheet', member: 'Item' },
    example: SHEET_WHOLE,
  }),
  unit('SheetGroup'),
  unit('SheetTrigger'),
];

test("firstRound: a part showing its parent's whole has the parent as its chain, a component alone none", () => {
  const round = firstRound([...sheet, unit('PaintSwatch')]);
  assert.deepEqual(round.get('SheetItem'), [{ example: SHEET_WHOLE, chain: ['Sheet'] }]);
  assert.deepEqual(round.get('Sheet'), [{ example: SHEET_WHOLE, chain: [] }]);
  assert.deepEqual(round.get('PaintSwatch'), [
    { example: ex('<PaintSwatch>Paint swatch</PaintSwatch>', ['PaintSwatch']), chain: [] },
  ]);
});

test('nextRound: a component that drew shown and clean in round 0 is in no later round (SheetGroup)', () => {
  const trial = drawn(new Map(), firstRound(sheet), (name) =>
    name === 'SheetTrigger' ? THREW : CLEAN,
  );
  const next = nextRound(sheet, trial, new Set());
  assert.equal(next.has('SheetGroup'), false);
  assert.equal(next.has('SheetItem'), false);
  assert.equal(next.has('Sheet'), false);
  assert.equal(next.has('SheetTrigger'), true);
  assert.equal(
    chosenExamples(sheet, trial, new Set()).get('SheetGroup')?.code,
    '<SheetGroup>Sheet group</SheetGroup>',
  );
});

test("nextRound: a part that showed its parent's whole is tried alone, bare, holding a button, then the button in its name chain; the name chain with its words repeats the whole, so it is left out", () => {
  // Then inside its open siblings (`trial-nesting.test.ts`).
  assert.deepEqual(triedOf(sheet, () => THREW, 'SheetItem').slice(0, 4), [
    { example: ex('<SheetItem>Sheet item</SheetItem>', ['SheetItem']), chain: [] },
    { example: ex('<SheetItem />', ['SheetItem']), chain: [] },
    { example: ex(withButton('SheetItem'), ['SheetItem']), chain: [] },
    {
      example: ex(`<Sheet>${withButton('SheetItem')}</Sheet>`, ['Sheet', 'SheetItem']),
      chain: ['Sheet'],
    },
  ]);
  // A parent whose whole holds parts is tried alone too, before it is tried in its parts' chains.
  assert.deepEqual(triedOf(sheet, () => THREW, 'Sheet').slice(0, 3), [
    { example: ex('<Sheet>Sheet</Sheet>', ['Sheet']), chain: [] },
    { example: ex('<Sheet />', ['Sheet']), chain: [] },
    { example: ex(withButton('Sheet'), ['Sheet']), chain: [] },
  ]);
});

test('nextRound: siblings come only after the name chain failed: a trigger inside each sibling that drew, in the name chain, then beside the one that drew there', () => {
  const draw: Draw = (name) => (name === 'SheetTrigger' ? THREW : CLEAN);
  const { rounds } = played(sheet, draw);
  assert.ok(rounds.every((round) => [...round.keys()].join() === 'SheetTrigger'));
  // One own variant a round; the siblings together in the round after the last.
  assert.deepEqual(perRound(sheet, draw, 'SheetTrigger'), [1, 1, 1, 1, 4]);
  const tried = triedOf(sheet, draw, 'SheetTrigger');
  assert.deepEqual(tried.slice(0, 4), [
    { example: ex('<SheetTrigger />', ['SheetTrigger']), chain: [] },
    { example: ex(withButton('SheetTrigger'), ['SheetTrigger']), chain: [] },
    {
      example: ex('<Sheet><SheetTrigger>Sheet trigger</SheetTrigger></Sheet>', [
        'Sheet',
        'SheetTrigger',
      ]),
      chain: ['Sheet'],
    },
    {
      example: ex(`<Sheet>${withButton('SheetTrigger')}</Sheet>`, ['Sheet', 'SheetTrigger']),
      chain: ['Sheet'],
    },
  ]);
  // Then the siblings that drew, and no sibling newly found: the trial ends.
  assert.deepEqual(tried.slice(4), [
    {
      example: ex(
        '<Sheet><SheetItem><SheetTrigger>Sheet trigger</SheetTrigger></SheetItem></Sheet>',
        ['Sheet', 'SheetItem', 'SheetTrigger'],
      ),
      chain: ['Sheet', 'SheetItem'],
    },
    {
      example: ex(
        '<Sheet><SheetGroup><SheetTrigger>Sheet trigger</SheetTrigger></SheetGroup></Sheet>',
        ['Sheet', 'SheetGroup', 'SheetTrigger'],
      ),
      chain: ['Sheet', 'SheetGroup'],
    },
    {
      example: ex(
        '<Sheet><SheetItem>Sheet item</SheetItem><SheetTrigger>Sheet trigger</SheetTrigger></Sheet>',
        ['Sheet', 'SheetItem', 'SheetTrigger'],
      ),
      chain: ['Sheet'],
    },
    // Last, inside a sibling as it drew: the group drew alone.
    {
      example: ex('<SheetGroup><SheetTrigger>Sheet trigger</SheetTrigger></SheetGroup>', [
        'SheetGroup',
        'SheetTrigger',
      ]),
      chain: ['SheetGroup'],
    },
  ]);
});

// The Grid table: separate exports, GridRowExpanded first in kit order.
const grid = [
  unit('GridRowExpanded'),
  unit('GridTable'),
  unit('GridBody'),
  unit('GridRow'),
  unit('GridCell'),
];
const GRID_TAGS: Record<string, string> = {
  GridRowExpanded: 'tr',
  GridTable: 'table',
  GridBody: 'tbody',
  GridRow: 'tr',
  GridCell: 'td',
};
/** Round 0 of the grid: each shown with an error, its mark on its own tag. */
const warned: Draw = (name) => drawing({ shown: true, tags: { [name]: GRID_TAGS[name] ?? '' } });
const CELL_IN_TABLE =
  '<GridTable><GridBody><GridRow><GridCell>Grid cell</GridCell></GridRow></GridBody></GridTable>';

test('nextRound: a table cell gets the chain its drawn tags give, words kept; a row its bare form inside', () => {
  // The last forms of phase two come after these.
  assert.deepEqual(triedOf(grid, warned, 'GridCell').slice(0, 3), [
    { example: ex('<GridCell />', ['GridCell']), chain: [] },
    { example: ex(withButton('GridCell'), ['GridCell']), chain: [] },
    {
      example: ex(CELL_IN_TABLE, ['GridTable', 'GridBody', 'GridRow', 'GridCell']),
      chain: ['GridTable', 'GridBody', 'GridRow'],
    },
  ]);
  assert.deepEqual(triedOf(grid, warned, 'GridRow').slice(0, 3), [
    { example: ex('<GridRow />', ['GridRow']), chain: [] },
    { example: ex(withButton('GridRow'), ['GridRow']), chain: [] },
    {
      example: ex('<GridTable><GridBody><GridRow /></GridBody></GridTable>', [
        'GridTable',
        'GridBody',
        'GridRow',
      ]),
      chain: ['GridTable', 'GridBody'],
    },
  ]);
});

test('nextRound: of two rows, a cell takes the one with the longest common prefix, then the shortest name, not the first in kit order', () => {
  const chains = triedOf(grid, warned, 'GridCell').map((variant) => variant.chain);
  assert.ok(chains.some((chain) => chain.includes('GridRow')));
  assert.ok(chains.every((chain) => !chain.includes('GridRowExpanded')));
});

/** The grid's whole trial: the table drew only its bare form, the cell inside the table with every mark of the table, the rest warned. */
const gridDone = (): Trial =>
  untilDone(grid, (name, variant) =>
    name === 'GridTable' && variant.example.code === '<GridTable />'
      ? drawing({ shown: true, clean: true, tags: { GridTable: 'table' } })
      : name === 'GridCell' && variant.example.code === CELL_IN_TABLE
        ? drawing({
            shown: true,
            clean: true,
            tags: { GridTable: 'table', GridBody: 'tbody', GridRow: 'tr', GridCell: 'td' },
          })
        : warned(name, variant),
  );

test('chosenExamples: a table drawn only bare, and the parts none of whose variants drew, take the first chosen example whose chain holds them', () => {
  const chosen = chosenExamples(grid, gridDone(), new Set());
  const cell = ex(CELL_IN_TABLE, ['GridTable', 'GridBody', 'GridRow', 'GridCell']);
  assert.deepEqual(chosen.get('GridCell'), cell);
  assert.deepEqual(chosen.get('GridTable'), cell);
  assert.deepEqual(chosen.get('GridBody'), cell);
  assert.deepEqual(chosen.get('GridRow'), cell);
  // No chain holds it and none of its variants drew: the compiled one stays, open.
  assert.equal(chosen.get('GridRowExpanded'), null);
});

test('the trial is deterministic: the same drawings give the same rounds and the same choice', () => {
  const r0 = drawn(new Map(), firstRound(grid), warned);
  assert.deepEqual(nextRound(grid, r0, new Set()), nextRound(grid, r0, new Set()));
  assert.deepEqual(
    chosenExamples(grid, gridDone(), new Set()),
    chosenExamples(grid, gridDone(), new Set()),
  );
});

// The Fold family: <P>Root, its item and the item's trigger, exports of their own.
const fold = [unit('FoldRoot'), unit('FoldItem'), unit('FoldItemTrigger')];

test('nextRound: a <P>Root family gives the name chain holding the component alone, then the element-child example in it', () => {
  assert.deepEqual(
    triedOf(fold, () => THREW, 'FoldItemTrigger'),
    [
      { example: ex('<FoldItemTrigger />', ['FoldItemTrigger']), chain: [] },
      { example: ex(withButton('FoldItemTrigger'), ['FoldItemTrigger']), chain: [] },
      {
        example: ex(
          '<FoldRoot><FoldItem><FoldItemTrigger>Fold item trigger</FoldItemTrigger></FoldItem></FoldRoot>',
          ['FoldRoot', 'FoldItem', 'FoldItemTrigger'],
        ),
        chain: ['FoldRoot', 'FoldItem'],
      },
      {
        example: ex(`<FoldRoot><FoldItem>${withButton('FoldItemTrigger')}</FoldItem></FoldRoot>`, [
          'FoldRoot',
          'FoldItem',
          'FoldItemTrigger',
        ]),
        chain: ['FoldRoot', 'FoldItem'],
      },
    ],
  );
});

test('nextRound: a wrapper whose opening is null is left out of the chain', () => {
  const holdsNothing = [
    unit('FoldRoot'),
    unit('FoldItem', { opening: null }),
    unit('FoldItemTrigger'),
  ];
  assert.deepEqual(triedOf(holdsNothing, () => THREW, 'FoldItemTrigger').at(-2), {
    example: ex('<FoldRoot><FoldItemTrigger>Fold item trigger</FoldItemTrigger></FoldRoot>', [
      'FoldRoot',
      'FoldItemTrigger',
    ]),
    chain: ['FoldRoot'],
  });
});

test("nextRound: a family's provider wraps only its family, through the name chain", () => {
  const kit = [unit('FoldRootProvider'), unit('FoldRoot'), unit('FoldItem'), unit('PaintSwatch')];
  assert.deepEqual(triedOf(kit, () => THREW, 'FoldItem').at(-2), {
    example: ex(
      '<FoldRootProvider><FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot></FoldRootProvider>',
      ['FoldRootProvider', 'FoldRoot', 'FoldItem'],
    ),
    chain: ['FoldRootProvider', 'FoldRoot'],
  });
  // The root itself draws inside its provider too.
  assert.deepEqual(triedOf(kit, () => THREW, 'FoldRoot').at(-2), {
    example: ex('<FoldRootProvider><FoldRoot>Fold root</FoldRoot></FoldRootProvider>', [
      'FoldRootProvider',
      'FoldRoot',
    ]),
    chain: ['FoldRootProvider'],
  });
  for (const variant of triedOf(kit, () => THREW, 'PaintSwatch')) {
    assert.equal(variant.chain.includes('FoldRootProvider'), false);
  }
});

test('nothing drew: the trial ends, and every component keeps null', () => {
  const trial = untilDone(fold, () => THREW);
  assert.equal(nextRound(fold, trial, new Set()).size, 0);
  const chosen = chosenExamples(fold, trial, new Set());
  assert.deepEqual([...chosen.keys()], ['FoldRoot', 'FoldItem', 'FoldItemTrigger']);
  for (const example of chosen.values()) assert.equal(example, null);
});

test("providerSample: leaves out the provider's own family and keeps at most 24, in order", () => {
  const provider: DescribedProvider = {
    import: { from: 'shapes-kit', name: 'SheetProvider' },
    props: {},
    bindings: {},
  };
  assert.deepEqual(providerSample(provider, ['Sheet', 'SheetItem', 'Grid', 'Sheets', 'Fold']), [
    'Grid',
    'Fold',
  ]);
  const many = Array.from({ length: 30 }, (_, i) => `Fold${i}`);
  assert.equal(PROVIDER_SAMPLE, 24);
  assert.deepEqual(providerSample(provider, ['Sheet', ...many]), many.slice(0, 24));
});

test('providerSample: a provider whose name leaves no stem without "Provider", or that is not named so, leaves out only the names its whole name starts', () => {
  const named = (name: string): DescribedProvider => ({
    import: { from: 'shapes-kit', name },
    props: {},
    bindings: {},
  });
  assert.deepEqual(providerSample(named('Provider'), ['Sheet', 'ProviderPanel', 'Grid']), [
    'Sheet',
    'Grid',
  ]);
  assert.deepEqual(providerSample(named('Skin'), ['Fold', 'SkinSwatch', 'Skin', 'Grid']), [
    'Fold',
    'Grid',
  ]);
});

test('nextRound: a table whose children nothing declares holds its body: the body is tried inside it', () => {
  // Both type their children by a type that says nothing, as a package may through an alias of its own.
  const nothing = typeFacts({ unknown: true, node: true, element: true, elementType: true });
  const widget = (name: string) =>
    exported(name, {
      doc: `The ${name}.`,
      signatures: [[prop('children', { type: nothing })]],
    });
  const { components } = describeReact(readOf([widget('Sheet'), widget('SheetBody')]), NPM_SOURCE);
  const [sheetTable] = components;
  assert.equal(sheetTable?.opening, '<Sheet>');
  // Sheet drew, and its drawing shows both marks' tags; the body threw alone.
  const draw: Draw = (name) =>
    name === 'Sheet' ? { ...CLEAN, tags: { Sheet: 'table', SheetBody: 'tbody' } } : THREW;
  const variants = triedOf(components, draw, 'SheetBody');
  assert.ok(
    variants.some(
      (variant) =>
        variant.example.code === '<Sheet><SheetBody /></Sheet>' && variant.chain.join() === 'Sheet',
    ),
  );
});

test("inChain: wraps in each opening outermost first, closes by name, imports in order each once, the inner's title", () => {
  const chain = [unit('FoldRoot', { opening: '<FoldRoot side="left">' }), unit('FoldItem')];
  const inner = ex(
    '<FoldItemTrigger>Open</FoldItemTrigger>',
    ['FoldItemTrigger', 'FoldRoot'],
    'Trigger',
  );
  assert.deepEqual(
    inChain(chain, inner),
    ex(
      '<FoldRoot side="left"><FoldItem><FoldItemTrigger>Open</FoldItemTrigger></FoldItem></FoldRoot>',
      ['FoldRoot', 'FoldItem', 'FoldItemTrigger'],
      'Trigger',
    ),
  );
});

// The element child: a component that clones its child or takes one element only.

test('nextRound: a component holding a node is tried, after bare, with a button inside holding its name in words', () => {
  assert.deepEqual(
    triedOf([unit('Hint')], () => THREW, 'Hint'),
    [
      { example: ex('<Hint />', ['Hint']), chain: [] },
      { example: ex('<Hint><button type="button">Hint</button></Hint>', ['Hint']), chain: [] },
    ],
  );
});

test('nextRound: a component whose element children are optional, with no bare form, gets the button inside its opening, attributes kept', () => {
  const alone = ex('<Pop side="top" />', ['Pop']);
  const kit = [unit('Pop', { opening: '<Pop side="top">', example: alone, alone, bare: null })];
  const next = nextRound(
    kit,
    drawn(new Map(), firstRound(kit), () => THREW),
    new Set(),
  );
  assert.deepEqual(next.get('Pop'), [
    { example: ex('<Pop side="top"><button type="button">Pop</button></Pop>', ['Pop']), chain: [] },
  ]);
});

test('nextRound: a component with no opening gets no element-child example', () => {
  const kit = [unit('Pop', { opening: null })];
  const next = nextRound(
    kit,
    drawn(new Map(), firstRound(kit), () => THREW),
    new Set(),
  );
  assert.deepEqual(next.get('Pop'), [{ example: ex('<Pop />', ['Pop']), chain: [] }]);
});

// An opening that calls a function of the package imports it: the imports of `alone`.

test("nextRound: a wrapper whose opening calls a maker brings the maker's import, wrappers' imports first", () => {
  const opening = '<Root items={makeList({ items: [] })}>';
  const alone = ex(`${opening}Root</Root>`, ['Root', 'makeList']);
  const kit = [unit('Root', { opening, example: alone, alone }), unit('RootItem')];
  const imports = ['Root', 'makeList', 'RootItem'];
  assert.deepEqual(triedOf(kit, () => THREW, 'RootItem').slice(2), [
    { example: ex(`${opening}<RootItem>Root item</RootItem></Root>`, imports), chain: ['Root'] },
    { example: ex(`${opening}${withButton('RootItem')}</Root>`, imports), chain: ['Root'] },
  ]);
});

test('nextRound: the element-child example of a component whose opening calls a maker imports the maker', () => {
  const opening = '<Pick options={makeOptions()}>';
  const alone = ex(`${opening}Pick</Pick>`, ['Pick', 'makeOptions']);
  const kit = [unit('Pick', { opening, example: alone, alone, bare: null })];
  const next = nextRound(
    kit,
    drawn(new Map(), firstRound(kit), () => THREW),
    new Set(),
  );
  assert.deepEqual(next.get('Pick'), [
    { example: ex(withButton('Pick', opening), ['Pick', 'makeOptions']), chain: [] },
  ]);
});

// The HTML chain through what a component's element holds.

/** Round 0 shown with an error, each mark on its tag, and what each element holds. */
const tagged =
  (tags: Record<string, string>, inner: Record<string, string[]>): Draw =>
  (name) => {
    const held = inner[name];
    return drawing({
      shown: true,
      tags: { [name]: tags[name] ?? '' },
      inner: held === undefined ? {} : { [name]: held },
    });
  };

test('nextRound: a component whose element holds the table and its body stands for the body: a cell gets [Grid, GridRow]', () => {
  const kit = [unit('Grid'), unit('GridRow'), unit('GridCell')];
  const draw = tagged({ Grid: 'div', GridRow: 'tr', GridCell: 'td' }, { Grid: ['table', 'tbody'] });
  // Then the last forms of phase two (`trial-values.test.ts`), here and in the next test.
  assert.deepEqual(triedOf(kit, draw, 'GridCell').slice(0, 5), [
    { example: ex('<GridCell />', ['GridCell']), chain: [] },
    { example: ex(withButton('GridCell'), ['GridCell']), chain: [] },
    {
      example: ex('<Grid><GridRow><GridCell>Grid cell</GridCell></GridRow></Grid>', [
        'Grid',
        'GridRow',
        'GridCell',
      ]),
      chain: ['Grid', 'GridRow'],
    },
    {
      example: ex('<Grid><GridCell>Grid cell</GridCell></Grid>', ['Grid', 'GridCell']),
      chain: ['Grid'],
    },
    {
      example: ex(`<Grid>${withButton('GridCell')}</Grid>`, ['Grid', 'GridCell']),
      chain: ['Grid'],
    },
  ]);
});

test('nextRound: a section that holds a header row stands for the row: a heading cell, no name shared, is tried inside it', () => {
  const kit = [unit('Panel'), unit('Heading')];
  const draw = tagged({ Panel: 'section', Heading: 'th' }, { Panel: ['table', 'thead', 'tr'] });
  assert.deepEqual(triedOf(kit, draw, 'Heading').slice(0, 3), [
    { example: ex('<Heading />', ['Heading']), chain: [] },
    { example: ex(withButton('Heading'), ['Heading']), chain: [] },
    {
      example: ex('<Panel><Heading>Heading</Heading></Panel>', ['Panel', 'Heading']),
      chain: ['Panel'],
    },
  ]);
});

test('nextRound: a component whose own tag is the needed one is preferred to one that holds it, even later in kit order', () => {
  const kit = [unit('Frame'), unit('Table'), unit('Body'), unit('Row')];
  const draw = tagged(
    { Frame: 'div', Table: 'table', Body: 'tbody', Row: 'tr' },
    { Frame: ['table', 'tbody'] },
  );
  const chains = triedOf(kit, draw, 'Row').map((variant) => variant.chain);
  assert.ok(chains.some((chain) => chain.join() === 'Table,Body'));
  assert.ok(chains.every((chain) => !chain.includes('Frame')));
});

// The optional strings: code may check a prop its type leaves optional.

test('nextRound: an optional string prop is written by its name in words right after the name, last of the own variants', () => {
  const kit = [unit('Nav', { props: [{ name: 'label', type: 'string' }] })];
  assert.deepEqual(
    triedOf(kit, () => THREW, 'Nav'),
    [
      { example: ex('<Nav />', ['Nav']), chain: [] },
      { example: ex(withButton('Nav'), ['Nav']), chain: [] },
      { example: ex('<Nav label="label">Nav</Nav>', ['Nav']), chain: [] },
    ],
  );
});

test('nextRound: every optional string is written before the attributes alone has, then the same inside the name chain; required and other kinds are not', () => {
  const alone = ex('<MenuLink tone="tone">Menu link</MenuLink>', ['MenuLink']);
  const link = unit('MenuLink', {
    props: [
      { name: 'tone', type: 'string', required: true },
      { name: 'href', type: 'string' },
      { name: 'open', type: 'boolean' },
      { name: 'rel', type: 'string' },
    ],
    opening: '<MenuLink tone="tone">',
    example: alone,
    alone,
    bare: ex('<MenuLink tone="tone" />', ['MenuLink']),
  });
  const kit = [unit('Menu'), link];
  const strings = '<MenuLink href="href" rel="rel" tone="tone">Menu link</MenuLink>';
  const button = withButton('MenuLink', '<MenuLink tone="tone">');
  // The last-resort variants after these: trial-variants.test.ts.
  assert.deepEqual(triedOf(kit, () => THREW, 'MenuLink').slice(0, 6), [
    { example: ex('<MenuLink tone="tone" />', ['MenuLink']), chain: [] },
    { example: ex(button, ['MenuLink']), chain: [] },
    { example: ex(`<Menu>${alone.code}</Menu>`, ['Menu', 'MenuLink']), chain: ['Menu'] },
    { example: ex(`<Menu>${button}</Menu>`, ['Menu', 'MenuLink']), chain: ['Menu'] },
    { example: ex(strings, ['MenuLink']), chain: [] },
    { example: ex(`<Menu>${strings}</Menu>`, ['Menu', 'MenuLink']), chain: ['Menu'] },
  ]);
});

// The context rule: a component that reads a context nobody provides stands inside one that does.

/**
 * A page by contexts: the chain, outermost first, then the component, each reads what it needs in
 * order; the first read no element outside provides throws. A clean page lists what each provides.
 */
const byContexts =
  (needs: Record<string, number[]>, gives: Record<string, number[]>): Draw =>
  (name, variant) => {
    const drawnNames = [...variant.chain, name];
    const given = new Set<number>();
    for (const n of drawnNames) {
      const absent = (needs[n] ?? []).find((id) => !given.has(id));
      if (absent !== undefined) return drawing({ missing: [absent] });
      for (const id of gives[n] ?? []) given.add(id);
    }
    const provides: Record<string, number[]> = {};
    for (const n of drawnNames) {
      const ids = gives[n];
      if (ids !== undefined) provides[n] = ids;
    }
    return drawing({ shown: true, clean: true, provides });
  };

test('nextRound: Bar, missing context 3, is tried inside Area, which drew providing it, once its own variants are drawn', () => {
  const kit = [unit('Area'), unit('Bar')];
  const draw = byContexts({ Bar: [3] }, { Area: [3] });
  // Its own variants first, one a round, no wrapper yet; then the context variants together.
  assert.deepEqual(perRound(kit, draw, 'Bar'), [1, 1, 3]);
  const tried = triedOf(kit, draw, 'Bar');
  assert.deepEqual(
    tried.slice(0, 2).map((variant) => variant.chain),
    [[], []],
  );
  // Each variant that failed missing a context, in the order tried, inside Area.
  assert.deepEqual(tried.slice(2), [
    { example: ex('<Area><Bar>Bar</Bar></Area>', ['Area', 'Bar']), chain: ['Area'] },
    { example: ex('<Area><Bar /></Area>', ['Area', 'Bar']), chain: ['Area'] },
    { example: ex(`<Area>${withButton('Bar')}</Area>`, ['Area', 'Bar']), chain: ['Area'] },
  ]);
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('Bar')?.code,
    '<Area><Bar>Bar</Bar></Area>',
  );
});

test("nextRound: a variant that fails again for another context is extended: the provider's own chain, then the provider innermost", () => {
  const kit = [unit('Root'), unit('Content'), unit('Sub'), unit('SubTrigger')];
  const draw = byContexts({ Sub: [1], SubTrigger: [5, 7] }, { Root: [1], Content: [5], Sub: [7] });
  // Four own variants, one a round; then, as many as were tried, inside the providers of what each
  // missed: the three alone in Content, the words in Sub with Root outside Sub and inside it. Then
  // the button in Sub the same two ways, the three of Content and the one of Root and Sub inside the
  // provider each still missed, and in Root as it drew.
  assert.deepEqual(perRound(kit, draw, 'SubTrigger'), [1, 1, 1, 1, 5, 7]);
  const tried = triedOf(kit, draw, 'SubTrigger');
  // Alone it missed 5: inside Content. Sub draws only inside Root.
  assert.deepEqual(tried[4], {
    example: ex('<Content><SubTrigger>Sub trigger</SubTrigger></Content>', [
      'Content',
      'SubTrigger',
    ]),
    chain: ['Content'],
  });
  assert.deepEqual(triedOf(kit, draw, 'Sub')[2], {
    example: ex('<Root><Sub>Sub</Sub></Root>', ['Root', 'Sub']),
    chain: ['Root'],
  });
  // In [Content] it missed 7, which Sub provides, and Sub drew in [Root].
  const inner = '<Content><Root><Sub>';
  const outer = '</Sub></Root></Content>';
  const imports = ['Content', 'Root', 'Sub', 'SubTrigger'];
  const chain = ['Content', 'Root', 'Sub'];
  assert.deepEqual(tried.slice(11, 14), [
    { example: ex(`${inner}<SubTrigger>Sub trigger</SubTrigger>${outer}`, imports), chain },
    { example: ex(`${inner}<SubTrigger />${outer}`, imports), chain },
    { example: ex(`${inner}${withButton('SubTrigger')}${outer}`, imports), chain },
  ]);
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('SubTrigger')?.code,
    `${inner}<SubTrigger>Sub trigger</SubTrigger>${outer}`,
  );
});

test('nextRound: names that share nothing work the same: Qux, drawn only bare, is tried inside Zed with its attributes', () => {
  const bare = ex('<Qux />', ['Qux']);
  const kit = [
    unit('Zed', { opening: '<Zed tone="calm">' }),
    unit('Qux', { opening: null, alone: null, example: bare, bare }),
  ];
  const draw = byContexts({ Qux: [4] }, { Zed: [4] });
  const round1 = nextRound(kit, drawn(new Map(), firstRound(kit), draw), new Set());
  // Qux has no own variant left after round 0: the context rule starts at once.
  assert.deepEqual(round1.get('Qux'), [
    { example: ex('<Zed tone="calm"><Qux /></Zed>', ['Zed', 'Qux']), chain: ['Zed'] },
  ]);
});

test("nextRound: a part that missed a context while showing its parent's whole is tried in that parent, the provider inside it", () => {
  const kit = [...sheet, unit('Area')];
  const draw = byContexts({ SheetItem: [3] }, { Area: [3] });
  const inner = '<Sheet><Area><SheetItem>Sheet item</SheetItem></Area></Sheet>';
  assert.deepEqual(
    triedOf(kit, draw, 'SheetItem').find((variant) => variant.example.code === inner),
    { example: ex(inner, ['Sheet', 'Area', 'SheetItem']), chain: ['Sheet', 'Area'] },
  );
});

test("nextRound: a context variant never wraps code that already holds the provider: a part that failed in its parent's whole, which holds the provider, is not wrapped in it again", () => {
  const whole = ex('<Bar><BarMenu>Bar menu</BarMenu><BarTarget>Bar target</BarTarget></Bar>', [
    'Bar',
    'BarMenu',
    'BarTarget',
  ]);
  const kit = [
    unit('Bar', { parts: ['BarMenu', 'BarTarget'], example: whole }),
    unit('BarMenu'),
    unit('BarTarget', { example: whole }),
  ];
  const draw = byContexts({ BarTarget: [5] }, { BarMenu: [5] });
  const r0 = drawn(new Map(), firstRound(kit), draw);
  // Round 0: the target showed the whole, in [Bar], and missed 5; BarMenu drew providing 5.
  assert.deepEqual(r0.get('BarTarget')?.[0]?.chain, ['Bar']);
  assert.deepEqual(r0.get('BarTarget')?.[0]?.drawing.missing, [5]);
  const codes = triedOf(kit, draw, 'BarTarget').map((variant) => variant.example.code);
  assert.ok(codes.includes('<Bar><BarMenu><BarTarget>Bar target</BarTarget></BarMenu></Bar>'));
  for (const code of codes) assert.ok(code.split('<BarMenu>').length <= 2, code);
});

// One own variant a round: most components draw at an early one, and the rest only cost pages.

test('nextRound: a round gives a failing component only its next own variant, in the own order; once they run out, as many of its context variants as it has tried come together, and its sibling variants never when one of those draws', () => {
  const kit = [...sheet, unit('Area')];
  const draw = byContexts({ SheetItem: [3] }, { Area: [3] });
  assert.deepEqual(perRound(kit, draw, 'SheetItem'), [1, 1, 1, 1, 5]);
  const chains = triedOf(kit, draw, 'SheetItem').map((variant) => variant.chain.join());
  // Alone, bare, the button, the button in the name chain; then in Area the whole of round 0 at both
  // levels of the name chain, and the three alone.
  assert.deepEqual(chains, [
    '',
    '',
    '',
    'Sheet',
    'Area,Sheet',
    'Sheet,Area',
    'Area',
    'Area',
    'Area',
  ]);
});

test('nextRound: a component whose first own variant draws clean is given no second', () => {
  const kit = [unit('Hint')];
  const draw: Draw = (_name, variant) =>
    variant.example.code === '<Hint>Hint</Hint>' ? THREW : CLEAN;
  assert.deepEqual(triedOf(kit, draw, 'Hint'), [{ example: ex('<Hint />', ['Hint']), chain: [] }]);
});

test('nextRound: a component that drew shown and clean in round 0 gets no new variant, though its page missed a context another provides', () => {
  const kit = [unit('Area'), unit('Bar')];
  const trial = drawn(new Map(), firstRound(kit), (name) =>
    drawing(
      name === 'Area'
        ? { shown: true, clean: true, provides: { Area: [3] } }
        : { shown: true, clean: true, missing: [3] },
    ),
  );
  assert.equal(nextRound(kit, trial, new Set()).size, 0);
});

test('a component that drew clean keeps its variant: an optional flag, a required number, a fetching tag, a context it provides and a name child add none', () => {
  const pane = ex('<Pane count={0}>Pane</Pane>', ['Pane']);
  const pic = ex('<Pic />', ['Pic']);
  const kit = [
    unit('Pane', {
      props: [
        { name: 'open', type: 'boolean' },
        { name: 'count', type: 'number', required: true },
      ],
      opening: '<Pane count={0}>',
      example: pane,
      alone: pane,
      bare: ex('<Pane count={0} />', ['Pane']),
    }),
    unit('PaneItem'),
    unit('Pic', { opening: null, example: pic, alone: pic, bare: null }),
  ];
  // Pane draws clean bare, providing 1; its item reads 1 with its default; the picture draws an img.
  const draw: Draw = (name, variant) =>
    name === 'Pane'
      ? variant.example.code === '<Pane count={0} />'
        ? drawing({ shown: true, clean: true, provides: { Pane: [1] } })
        : drawing({ shown: true, provides: { Pane: [1] } })
      : name === 'PaneItem'
        ? drawing({ shown: true, clean: true, missing: [1] })
        : drawing({ shown: true, clean: true, tags: { Pic: 'img' } });
  assert.deepEqual(triedOf(kit, draw, 'Pane'), [
    { example: ex('<Pane count={0} />', ['Pane']), chain: [] },
  ]);
  assert.deepEqual(triedOf(kit, draw, 'PaneItem'), []);
  assert.deepEqual(triedOf(kit, draw, 'Pic'), []);
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  assert.equal(chosen.get('Pane')?.code, '<Pane count={0} />');
  assert.equal(chosen.get('PaneItem')?.code, '<PaneItem>Pane item</PaneItem>');
  assert.equal(chosen.get('Pic')?.code, '<Pic />');
});
