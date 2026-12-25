// Where phase one puts a component beside its name chain: under another parent its name may have,
// inside a holder as that one drew, in the element a holder holds, and a table cell in the place of
// what a function child returns. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  DescribedComponent,
  DescribedExample,
} from '../../../../../../src/compile/domain/described.ts';
import { endRound } from '../../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import { partRound } from '../../../../../../src/compile/domain/front/react/trial/late-rounds.ts';
import type { Drawing } from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  lateUnmarked,
  openOf,
} from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  ex,
  NO_MARKS,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** Each name of `codes` draws only as its code; the others draw at once. */
const onlyAs =
  (codes: Record<string, string>): Draw =>
  (name, variant) =>
    codes[name] === undefined || codes[name] === variant.example.code ? CLEAN : THREW;

const keptBy = (kit: DescribedComponent[], draw: Draw, name: string) =>
  chosenExamples(kit, untilDone(kit, draw), NOTHING).get(name);

// The longest prefix of a name may be a sibling: the parent is a shorter one, or a plural.

test('a part named after a sibling is tried beside it, under the plural of that sibling, both with one id (SlotPanel)', () => {
  const id = { name: 'id', type: 'string' as const };
  const kit = [
    unit('Slots'),
    unit('SlotList'),
    unit('Slot', { props: [id] }),
    unit('SlotPanel', { props: [id] }),
  ];
  const whole =
    '<Slots><SlotList><Slot id="id">Slot</Slot></SlotList><SlotPanel id="id">Slot panel</SlotPanel></Slots>';
  const draw = onlyAs({
    Slot: '<Slots><SlotList><Slot>Slot</Slot></SlotList></Slots>',
    SlotPanel: whole,
  });
  assert.deepEqual(
    keptBy(kit, draw, 'SlotPanel'),
    ex(whole, ['Slots', 'SlotList', 'Slot', 'SlotPanel']),
  );
});

test('a part named after a sibling is tried under a shorter prefix, and in what drew there (RackMoreItem)', () => {
  const kit = [unit('Rack'), unit('RackBody'), unit('RackMore'), unit('RackMoreItem')];
  const whole = '<Rack><RackBody><RackMoreItem>Rack more item</RackMoreItem></RackBody></Rack>';
  const draw = onlyAs({
    RackBody: '<Rack><RackBody>Rack body</RackBody></Rack>',
    RackMoreItem: whole,
  });
  assert.deepEqual(
    keptBy(kit, draw, 'RackMoreItem'),
    ex(whole, ['Rack', 'RackBody', 'RackMoreItem']),
  );
  const codes = triedOf(kit, draw, 'RackMoreItem').map((one) => one.example.code);
  assert.equal(codes.includes('<Rack><RackMoreItem>Rack more item</RackMoreItem></Rack>'), true);
});

// A holder with no opening holds nothing: its component is never put in it, but a holder that renders it keeps its own example.

test('a component is not put inside a holder with no opening, and that holder that renders it keeps its example (MenuBase)', () => {
  const menu = ex('<Menu items={[]} />', ['Menu']);
  const kit = [
    unit('Menu', { opening: null, example: menu, alone: menu, bare: null }),
    unit('MenuBase'),
  ];
  const draw: Draw = (name) =>
    name === 'Menu'
      ? drawing({ shown: true, clean: true, tags: { Menu: 'ul' }, rendered: { MenuBase: 'ul' } })
      : THREW;
  const codes = triedOf(kit, draw, 'MenuBase').map((one) => one.example.code);
  assert.equal(
    codes.some((code) => code.startsWith('<Menu ') && code.includes('<MenuBase')),
    false,
  );
  assert.deepEqual(keptBy(kit, draw, 'MenuBase'), menu);
});

// What one holder needs of another stays only in the holder's own drawn example.

test('a part is tried inside its sibling as that one drew, in the flags of the root and without its render function, then the next part in it (DrawerSheet, DrawerBox)', () => {
  const opening = '<DrawerShade render={() => <div />}>';
  const kit = [
    unit('Drawer', { props: [{ name: 'open', type: 'boolean' }] }),
    unit('DrawerShade', {
      full: ex(`${opening}Drawer shade</DrawerShade>`, ['DrawerShade']),
      fullOpening: opening,
    }),
    unit('DrawerSheet'),
    unit('DrawerBox'),
  ];
  const sheet =
    '<Drawer open><DrawerShade><DrawerSheet>Drawer sheet</DrawerSheet></DrawerShade></Drawer>';
  const box =
    '<Drawer open><DrawerShade><DrawerSheet><DrawerBox>Drawer box</DrawerBox></DrawerSheet></DrawerShade></Drawer>';
  const draw = onlyAs({
    DrawerShade: `<Drawer open>${opening}Drawer shade</DrawerShade></Drawer>`,
    DrawerSheet: sheet,
    DrawerBox: box,
  });
  assert.deepEqual(
    keptBy(kit, draw, 'DrawerSheet'),
    ex(sheet, ['Drawer', 'DrawerShade', 'DrawerSheet']),
  );
  assert.deepEqual(
    keptBy(kit, draw, 'DrawerBox'),
    ex(box, ['Drawer', 'DrawerShade', 'DrawerSheet', 'DrawerBox']),
  );
});

// A component that only watches its holder needs to stand in the element the holder holds.

const WATCHED = ex('<Spill><span><SpillWatch /></span></Spill>', ['Spill', 'SpillWatch']);

/** A holder whose page is `holder`, and its watcher, which observes only in the element it holds: played, then the end round. */
function spillEnded(holder: Drawing) {
  const spill = ex('<Spill><span /></Spill>', ['Spill']);
  const watch = ex('<SpillWatch />', ['SpillWatch']);
  const kit = [
    unit('Spill', {
      props: [{ name: 'children', type: 'element', required: true }],
      example: spill,
      alone: spill,
      bare: null,
    }),
    unit('SpillWatch', { opening: null, example: watch, alone: watch, bare: watch }),
  ];
  const draw: Draw = (name, variant) => {
    if (name === 'Spill') return holder;
    const observes = variant.example.code === WATCHED.code ? ['observes:mutation'] : [];
    const fired = observes.length > 0 && variant.act?.fire === true ? ['fired:mutation'] : [];
    return drawing({
      shown: true,
      clean: true,
      tags: NO_MARKS,
      rendered: { SpillWatch: '' },
      effects: { SpillWatch: [...observes, ...fired] },
    });
  };
  const before = untilDone(kit, draw);
  const round = endRound(kit, before, NOTHING);
  const acts = round.get('SpillWatch')?.filter((one) => one.act !== undefined);
  return { kit, acts, trial: drawn(before, round, draw) };
}

test('a part that observes only in the one host element its holder holds is drawn there with its observer fired (SpillWatch)', () => {
  const { kit, acts, trial } = spillEnded(CLEAN);
  assert.deepEqual(acts, [{ example: WATCHED, chain: ['Spill'], act: { fire: true } }]);
  assert.deepEqual(openOf(kit, trial, NOTHING), []);
});

test('the same part of a holder that lands no mark and shows nothing, which is written unmarked only at the end, is put in it in the end round, its observer fired (SpillWatch)', () => {
  const { kit, acts, trial } = spillEnded(
    drawing({
      shown: true,
      clean: true,
      tags: NO_MARKS,
      rendered: { Spill: 'span' },
      hosts: { Spill: ['span'] },
    }),
  );
  const beside = ex('<Spill><span /><SpillWatch /></Spill>', ['Spill', 'SpillWatch']);
  assert.deepEqual(
    acts,
    [beside, WATCHED].map((example) => ({ example, chain: ['Spill'], act: { fire: true } })),
  );
  const late = lateUnmarked(kit, trial, NOTHING);
  assert.deepEqual(late, ['Spill']);
  assert.deepEqual(openOf(kit, trial, new Set(late)), []);
  assert.deepEqual(chosenExamples(kit, trial, new Set(late)).get('SpillWatch'), WATCHED);
});

// A function child draws its element where the component puts it, which may be a table row.

/** A month's head, whose function child returns a span: the head puts it in a row. */
function headOf(cells: DescribedComponent[], whole: DescribedExample) {
  const head = ex('<MonthHead>{() => <span>Month head</span>}</MonthHead>', ['MonthHead']);
  const kit = [
    unit('Month'),
    unit('MonthHead', {
      props: [{ name: 'children', type: 'callback', required: true }],
      example: head,
      alone: head,
      bare: null,
    }),
    ...cells,
  ];
  const draw: Draw = (name, variant) => {
    if (name === 'Month') return drawing({ shown: true, clean: true, tags: { Month: 'table' } });
    if (name === 'MonthMark') return drawing({ shown: true, tags: { MonthMark: 'th' } });
    if (variant.example.code === whole.code) return CLEAN;
    return variant.chain.includes('Month')
      ? drawing({
          shown: true,
          tags: { MonthHead: 'thead' },
          errors: ['In HTML, <span> cannot be a child of <tr>.'],
        })
      : THREW;
  };
  return keptBy(kit, draw, 'MonthHead');
}

// Failed while only a sibling a late round drew was asked: the part stayed in a root that shows nothing.
test('a part is tried inside its parent as that one drew once a late round drew it, with what stands beside it (MemoAct)', () => {
  const kit = [unit('MemoProvider'), unit('MemoView'), unit('MemoRoot'), unit('MemoAct')];
  const names = ['MemoProvider', 'MemoView', 'MemoRoot'];
  const inside = (held: string) =>
    `<MemoProvider><MemoView>Memo view</MemoView><MemoRoot>${held}</MemoRoot></MemoProvider>`;
  const act = '<MemoAct>Memo act</MemoAct>';
  const bare = ex(`<MemoProvider><MemoRoot>${act}</MemoRoot></MemoProvider>`, ['MemoAct']);
  const nothing = drawing({ shown: true, clean: true, tags: NO_MARKS });
  const trial = drawn(
    new Map(),
    new Map([
      ['MemoRoot', [{ example: ex(inside('Memo root'), names), chain: ['MemoProvider'] }]],
      ['MemoAct', [{ example: bare, chain: ['MemoProvider', 'MemoRoot'] }]],
    ]),
    (name) => (name === 'MemoRoot' ? CLEAN : nothing),
  );
  const codes = partRound(kit, trial, NOTHING)
    .get('MemoAct')
    ?.map((one) => one.example.code);
  assert.ok(codes?.includes(inside(act)), `${codes}`);
});

test('a function child whose element may not stand where it is put returns the kit’s cell, or the bare one when the kit has none (MonthHead)', () => {
  const cell = ex(
    '<Month><MonthHead>{() => <MonthMark>Month mark</MonthMark>}</MonthHead></Month>',
    ['Month', 'MonthHead', 'MonthMark'],
  );
  assert.deepEqual(headOf([unit('MonthMark')], cell), cell);
  const bare = ex('<Month><MonthHead>{() => <th>Month head</th>}</MonthHead></Month>', [
    'Month',
    'MonthHead',
  ]);
  assert.deepEqual(headOf([], bare), bare);
});

// A plain element handed a prop it does not take gives way to a component that declares the prop.

/** A gauge that hands `arrowProps` to its child, which shows with `error` when it is a plain element. */
function gaugeKept(error: string) {
  const plain = ex('<Gauge><span>Gauge</span></Gauge>', ['Gauge']);
  const kit = [
    unit('Gauge', { example: plain, alone: plain }),
    unit('Hint', { props: [{ name: 'arrowProps', type: 'callback' }] }),
    unit('Tip', { props: [{ name: 'arrowProps', type: 'callback' }] }),
    unit('Plain'),
  ];
  const draw: Draw = (name, variant) => {
    if (name !== 'Gauge' || variant.example.code === '<Gauge><Tip>Tip</Tip></Gauge>') return CLEAN;
    return variant.example.code === plain.code ? drawing({ shown: true, errors: [error] }) : THREW;
  };
  return triedOf(kit, draw, 'Gauge').map((variant) => variant.example.code);
}

test('a plain element React refuses a prop on gives way to the closest component that declares it (Gauge)', () => {
  const codes = gaugeKept('React does not recognize the `arrowProps` prop on a DOM element.');
  assert.ok(codes.includes('<Gauge><Tip>Tip</Tip></Gauge>'), codes.join('\n'));
  assert.ok(!codes.includes('<Gauge><Hint>Hint</Hint></Gauge>'), codes.join('\n'));
});

test('a variant that showed with another error is left as it is (Gauge)', () => {
  const codes = gaugeKept('Each child in a list should have a unique "key" prop.');
  assert.ok(!codes.includes('<Gauge><Tip>Tip</Tip></Gauge>'), codes.join('\n'));
});
