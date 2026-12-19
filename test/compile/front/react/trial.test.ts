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

const THREW: Drawing = { shown: false, clean: false, tags: {} };
const CLEAN: Drawing = { shown: true, clean: true, tags: {} };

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

/** Draws round after round with `draw` until the trial ends; fails past ten rounds. */
function untilDone(components: DescribedComponent[], draw: Draw): Trial {
  let trial = drawn(new Map(), firstRound(components), draw);
  for (let i = 0; i < 10; i++) {
    const next = nextRound(components, trial);
    if (next.size === 0) return trial;
    trial = drawn(trial, next, draw);
  }
  assert.fail('the trial did not end in ten rounds');
}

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

test("nextRound: a part that showed its parent's whole is tried alone, then bare; its name chain repeats the whole, so it is left out", () => {
  const trial = drawn(new Map(), firstRound(sheet), () => THREW);
  const next = nextRound(sheet, trial);
  assert.deepEqual(next.get('SheetItem'), [
    { example: ex('<SheetItem>Sheet item</SheetItem>', ['SheetItem']), chain: [] },
    { example: ex('<SheetItem />', ['SheetItem']), chain: [] },
  ]);
  // A parent whose whole holds parts is tried alone too.
  assert.deepEqual(next.get('Sheet'), [
    { example: ex('<Sheet>Sheet</Sheet>', ['Sheet']), chain: [] },
    { example: ex('<Sheet />', ['Sheet']), chain: [] },
  ]);
});

test('nextRound: siblings come only after the name chain failed: a trigger inside each sibling that drew', () => {
  const r0 = drawn(new Map(), firstRound(sheet), (name) =>
    name === 'SheetTrigger' ? THREW : CLEAN,
  );
  const round1 = nextRound(sheet, r0);
  assert.deepEqual([...round1.keys()], ['SheetTrigger']);
  assert.deepEqual(round1.get('SheetTrigger'), [
    { example: ex('<SheetTrigger />', ['SheetTrigger']), chain: [] },
    {
      example: ex('<Sheet><SheetTrigger>Sheet trigger</SheetTrigger></Sheet>', [
        'Sheet',
        'SheetTrigger',
      ]),
      chain: ['Sheet'],
    },
  ]);
  const r1 = drawn(r0, round1, () => THREW);
  const round2 = nextRound(sheet, r1);
  assert.deepEqual([...round2.keys()], ['SheetTrigger']);
  assert.deepEqual(round2.get('SheetTrigger'), [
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
  // No sibling newly found: the trial ends.
  assert.equal(
    nextRound(
      sheet,
      drawn(r1, round2, () => THREW),
    ).size,
    0,
  );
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
const warned: Draw = (name) => ({
  shown: true,
  clean: false,
  tags: { [name]: GRID_TAGS[name] ?? '' },
});
const CELL_IN_TABLE =
  '<GridTable><GridBody><GridRow><GridCell>Grid cell</GridCell></GridRow></GridBody></GridTable>';

test('nextRound: a table cell gets the chain its drawn tags give, words kept; a row its bare form inside', () => {
  const next = nextRound(grid, drawn(new Map(), firstRound(grid), warned));
  assert.deepEqual(next.get('GridCell'), [
    { example: ex('<GridCell />', ['GridCell']), chain: [] },
    {
      example: ex(CELL_IN_TABLE, ['GridTable', 'GridBody', 'GridRow', 'GridCell']),
      chain: ['GridTable', 'GridBody', 'GridRow'],
    },
  ]);
  assert.deepEqual(next.get('GridRow'), [
    { example: ex('<GridRow />', ['GridRow']), chain: [] },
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
  const next = nextRound(grid, drawn(new Map(), firstRound(grid), warned));
  const chains = (next.get('GridCell') ?? []).map((variant) => variant.chain);
  assert.ok(chains.some((chain) => chain.includes('GridRow')));
  assert.ok(chains.every((chain) => !chain.includes('GridRowExpanded')));
});

/** The grid after round 1: the table drew only its bare form, the cell inside the table, the rest threw. */
function gridDone(): Trial {
  const r0 = drawn(new Map(), firstRound(grid), warned);
  return drawn(r0, nextRound(grid, r0), (name, variant) =>
    (name === 'GridTable' && variant.example.code === '<GridTable />') ||
    (name === 'GridCell' && variant.example.code === CELL_IN_TABLE)
      ? { shown: true, clean: true, tags: { [name]: GRID_TAGS[name] ?? '' } }
      : THREW,
  );
}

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

test('nextRound: a <P>Root family gives the name chain, holding the component alone', () => {
  const next = nextRound(
    fold,
    drawn(new Map(), firstRound(fold), () => THREW),
  );
  assert.deepEqual(next.get('FoldItemTrigger')?.at(-1), {
    example: ex(
      '<FoldRoot><FoldItem><FoldItemTrigger>Fold item trigger</FoldItemTrigger></FoldItem></FoldRoot>',
      ['FoldRoot', 'FoldItem', 'FoldItemTrigger'],
    ),
    chain: ['FoldRoot', 'FoldItem'],
  });
});

test('nextRound: a wrapper whose opening is null is left out of the chain', () => {
  const holdsNothing = [
    unit('FoldRoot'),
    unit('FoldItem', { opening: null }),
    unit('FoldItemTrigger'),
  ];
  const next = nextRound(
    holdsNothing,
    drawn(new Map(), firstRound(holdsNothing), () => THREW),
  );
  assert.deepEqual(next.get('FoldItemTrigger')?.at(-1), {
    example: ex('<FoldRoot><FoldItemTrigger>Fold item trigger</FoldItemTrigger></FoldRoot>', [
      'FoldRoot',
      'FoldItemTrigger',
    ]),
    chain: ['FoldRoot'],
  });
});

test("nextRound: a family's provider wraps only its family, through the name chain", () => {
  const kit = [unit('FoldRootProvider'), unit('FoldRoot'), unit('FoldItem'), unit('PaintSwatch')];
  const next = nextRound(
    kit,
    drawn(new Map(), firstRound(kit), () => THREW),
  );
  assert.deepEqual(next.get('FoldItem')?.at(-1), {
    example: ex(
      '<FoldRootProvider><FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot></FoldRootProvider>',
      ['FoldRootProvider', 'FoldRoot', 'FoldItem'],
    ),
    chain: ['FoldRootProvider', 'FoldRoot'],
  });
  // The root itself draws inside its provider too.
  assert.deepEqual(next.get('FoldRoot')?.at(-1), {
    example: ex('<FoldRootProvider><FoldRoot>Fold root</FoldRoot></FoldRootProvider>', [
      'FoldRootProvider',
      'FoldRoot',
    ]),
    chain: ['FoldRootProvider'],
  });
  for (const variant of next.get('PaintSwatch') ?? []) {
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
  const trial = drawn(new Map(), firstRound(components), (name) =>
    name === 'Sheet' ? { ...CLEAN, tags: { Sheet: 'table', SheetBody: 'tbody' } } : THREW,
  );
  const variants = nextRound(components, trial).get('SheetBody') ?? [];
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
