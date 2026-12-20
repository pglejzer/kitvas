import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  DescribedComponent,
  DescribedExample,
  DescribedProvider,
} from '../../../../src/compile/domain/described.ts';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { Drawing, Trial, Variant } from '../../../../src/compile/domain/front/react/trial.ts';
import {
  chosenExamples,
  firstRound,
  inChain,
  nextRound,
  PROVIDER_SAMPLE,
  providerSample,
} from '../../../../src/compile/domain/front/react/trial.ts';
import { inWords } from '../../../../src/compile/domain/front/react/words.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const ex = (code: string, imports: string[], title = 'Default'): DescribedExample => ({
  title,
  code,
  imports,
});

/** A component with its words inside, an opening and a bare form; `over` changes any field. */
function unit(name: string, over: Partial<DescribedComponent> = {}): DescribedComponent {
  const alone = ex(`<${name}>${inWords(name)}</${name}>`, [name]);
  return {
    name,
    import: { from: 'shapes-kit', name },
    description: '',
    deprecated: false,
    host: { tags: [], role: null },
    controls: [],
    props: [],
    pairs: [],
    parts: [],
    styling: [],
    example: alone,
    opening: `<${name}>`,
    alone,
    bare: ex(`<${name} />`, [name]),
    open: [],
    ...over,
  };
}

/** A drawing that threw and read nothing missing; `over` changes any field. */
const drawing = (over: Partial<Drawing> = {}): Drawing => ({
  shown: false,
  clean: false,
  tags: {},
  missing: [],
  provides: {},
  inner: {},
  ...over,
});
const THREW: Drawing = drawing();
const CLEAN: Drawing = drawing({ shown: true, clean: true });

/** The element-child example of a component with a plain opening: a button holding its name in words. */
const withButton = (name: string, opening = `<${name}>`): string =>
  `${opening}<button type="button">${inWords(name)}</button></${name}>`;

type Draw = (name: string, variant: Variant) => Drawing;

/** The trial with `round` drawn by `draw`, appended to what each component drew before. */
function drawn(trial: Trial, round: Map<string, Variant[]>, draw: Draw): Trial {
  const next: Trial = new Map([...trial].map(([name, tried]) => [name, [...tried]]));
  for (const [name, variants] of round) {
    const tried = variants.map((variant) => ({ ...variant, drawing: draw(name, variant) }));
    next.set(name, [...(next.get(name) ?? []), ...tried]);
  }
  return next;
}

/** Draws round after round with `draw` until the trial ends, with the rounds after round 0; fails past twenty rounds. */
function played(
  components: DescribedComponent[],
  draw: Draw,
): { trial: Trial; rounds: Map<string, Variant[]>[] } {
  let trial = drawn(new Map(), firstRound(components), draw);
  const rounds: Map<string, Variant[]>[] = [];
  for (let i = 0; i < 20; i++) {
    const next = nextRound(components, trial);
    if (next.size === 0) return { trial, rounds };
    rounds.push(next);
    trial = drawn(trial, next, draw);
  }
  assert.fail('the trial did not end in twenty rounds');
}

const untilDone = (components: DescribedComponent[], draw: Draw): Trial =>
  played(components, draw).trial;

/** What `name` is given after round 0, in the order tried, the trial drawn until done. */
const triedOf = (components: DescribedComponent[], draw: Draw, name: string): Variant[] =>
  played(components, draw).rounds.flatMap((round) => round.get(name) ?? []);

/** How many variants `name` is given in each round after round 0, the trial drawn until done. */
const perRound = (components: DescribedComponent[], draw: Draw, name: string): number[] =>
  played(components, draw).rounds.map((round) => round.get(name)?.length ?? 0);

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
  const next = nextRound(sheet, trial);
  assert.equal(next.has('SheetGroup'), false);
  assert.equal(next.has('SheetItem'), false);
  assert.equal(next.has('Sheet'), false);
  assert.equal(next.has('SheetTrigger'), true);
  assert.equal(
    chosenExamples(sheet, trial).get('SheetGroup')?.code,
    '<SheetGroup>Sheet group</SheetGroup>',
  );
});

test("nextRound: a part that showed its parent's whole is tried alone, bare, holding a button, then the button in its name chain; the name chain with its words repeats the whole, so it is left out", () => {
  assert.deepEqual(
    triedOf(sheet, () => THREW, 'SheetItem'),
    [
      { example: ex('<SheetItem>Sheet item</SheetItem>', ['SheetItem']), chain: [] },
      { example: ex('<SheetItem />', ['SheetItem']), chain: [] },
      { example: ex(withButton('SheetItem'), ['SheetItem']), chain: [] },
      {
        example: ex(`<Sheet>${withButton('SheetItem')}</Sheet>`, ['Sheet', 'SheetItem']),
        chain: ['Sheet'],
      },
    ],
  );
  // A parent whose whole holds parts is tried alone too.
  assert.deepEqual(
    triedOf(sheet, () => THREW, 'Sheet'),
    [
      { example: ex('<Sheet>Sheet</Sheet>', ['Sheet']), chain: [] },
      { example: ex('<Sheet />', ['Sheet']), chain: [] },
      { example: ex(withButton('Sheet'), ['Sheet']), chain: [] },
    ],
  );
});

test('nextRound: siblings come only after the name chain failed: a trigger inside each sibling that drew', () => {
  const draw: Draw = (name) => (name === 'SheetTrigger' ? THREW : CLEAN);
  const { rounds } = played(sheet, draw);
  assert.ok(rounds.every((round) => [...round.keys()].join() === 'SheetTrigger'));
  // One own variant a round; the siblings together in the round after the last.
  assert.deepEqual(perRound(sheet, draw, 'SheetTrigger'), [1, 1, 1, 1, 2]);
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
  assert.deepEqual(triedOf(grid, warned, 'GridCell'), [
    { example: ex('<GridCell />', ['GridCell']), chain: [] },
    { example: ex(withButton('GridCell'), ['GridCell']), chain: [] },
    {
      example: ex(CELL_IN_TABLE, ['GridTable', 'GridBody', 'GridRow', 'GridCell']),
      chain: ['GridTable', 'GridBody', 'GridRow'],
    },
  ]);
  assert.deepEqual(triedOf(grid, warned, 'GridRow'), [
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

/** The grid's whole trial: the table drew only its bare form, the cell inside the table, the rest warned. */
const gridDone = (): Trial =>
  untilDone(grid, (name, variant) =>
    (name === 'GridTable' && variant.example.code === '<GridTable />') ||
    (name === 'GridCell' && variant.example.code === CELL_IN_TABLE)
      ? drawing({ shown: true, clean: true, tags: { [name]: GRID_TAGS[name] ?? '' } })
      : warned(name, variant),
  );

test('chosenExamples: a table drawn only bare, and the parts none of whose variants drew, take the first chosen example whose chain holds them', () => {
  const chosen = chosenExamples(grid, gridDone());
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
  assert.deepEqual(nextRound(grid, r0), nextRound(grid, r0));
  assert.deepEqual(chosenExamples(grid, gridDone()), chosenExamples(grid, gridDone()));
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
  assert.equal(nextRound(fold, trial).size, 0);
  const chosen = chosenExamples(fold, trial);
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
  assert.deepEqual(triedOf(kit, draw, 'GridCell'), [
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
  assert.deepEqual(triedOf(kit, draw, 'Heading'), [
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
  assert.deepEqual(
    triedOf(kit, () => THREW, 'MenuLink'),
    [
      { example: ex('<MenuLink tone="tone" />', ['MenuLink']), chain: [] },
      { example: ex(button, ['MenuLink']), chain: [] },
      { example: ex(`<Menu>${alone.code}</Menu>`, ['Menu', 'MenuLink']), chain: ['Menu'] },
      { example: ex(`<Menu>${button}</Menu>`, ['Menu', 'MenuLink']), chain: ['Menu'] },
      { example: ex(strings, ['MenuLink']), chain: [] },
      { example: ex(`<Menu>${strings}</Menu>`, ['Menu', 'MenuLink']), chain: ['Menu'] },
    ],
  );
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
    chosenExamples(kit, untilDone(kit, draw)).get('Bar')?.code,
    '<Area><Bar>Bar</Bar></Area>',
  );
});

test("nextRound: a variant that fails again for another context is extended: the provider's own chain, then the provider innermost", () => {
  const kit = [unit('Root'), unit('Content'), unit('Sub'), unit('SubTrigger')];
  const draw = byContexts({ Sub: [1], SubTrigger: [5, 7] }, { Root: [1], Content: [5], Sub: [7] });
  // Four own variants, one a round; then inside the providers of what each missed, twice.
  assert.deepEqual(perRound(kit, draw, 'SubTrigger'), [1, 1, 1, 1, 5, 3]);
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
  assert.deepEqual(tried.slice(-3), [
    { example: ex(`${inner}<SubTrigger>Sub trigger</SubTrigger>${outer}`, imports), chain },
    { example: ex(`${inner}<SubTrigger />${outer}`, imports), chain },
    { example: ex(`${inner}${withButton('SubTrigger')}${outer}`, imports), chain },
  ]);
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw)).get('SubTrigger')?.code,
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
  const round1 = nextRound(kit, drawn(new Map(), firstRound(kit), draw));
  // Qux has no own variant left after round 0: the context rule starts at once.
  assert.deepEqual(round1.get('Qux'), [
    { example: ex('<Zed tone="calm"><Qux /></Zed>', ['Zed', 'Qux']), chain: ['Zed'] },
  ]);
});

test("nextRound: a part that missed a context while showing its parent's whole is tried in that parent, the provider inside it", () => {
  const kit = [...sheet, unit('Area')];
  const draw = byContexts({ SheetItem: [3] }, { Area: [3] });
  // The first variant in Area, after its own four: the round-0 whole's.
  const tried = triedOf(kit, draw, 'SheetItem');
  assert.deepEqual(
    tried.find((variant) => variant.chain.includes('Area')),
    {
      example: ex('<Sheet><Area><SheetItem>Sheet item</SheetItem></Area></Sheet>', [
        'Sheet',
        'Area',
        'SheetItem',
      ]),
      chain: ['Sheet', 'Area'],
    },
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

/** Area draws clean providing 7; Bar always fails missing 7, shown or not. */
const missesSeven =
  (shown: boolean): Draw =>
  (name) =>
    drawing(
      name === 'Area'
        ? { shown: true, clean: true, provides: { Area: [7] } }
        : { shown, missing: [7] },
    );

test('nextRound: a variant that showed and only logged an error gets no context variant: an optional context read with its default threw nothing', () => {
  const kit = [unit('Area'), unit('Bar')];
  const tried = untilDone(kit, missesSeven(true)).get('Bar') ?? [];
  assert.ok(tried.length > 1);
  for (const t of tried) assert.equal(t.chain.includes('Area'), false, t.example.code);
});

test('nextRound: a variant that did not show, missing a context, is tried inside its provider', () => {
  const kit = [unit('Area'), unit('Bar')];
  const tried = untilDone(kit, missesSeven(false)).get('Bar') ?? [];
  assert.ok(tried.some((t) => t.example.code === '<Area><Bar>Bar</Bar></Area>'));
});

// One own variant a round: most components draw at an early one, and the rest only cost pages.

test('nextRound: a round gives a failing component only its next own variant, in the own order; once they run out, its context and sibling variants come together', () => {
  const kit = [...sheet, unit('Area')];
  const draw = byContexts({ SheetItem: [3] }, { Area: [3] });
  assert.deepEqual(perRound(kit, draw, 'SheetItem'), [1, 1, 1, 1, 7]);
  const chains = triedOf(kit, draw, 'SheetItem').map((variant) => variant.chain.join());
  // Alone, bare, the button, the button in the name chain; then five in Area and two siblings.
  assert.deepEqual(chains, [
    '',
    '',
    '',
    'Sheet',
    'Sheet,Area',
    'Area',
    'Area',
    'Area',
    'Sheet,Area',
    'SheetGroup',
    'SheetTrigger',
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
  assert.equal(nextRound(kit, trial).size, 0);
});
