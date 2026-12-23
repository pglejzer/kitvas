// How much a component is asked: only its own variants of both phases and its clean ones opened, by
// their initial state and by the mount, when one shows clean with something React made of it in
// layout, and, of what comes after its own, at most as many a round as it has tried so far. Every
// name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endRound } from '../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import type { Drawing } from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  lateUnmarked,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  ex,
  NO_MARKS,
  perRound,
  THREW,
  triedOf,
  unit,
  untilDone,
  withButton,
} from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

// The gate throws outside its rail and lands no mark in it. Its sibling, which draws, would give it
// more variants after its own four of phase one; its flags, both on, give it two of phase two, and
// its initial state, alone on, one for each that showed clean.
const rail = [
  unit('Rail'),
  unit('RailStop'),
  unit('RailGate', {
    props: [
      { name: 'wide', type: 'boolean' },
      { name: 'defaultOpen', type: 'boolean' },
    ],
  }),
];

/** The gate's page inside its rail is clean, and as `over` says. */
const gateDraw =
  (over: Partial<Drawing>): Draw =>
  (name, variant) => {
    if (name !== 'RailGate') return CLEAN;
    return variant.chain.includes('Rail')
      ? drawing({ shown: true, clean: true, tags: NO_MARKS, ...over })
      : THREW;
  };

const IN_RAIL = '<Rail><RailGate>Rail gate</RailGate></Rail>';
const OWN = [
  '<RailGate />',
  withButton('RailGate'),
  IN_RAIL,
  `<Rail>${withButton('RailGate')}</Rail>`,
];
const FLAGGED = '<RailGate wide defaultOpen>Rail gate</RailGate>';
const OPEN_IN_RAIL = '<Rail><RailGate defaultOpen>Rail gate</RailGate></Rail>';

test('a component that shows clean in its own chain with something of it in layout and no mark is asked its own variants of both phases and its clean ones with their initial state on, nothing else, and is written unmarked with the first such one', () => {
  for (const made of ['#text', 'button']) {
    const draw = gateDraw({ rendered: { RailGate: made } });
    assert.deepEqual(
      triedOf(rail, draw, 'RailGate').map((variant) => variant.example.code),
      [
        ...OWN,
        FLAGGED,
        `<Rail>${FLAGGED}</Rail>`,
        OPEN_IN_RAIL,
        `<Rail>${withButton('RailGate', '<RailGate defaultOpen>')}</Rail>`,
      ],
    );
    const trial = untilDone(rail, draw);
    assert.equal(endRound(rail, trial, NOTHING).has('RailGate'), false);
    const late = lateUnmarked(rail, trial, NOTHING);
    assert.deepEqual(late, ['RailGate']);
    assert.equal(chosenExamples(rail, trial, new Set(late)).get('RailGate')?.code, IN_RAIL);
  }
});

// What React makes of a closed overlay may be its trigger alone.

test('such a component whose mark lands only with its initial state on and no other flag keeps that example, marked', () => {
  const closed = gateDraw({ rendered: { RailGate: 'button' } });
  const draw: Draw = (name, variant) =>
    variant.example.code === OPEN_IN_RAIL ? CLEAN : closed(name, variant);
  const trial = untilDone(rail, draw);
  assert.deepEqual(lateUnmarked(rail, trial, NOTHING), []);
  assert.equal(chosenExamples(rail, trial, NOTHING).get('RailGate')?.code, OPEN_IN_RAIL);
});

test('such a component whose page holds a closed expander button is opened by the mount in the end round, asked nothing else there, and keeps that example when its mark lands', () => {
  const draw = gateDraw({ rendered: { RailGate: 'button' }, expands: true });
  const trial = untilDone(rail, draw);
  const round = endRound(rail, trial, NOTHING);
  const example = ex(IN_RAIL, ['Rail', 'RailGate']);
  assert.deepEqual(round.get('RailGate'), [{ example, chain: ['Rail'], opens: true }]);
  const opened = drawn(trial, round, () => CLEAN);
  assert.deepEqual(chosenExamples(rail, opened, NOTHING).get('RailGate'), {
    ...example,
    opens: true,
  });
});

test('a component whose page shows only its words, or that is clean with nothing of it in layout, is still asked the rest and the whole end round', () => {
  const pages: Partial<Drawing>[] = [
    { content: true, text: 'Rail gate' },
    { rendered: { RailGate: '' } },
    { rendered: { RailGate: 'div' }, silent: ['RailGate'] },
  ];
  for (const over of pages) {
    const draw = gateDraw(over);
    const codes = triedOf(rail, draw, 'RailGate').map((variant) => variant.example.code);
    assert.deepEqual(codes.slice(0, 4), OWN);
    assert.ok(
      codes.includes('<Rail><RailStop><RailGate>Rail gate</RailGate></RailStop></Rail>'),
      codes.join('\n'),
    );
    assert.equal(endRound(rail, untilDone(rail, draw), NOTHING).has('RailGate'), true);
  }
});

test('what comes after its own variants is asked in growing waves, none larger than what was tried, in one order, and the last one still draws', () => {
  const providers = ['Panel', 'Strip', 'Tile', 'Frame', 'Deck', 'Board'];
  const kit = [unit('Gauge'), ...providers.map((name) => unit(name))];
  const forms = ['<Gauge>Gauge</Gauge>', '<Gauge />', withButton('Gauge')];
  const inProviders = forms.flatMap((form) =>
    providers.map((name) => `<${name}>${form}</${name}>`),
  );
  const last = inProviders.at(-1);
  const draw: Draw = (name, variant) => {
    if (name !== 'Gauge') return drawing({ shown: true, clean: true, provides: { [name]: [7] } });
    return variant.example.code === last ? CLEAN : drawing({ missing: [7] });
  };
  // Round 0 and two of its own: three tried, then six, then twelve.
  assert.deepEqual(perRound(kit, draw, 'Gauge'), [1, 1, 3, 6, 9]);
  assert.deepEqual(
    triedOf(kit, draw, 'Gauge')
      .slice(2)
      .map((variant) => variant.example.code),
    inProviders,
  );
  assert.equal(chosenExamples(kit, untilDone(kit, draw), NOTHING).get('Gauge')?.code, last);
});
