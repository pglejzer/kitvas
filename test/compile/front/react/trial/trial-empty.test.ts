// The end rounds for a component React mounted with nothing of it in layout: each wrapper's state
// one at a time, where its family already draws, then the family drawn whole and past a tall block.
// Every name is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import {
  endRound,
  wholeFamily,
} from '../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import type {
  Drawing,
  Variant,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import { firstRound } from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  emptyOf,
  openOf,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { type Draw, drawing, drawn, ex, NO_MARKS, unit } from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** A shown, clean page where each of `names` landed on a box, and React mounted each of `empty` with nothing in layout. */
const page = (names: string[], empty: string[] = []): Drawing =>
  drawing({
    shown: true,
    clean: true,
    tags: names.length === 0 ? NO_MARKS : Object.fromEntries(names.map((name) => [name, 'div'])),
    drawn: names,
    rendered: Object.fromEntries([
      ...names.map((name) => [name, 'div']),
      ...empty.map((name) => [name, '']),
    ]),
  });

/** A page of `variant` where every name it imports landed, but those of `empty`: mounted, nothing in layout. */
const without = (variant: Variant, empty: string[]): Drawing => {
  const held = empty.filter((name) => variant.example.imports.includes(name));
  return page(
    variant.example.imports.filter((name) => !held.includes(name)),
    held,
  );
};

/** `start` drawn, then the end round on it, drawn too. */
function ended(kit: DescribedComponent[], start: Map<string, Variant[]>, draw: Draw) {
  const before = drawn(new Map(), start, draw);
  const round = endRound(kit, before, NOTHING);
  return { before, round, trial: drawn(before, round, draw) };
}

const codesOf = (round: Map<string, Variant[]>, name: string): string[] =>
  (round.get(name) ?? []).map((one) => one.example.code);

const inRoot = (root: string, name: string, words: string, more: string[] = []): Variant => ({
  example: ex(`<${root}><${name}>${words}</${name}></${root}>`, [root, ...more, name]),
  chain: [root],
});

// Each wrapper's state, one at a time.

const FINDER_WHOLE = ex('<Finder><FinderWait>Finder wait</FinderWait></Finder>', [
  'Finder',
  'FinderWait',
]);
const finders = [
  unit('Finder', {
    parts: ['FinderWait'],
    example: FINDER_WHOLE,
    props: [
      { name: 'loading', type: 'boolean' },
      { name: 'disabled', type: 'boolean' },
    ],
  }),
  unit('FinderWait', { example: FINDER_WHOLE }),
  unit('Badge'),
  unit('Ghost'),
];

/** The wait part renders only while its root is `loading`, and never in a disabled one. */
const finderDraw: Draw = (name, variant) => {
  if (name === 'Badge') return page(['Badge']);
  // React never mounts the ghost: its page shows nothing of it and has no key for it.
  if (name === 'Ghost') return page([]);
  return without(variant, /<Finder loading>/.test(variant.example.code) ? [] : ['FinderWait']);
};

test('emptyOf: an open component React mounted with nothing in layout; not one that drew, not one React never mounted', () => {
  const before = drawn(new Map(), firstRound(finders), finderDraw);
  assert.deepEqual(emptyOf(finders, before, NOTHING), ['FinderWait']);
});

test('a part that renders only in a state of its root draws with one optional boolean of the root on, alone', () => {
  const { round, trial } = ended(finders, firstRound(finders), finderDraw);
  const codes = codesOf(round, 'FinderWait');
  const whole = '<Finder loading><FinderWait>Finder wait</FinderWait></Finder>';
  assert.equal(codes.includes(whole), true);
  assert.equal(
    codes.includes('<Finder disabled><FinderWait>Finder wait</FinderWait></Finder>'),
    true,
  );
  assert.equal(
    codes.some((code) => code.includes('loading') && code.includes('disabled')),
    false,
  );
  assert.deepEqual(round.get('FinderWait')?.find((one) => one.example.code === whole)?.chain, [
    'Finder',
  ]);
  // What drew costs no page, and what React never mounted has no wrapper's state to try.
  assert.equal(round.has('Finder'), false);
  assert.equal(round.has('Badge'), false);
  assert.equal(
    codesOf(round, 'Ghost').some((code) => code.includes('<Finder')),
    false,
  );
  assert.equal(chosenExamples(finders, trial, NOTHING).get('FinderWait')?.code, whole);
  assert.deepEqual(openOf(finders, trial, NOTHING), ['Ghost']);
});

const COMBO_OPENING = '<Combo store={useCombo({ defaultOpened: true })}>';
const states = [
  unit('Scroller', {
    props: [{ name: 'type', type: 'enum', values: ['auto', 'always', 'hover'] }],
  }),
  unit('ScrollerBar'),
  unit('Combo', {
    full: ex(`${COMBO_OPENING}Combo</Combo>`, ['Combo', 'useCombo']),
    fullOpening: COMBO_OPENING,
  }),
  unit('ComboList'),
];
const statesStart = new Map<string, Variant[]>([
  ['Scroller', [{ example: ex('<Scroller>Scroller</Scroller>', ['Scroller']), chain: [] }]],
  ['ScrollerBar', [inRoot('Scroller', 'ScrollerBar', 'Scroller bar')]],
  ['Combo', [{ example: ex('<Combo>Combo</Combo>', ['Combo']), chain: [] }]],
  ['ComboList', [inRoot('Combo', 'ComboList', 'Combo list')]],
]);

/** The bar renders only for one value of its root's enum; the list only once its root's store starts open. */
const statesDraw: Draw = (_name, variant) => {
  const { code } = variant.example;
  return without(variant, [
    ...(code.includes('<Scroller type="always">') ? [] : ['ScrollerBar']),
    ...(code.includes(COMBO_OPENING) ? [] : ['ComboList']),
  ]);
};

test('a part draws with one value of an optional enum of its root, and with its root written whole (what a hook of the module makes, opened)', () => {
  const { before, round, trial } = ended(states, statesStart, statesDraw);
  assert.deepEqual(emptyOf(states, before, NOTHING), ['ScrollerBar', 'ComboList']);
  const bars = codesOf(round, 'ScrollerBar');
  for (const value of ['auto', 'always', 'hover']) {
    assert.equal(
      bars.includes(`<Scroller type="${value}"><ScrollerBar>Scroller bar</ScrollerBar></Scroller>`),
      true,
    );
  }
  const opened = `${COMBO_OPENING}<ComboList>Combo list</ComboList></Combo>`;
  const list = round.get('ComboList')?.find((one) => one.example.code === opened);
  assert.equal(list?.example.imports.includes('useCombo'), true);
  assert.deepEqual(openOf(states, trial, NOTHING), []);
});

// Where its family already draws: its `alone` as the last child of each kit element of each chosen
// example of the family.

const menus = [unit('Menu'), unit('MenuTrigger'), unit('MenuItem'), unit('MenuMark')];
const MENU_ITEM = ex('<Menu><MenuTrigger><MenuItem>Menu item</MenuItem></MenuTrigger></Menu>', [
  'Menu',
  'MenuTrigger',
  'MenuItem',
]);
const menusStart = new Map<string, Variant[]>([
  ['Menu', [{ example: ex('<Menu>Menu</Menu>', ['Menu']), chain: [] }]],
  ['MenuTrigger', [inRoot('Menu', 'MenuTrigger', 'Menu trigger')]],
  ['MenuItem', [{ example: MENU_ITEM, chain: ['Menu', 'MenuTrigger'] }]],
  ['MenuMark', [inRoot('Menu', 'MenuMark', 'Menu mark')]],
]);

/** The mark renders only as a child of the item. */
const menusDraw: Draw = (_name, variant) => {
  const inItem = /<MenuItem>(?:(?!<\/MenuItem>)[\s\S])*<MenuMark>/.test(variant.example.code);
  return without(variant, inItem ? [] : ['MenuMark']);
};

test('a part that renders only inside an item a trigger holds draws in the item of the chosen example that holds one', () => {
  const { round, trial } = ended(menus, menusStart, menusDraw);
  const whole =
    '<Menu><MenuTrigger><MenuItem>Menu item<MenuMark>Menu mark</MenuMark></MenuItem></MenuTrigger></Menu>';
  const inItem = round.get('MenuMark')?.find((one) => one.example.code === whole);
  assert.deepEqual([...(inItem?.example.imports ?? [])].sort(), [
    'Menu',
    'MenuItem',
    'MenuMark',
    'MenuTrigger',
  ]);
  // The other elements of that example, and the other chosen examples of the family, hold it too.
  const codes = codesOf(round, 'MenuMark');
  assert.equal(codes.includes('<Menu>Menu<MenuMark>Menu mark</MenuMark></Menu>'), true);
  assert.equal(
    codes.includes(
      '<Menu><MenuTrigger><MenuItem>Menu item</MenuItem><MenuMark>Menu mark</MenuMark></MenuTrigger></Menu>',
    ),
    true,
  );
  assert.equal(chosenExamples(menus, trial, NOTHING).get('MenuMark')?.code, whole);
  assert.deepEqual(openOf(menus, trial, NOTHING), []);
});

const TRAIL_LINK = '<TrailLink href="#">Trail link</TrailLink>';
const trails = [
  unit('Trail'),
  unit('TrailLink', {
    opening: '<TrailLink href="#">',
    alone: ex(TRAIL_LINK, ['TrailLink']),
    example: ex(TRAIL_LINK, ['TrailLink']),
  }),
  unit('TrailGap'),
  unit('Badge'),
];
const trailsStart = new Map<string, Variant[]>([
  ['Trail', [{ example: ex('<Trail>Trail</Trail>', ['Trail']), chain: [] }]],
  [
    'TrailLink',
    [
      {
        example: ex(`<Trail><ol>${TRAIL_LINK}</ol></Trail>`, ['Trail', 'TrailLink']),
        chain: ['Trail'],
      },
    ],
  ],
  ['TrailGap', [inRoot('Trail', 'TrailGap', 'Trail gap')]],
  ['Badge', [{ example: ex('<Badge>Badge</Badge>', ['Badge']), chain: [] }]],
]);

/** The gap renders only inside a link. */
const trailsDraw: Draw = (_name, variant) =>
  without(
    variant,
    /<TrailLink href="#">[^<]*<TrailGap>/.test(variant.example.code) ? [] : ['TrailGap'],
  );

test('the element it is put in may carry attributes and stand in a bare element; an example of another family holds nothing of it', () => {
  const { round, trial } = ended(trails, trailsStart, trailsDraw);
  const whole =
    '<Trail><ol><TrailLink href="#">Trail link<TrailGap>Trail gap</TrailGap></TrailLink></ol></Trail>';
  const codes = codesOf(round, 'TrailGap');
  assert.equal(codes.includes(whole), true);
  assert.equal(
    codes.some((code) => code.includes('<Badge')),
    false,
  );
  assert.equal(chosenExamples(trails, trial, NOTHING).get('TrailGap')?.code, whole);
});

// The family drawn whole, and past a block taller than the window: the second end round, only for
// what is still empty after the first.

/** `start` drawn, the end round drawn, then the second end round drawn. */
function endedTwice(kit: DescribedComponent[], start: Map<string, Variant[]>, draw: Draw) {
  const first = ended(kit, start, draw).trial;
  const round = wholeFamily(kit, first, NOTHING);
  return { first, round, trial: drawn(first, round, draw) };
}

const navs = [
  unit('Nav', { props: [{ name: 'defaultValue', type: 'string' }] }),
  unit('NavList'),
  unit('NavTrigger'),
  unit('NavMark'),
  unit('Badge'),
];
const navsStart = new Map<string, Variant[]>([
  ['Nav', [{ example: ex('<Nav>Nav</Nav>', ['Nav']), chain: [] }]],
  ['NavList', [inRoot('Nav', 'NavList', 'Nav list')]],
  ['NavTrigger', [inRoot('Nav', 'NavTrigger', 'Nav trigger')]],
  ['NavMark', [inRoot('Nav', 'NavMark', 'Nav mark')]],
  ['Badge', [{ example: ex('<Badge>Badge</Badge>', ['Badge']), chain: [] }]],
]);

/** The mark renders only inside the list, beside a trigger, once the root has its initial value. */
const navsDraw: Draw = (_name, variant) => {
  const { code } = variant.example;
  const draws =
    /<Nav defaultValue=/.test(code) &&
    code.includes('<NavTrigger>') &&
    /<NavList>(?:(?!<\/NavList>)[\s\S])*<NavMark>/.test(code);
  return without(variant, draws ? [] : ['NavMark']);
};

test('a part that needs its list, a trigger and the root’s value together draws in the family drawn whole, in the second end round', () => {
  const { first, round, trial } = endedTwice(navs, navsStart, navsDraw);
  // No chosen example holds list and trigger together: the first end round leaves it empty.
  assert.deepEqual(emptyOf(navs, first, NOTHING), ['NavMark']);
  assert.deepEqual([...round.keys()], ['NavMark']);
  const chosen = chosenExamples(navs, trial, NOTHING).get('NavMark');
  assert.equal(chosen?.code.includes('<NavList>Nav list'), true);
  assert.equal(chosen?.code.includes('<NavTrigger>Nav trigger</NavTrigger>'), true);
  assert.deepEqual([...(chosen?.imports ?? [])].sort(), [
    'Nav',
    'NavList',
    'NavMark',
    'NavTrigger',
  ]);
  assert.deepEqual(openOf(navs, trial, NOTHING), []);
});

const LEDGER_TAGS: Record<string, string> = { Ledger: 'table', LedgerRow: 'tr', LedgerCell: 'td' };
const ledgers = [unit('Ledger'), unit('LedgerRow'), unit('LedgerCell'), unit('LedgerMark')];
const ledgersStart = new Map<string, Variant[]>([
  ['Ledger', [{ example: ex('<Ledger>Ledger</Ledger>', ['Ledger']), chain: [] }]],
  [
    'LedgerRow',
    [
      {
        example: ex('<Ledger><tbody><LedgerRow>Ledger row</LedgerRow></tbody></Ledger>', [
          'Ledger',
          'LedgerRow',
        ]),
        chain: ['Ledger'],
      },
    ],
  ],
  [
    'LedgerCell',
    [
      {
        // The cell drew in a bare row: no chosen example holds it in the kit's row.
        example: ex(
          '<Ledger><tbody><tr><LedgerCell>Ledger cell</LedgerCell></tr></tbody></Ledger>',
          ['Ledger', 'LedgerCell'],
        ),
        chain: ['Ledger'],
      },
    ],
  ],
  ['LedgerMark', [inRoot('Ledger', 'LedgerMark', 'Ledger mark')]],
]);

/** The mark renders only in a cell that stands in the kit's row; the marks land on a table's parts. */
const ledgersDraw: Draw = (_name, variant) => {
  const draws = /<LedgerRow>(?:(?!<\/LedgerRow>)[\s\S])*<LedgerCell>[^<]*<LedgerMark>/.test(
    variant.example.code,
  );
  const drew = without(variant, draws ? [] : ['LedgerMark']);
  const names = Object.keys(drew.tags);
  return names.length === 0
    ? drew
    : {
        ...drew,
        tags: Object.fromEntries(names.map((name) => [name, LEDGER_TAGS[name] ?? 'div'])),
      };
};

test('in the family drawn whole, a member HTML lets stand only in a row is written inside the member that draws the row', () => {
  const { first, trial } = endedTwice(ledgers, ledgersStart, ledgersDraw);
  assert.deepEqual(emptyOf(ledgers, first, NOTHING), ['LedgerMark']);
  const code = chosenExamples(ledgers, trial, NOTHING).get('LedgerMark')?.code ?? '';
  assert.equal(
    code.includes(
      '<LedgerRow>Ledger row<LedgerCell>Ledger cell<LedgerMark>Ledger mark</LedgerMark></LedgerCell></LedgerRow>',
    ),
    true,
  );
  assert.equal(code.includes('<tr>'), false);
  assert.deepEqual(openOf(ledgers, trial, NOTHING), []);
});

// The states are written on the first mounted, empty try that stands in a wrapper, and that
// wrapper is also tried written whole with nothing in it: it may draw its own parts from its data.

const GRID_OPENING = '<Grid rows={[1]}>';
const gridOf = (props: DescribedComponent['props'] = []) =>
  unit('Grid', {
    props,
    full: ex(`${GRID_OPENING}Grid</Grid>`, ['Grid']),
    fullOpening: GRID_OPENING,
  });
const cellStart = new Map<string, Variant[]>([
  [
    'Cell',
    [
      { example: ex('<Cell>Cell</Cell>', ['Cell']), chain: [] },
      { example: ex('<Grid><Cell>Cell</Cell></Grid>', ['Grid', 'Cell']), chain: ['Grid'] },
    ],
  ],
]);

/** The cell is mounted and empty wherever it stands. */
const cellDraw: Draw = (_name, variant) => without(variant, ['Cell']);

test('the states are written on the first empty try that stands in a wrapper, and the wrapper is tried closed', () => {
  const kit = [unit('Cell'), gridOf([{ name: 'loading', type: 'boolean' }])];
  const { round } = ended(kit, cellStart, cellDraw);
  const codes = codesOf(round, 'Cell');
  assert.equal(codes.includes('<Grid rows={[1]}><Cell>Cell</Cell></Grid>'), true);
  assert.equal(codes.includes('<Grid loading><Cell>Cell</Cell></Grid>'), true);
  assert.equal(codes.includes('<Grid rows={[1]} />'), true);
});

test('a wrapper whose children are required is not written closed; a try with no wrapper has no states', () => {
  const kit = [unit('Cell'), gridOf([{ name: 'children', type: 'node', required: true }])];
  const { round } = ended(kit, cellStart, cellDraw);
  assert.equal(codesOf(round, 'Cell').includes('<Grid rows={[1]} />'), false);
  const alone = new Map<string, Variant[]>([
    ['Cell', [{ example: ex('<Cell>Cell</Cell>', ['Cell']), chain: [] }]],
  ]);
  assert.equal(
    codesOf(ended([unit('Cell'), gridOf()], alone, cellDraw).round, 'Cell').some((code) =>
      code.includes('<Grid'),
    ),
    false,
  );
});

// A root that maps its items by what the part's function returns asks React for a key there.

test('a root written whole holds the part as it is and written whole; a part with no whole form is tried there once', () => {
  const opening = '<Basket items={[1]}>';
  const plain = '<BasketEach>{() => <span>Basket each</span>}</BasketEach>';
  const keyed = '<BasketEach>{() => <span key="Basket each">Basket each</span>}</BasketEach>';
  const kit = [
    unit('Basket', { full: ex(`${opening}Basket</Basket>`, ['Basket']), fullOpening: opening }),
    unit('BasketEach', {
      alone: ex(plain, ['BasketEach']),
      full: ex(keyed, ['BasketEach', 'keyOf']),
    }),
    unit('BasketSum'),
  ];
  const start = new Map<string, Variant[]>([
    ['Basket', [{ example: ex('<Basket>Basket</Basket>', ['Basket']), chain: [] }]],
    [
      'BasketEach',
      [{ example: ex(`<Basket>${plain}</Basket>`, ['Basket', 'BasketEach']), chain: ['Basket'] }],
    ],
    ['BasketSum', [inRoot('Basket', 'BasketSum', 'Basket sum')]],
  ]);
  const whole = `${opening}${keyed}</Basket>`;
  const draw: Draw = (_name, variant) => {
    const { code } = variant.example;
    // Without the key React's one error spoils the page.
    if (code === `${opening}${plain}</Basket>`) return { ...page(['BasketEach']), clean: false };
    return without(variant, code === whole ? [] : ['BasketEach', 'BasketSum']);
  };
  const { round, trial } = ended(kit, start, draw);
  assert.equal(codesOf(round, 'BasketEach').includes(`${opening}${plain}</Basket>`), true);
  const chosen = chosenExamples(kit, trial, NOTHING).get('BasketEach');
  assert.deepEqual(chosen, ex(whole, ['Basket', 'BasketEach', 'keyOf']));
  assert.equal(codesOf(round, 'BasketSum').filter((code) => code.startsWith(opening)).length, 1);
});

// One that needs both a state of its holder and something to hold.

test('a part whose example holds nothing is tried holding a button in each holder it was mounted in, their flags on; one that holds its words is not', () => {
  const kit = [
    ...['Entry', 'Choice'].map((name) =>
      unit(name, {
        props: [
          { name: 'invalid', type: 'boolean' },
          { name: 'wide', type: 'boolean' },
        ],
      }),
    ),
    unit('EntryNote', { alone: ex('<EntryNote />', ['EntryNote']) }),
    unit('EntryHint'),
  ];
  const noteIn = (root: string): Variant => ({
    example: ex(`<${root}><EntryNote /></${root}>`, [root, 'EntryNote']),
    chain: [root],
  });
  const start = new Map<string, Variant[]>([
    ['EntryNote', [noteIn('Entry'), noteIn('Choice'), noteIn('Entry')]],
    ['EntryHint', [inRoot('Entry', 'EntryHint', 'Entry hint')]],
  ]);
  const held = '<EntryNote><button type="button">Entry note</button></EntryNote>';
  const whole = `<Choice invalid wide>${held}</Choice>`;
  const draw: Draw = (_name, variant) =>
    without(variant, variant.example.code === whole ? [] : ['EntryNote', 'EntryHint']);
  const { round, trial } = ended(kit, start, draw);
  assert.deepEqual(
    codesOf(round, 'EntryNote').filter((code) => code.includes('<button')),
    [`<Entry invalid wide>${held}</Entry>`, whole],
  );
  assert.equal(
    codesOf(round, 'EntryHint').some((code) => code.includes('<button')),
    false,
  );
  assert.equal(chosenExamples(kit, trial, NOTHING).get('EntryNote')?.code, whole);
});

test('one that provides a context and declares no children is given its words as a child, drawn when they show; one that provides nothing, or declares children, is not', () => {
  const store = (name: string, props: DescribedComponent['props'] = []): DescribedComponent => {
    const alone = ex(`<${name} value={useStore()} />`, [name, 'useStore']);
    return unit(name, { opening: null, example: alone, alone, bare: alone, props });
  };
  const kit = [
    store('TrayStore'),
    store('Idler'),
    store('Mapper', [{ name: 'children', type: 'callback' }]),
  ];
  const draw: Draw = (name, variant) => ({
    ...page([], [name]),
    provides: name === 'Idler' ? {} : { [name]: [3] },
    text: variant.example.code.includes('children:') ? 'Tray store' : '',
  });
  const { round, trial } = ended(kit, firstRound(kit), draw);
  const code = '<TrayStore {...{ children: "Tray store" }} value={useStore()} />';
  assert.deepEqual(
    round.get('TrayStore')?.filter((one) => one.shows !== undefined),
    [{ example: ex(code, ['TrayStore', 'useStore']), chain: [], shows: 'Tray store' }],
  );
  for (const name of ['Idler', 'Mapper']) {
    assert.equal(
      codesOf(round, name).some((one) => one.includes('children:')),
      false,
    );
  }
  assert.equal(chosenExamples(kit, trial, NOTHING).get('TrayStore')?.code, code);
});

const TALL = '<div style={{ height: "200vh" }} />';
const pickers = [
  unit('Picker'),
  unit('PickerList'),
  unit('PickerMore'),
  unit('PickerLess'),
  unit('PickerNever'),
];
const pickersStart = new Map<string, Variant[]>([
  ['Picker', [{ example: ex('<Picker>Picker</Picker>', ['Picker']), chain: [] }]],
  ['PickerList', [inRoot('Picker', 'PickerList', 'Picker list')]],
  ['PickerMore', [inRoot('Picker', 'PickerMore', 'Picker more')]],
  ['PickerLess', [inRoot('Picker', 'PickerLess', 'Picker less')]],
  ['PickerNever', [inRoot('Picker', 'PickerNever', 'Picker never')]],
]);

/** One button renders only right after a block taller than the window, the other only in a list that starts with one. */
const pickersDraw: Draw = (_name, variant) => {
  const { code } = variant.example;
  const more = code.includes(`${TALL}<PickerMore>`);
  const less =
    code.includes(`<PickerList>${TALL}`) &&
    /<PickerList>(?:(?!<\/PickerList>)[\s\S])*<PickerLess>/.test(code);
  return without(variant, [
    ...(more ? [] : ['PickerMore']),
    ...(less ? [] : ['PickerLess']),
    'PickerNever',
  ]);
};

test('a button that renders only past a tall block draws with one right before it, another with one first in what holds it; one that never renders stays open', () => {
  const { first, round, trial } = endedTwice(pickers, pickersStart, pickersDraw);
  assert.deepEqual(emptyOf(pickers, first, NOTHING), ['PickerMore', 'PickerLess', 'PickerNever']);
  assert.equal(round.has('Picker'), false);
  assert.equal(round.has('PickerList'), false);
  const chosen = chosenExamples(pickers, trial, NOTHING);
  assert.equal(chosen.get('PickerMore')?.code.includes(`${TALL}<PickerMore>`), true);
  assert.equal(chosen.get('PickerLess')?.code.includes(`<PickerList>${TALL}`), true);
  assert.deepEqual(openOf(pickers, trial, NOTHING), ['PickerNever']);
});
