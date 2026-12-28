// The model round: a component that a boolean model or its own method opens is tried open right after
// its compiled example, and one with another model is given a value. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  DescribedComponent,
  DescribedProp,
} from '../../../../../src/compile/domain/described.ts';
import {
  firstRound,
  nextRound,
  type Trial,
  type Variant,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import { pushed } from '../../../../../src/compile/domain/front/react/trial/variants.ts';
import {
  chosenExamples,
  openedUnmarked,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import type { Push } from '../../../../../src/compile/domain/type-facts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  EMPTY,
  ex,
  NO_MARKS,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** A model `name` of this kind: the prop and its callback. */
const model = (name: string, type: DescribedProp['type']): DescribedProp[] => [
  { name, type },
  { name: `onUpdate${name.charAt(0).toUpperCase()}${name.slice(1)}`, type: 'callback' },
];

const zero = (kit: DescribedComponent[], draw: Draw): Trial =>
  drawn(new Map(), firstRound(kit), draw);

const codesOf = (round: Map<string, Variant[]>, name: string): string[] =>
  (round.get(name) ?? []).map((one) => one.example.code);

const PANEL = unit('Panel', {
  props: [
    ...model('visible', 'boolean'),
    ...model('wide', 'boolean'),
    { name: 'modal', type: 'boolean' },
  ],
});
const OPEN = '<Panel visible>Panel</Panel>';

test('models: one that drew nothing is tried with each boolean model alone on, before any other round, and its part stands in it so opened (Panel, PanelTitle)', () => {
  const kit = [PANEL, unit('PanelTitle')];
  const draw: Draw = (name, { example }) => {
    const open = example.code.includes('<Panel visible>');
    if (name === 'Panel') return open ? { ...CLEAN, provides: { Panel: [2] } } : EMPTY;
    return open ? CLEAN : drawing({ missing: [2] });
  };
  const round = nextRound(kit, zero(kit, draw), NOTHING);
  assert.deepEqual([...round.keys()], ['Panel']);
  assert.deepEqual(codesOf(round, 'Panel'), [OPEN, '<Panel wide>Panel</Panel>']);
  // Nothing more is asked of it.
  assert.equal(triedOf(kit, draw, 'Panel').length, 2);
  const chosen = chosenExamples(kit, untilDone(kit, draw), NOTHING);
  assert.equal(chosen.get('Panel')?.code, OPEN);
  assert.equal(
    chosen.get('PanelTitle')?.code,
    '<Panel visible><PanelTitle>Panel title</PanelTitle></Panel>',
  );
});

test('models: one drawn closed, its class on nothing with a box, is tried open and keeps the closed example only when the open one draws nothing (Panel)', () => {
  const closed = drawing({ shown: true, clean: true, classed: ['Panel'] });
  const kept = (open: typeof closed): string | undefined => {
    const draw: Draw = (_name, { example }) => (example.code === OPEN ? open : closed);
    return chosenExamples([PANEL], untilDone([PANEL], draw), NOTHING).get('Panel')?.code;
  };
  assert.equal(kept({ ...closed, rendered: { Panel: 'div' } }), OPEN);
  assert.equal(kept(THREW), '<Panel>Panel</Panel>');
  // One whose mark has a box is asked nothing.
  const box = zero([PANEL], () => drawing({ shown: true, clean: true, tags: { Panel: 'div' } }));
  assert.equal(nextRound([PANEL], box, NOTHING).size, 0);
});

test('models: one that opens with no mark landed is written unmarked at once (Panel)', () => {
  const draw: Draw = (_name, { example }) =>
    example.code === OPEN
      ? drawing({ shown: true, clean: true, tags: NO_MARKS, rendered: { Panel: 'div' } })
      : EMPTY;
  const before = zero([PANEL], draw);
  assert.deepEqual(openedUnmarked([PANEL], before, NOTHING), []);
  const after = drawn(before, nextRound([PANEL], before, NOTHING), draw);
  assert.deepEqual(openedUnmarked([PANEL], after, NOTHING), ['Panel']);
  const unmarked = new Set(['Panel']);
  assert.equal(chosenExamples([PANEL], after, unmarked).get('Panel')?.code, OPEN);
  assert.equal(nextRound([PANEL], after, unmarked).size, 0);
});

test('models: one that did not draw clean is given a value for each other model by its kind; one that did is not (Dial)', () => {
  const dial = unit('Dial', {
    props: [
      ...model('modelValue', 'number'),
      ...model('unit', 'string'),
      ...model('range', 'union'),
      { name: 'step', type: 'number' },
    ],
  });
  const first = nextRound(
    [dial],
    zero([dial], () => drawing({ shown: true })),
    NOTHING,
  );
  assert.deepEqual(codesOf(first, 'Dial'), ['<Dial modelValue={0} unit="unit">Dial</Dial>']);
  const clean = nextRound(
    [dial],
    zero([dial], () => EMPTY),
    NOTHING,
  );
  assert.deepEqual(codesOf(clean, 'Dial'), ['<Dial />']);
});

test('models: one that did not draw clean and whose model no type settles is given a number (Gauge)', () => {
  const gauge = unit('Gauge', {
    props: model('modelValue', 'union'),
    open: ['props.modelValue'],
  });
  const draw: Draw = (_name, { example }) =>
    example.code.includes('modelValue={0}') ? CLEAN : drawing({ shown: true });
  const after = untilDone([gauge], draw);
  assert.equal(
    chosenExamples([gauge], after, NOTHING).get('Gauge')?.code,
    '<Gauge modelValue={0}>Gauge</Gauge>',
  );
});

test('models: the method that shows a component is tried in the same round; a component with neither goes on as before (Balloon, Plain)', () => {
  const show: Push = { of: 'ref', path: ['show'], argument: 'event' };
  const balloon = unit('Balloon', { pushes: [show] });
  const plain = unit('Plain', { props: [{ name: 'visible', type: 'boolean' }] });
  const round = nextRound(
    [balloon, plain],
    zero([balloon, plain], () => EMPTY),
    NOTHING,
  );
  assert.deepEqual([...round.keys()], ['Balloon']);
  assert.deepEqual(codesOf(round, 'Balloon'), [
    pushed(balloon, '<Balloon>Balloon</Balloon>', show).code,
  ]);
  const alone = nextRound(
    [plain],
    zero([plain], () => EMPTY),
    NOTHING,
  );
  assert.deepEqual(alone.get('Plain'), [{ example: ex('<Plain />', ['Plain']), chain: [] }]);
});
