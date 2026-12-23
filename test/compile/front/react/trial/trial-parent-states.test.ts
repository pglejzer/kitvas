// The end round for a component no example can be written for (`alone` is null) whose name parent
// draws it in one of its states: the parent's example in that state stands for it, written unmarked.
// Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endRound } from '../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import { firstRound } from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  lateUnmarked,
  openOf,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { type Draw, drawing, drawn, unit } from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** A part whose required value nothing can make: no example of its own. */
const lost = (name: string) =>
  unit(name, { example: null, alone: null, bare: null, opening: null, full: null });

const kit = [
  unit('Board', {
    props: [
      { name: 'mode', type: 'enum', values: ['grid', 'list'] },
      { name: 'dense', type: 'boolean' },
    ],
  }),
  lost('BoardCell'),
  lost('BoardGhost'),
];

/** The cell is drawn by the board only in its `list` mode; the ghost never. */
const draw: Draw = (_name, variant) =>
  drawing({
    shown: true,
    clean: true,
    tags: { Board: 'div' },
    rendered: {
      Board: 'div',
      ...(variant.example.code.includes('mode="list"') ? { BoardCell: 'div' } : {}),
    },
  });

test('a part with no example is tried in its name parent example with each enum value and each flag, one at a time', () => {
  const before = drawn(new Map(), firstRound(kit), draw);
  const codes = (endRound(kit, before, NOTHING).get('BoardCell') ?? []).map(
    (one) => one.example.code,
  );
  assert.equal(
    codes.some((code) => code.includes('<Board mode="list"')),
    true,
  );
  assert.equal(
    codes.some((code) => code.includes('<Board mode="grid"')),
    true,
  );
  assert.equal(
    codes.some((code) => code.includes('<Board dense')),
    true,
  );
  assert.equal(
    codes.some((code) => code.includes('mode=') && code.includes('dense')),
    false,
  );
});

test('the part is kept with the parent example in the state that draws it, written unmarked; one the parent never draws stays open', () => {
  const before = drawn(new Map(), firstRound(kit), draw);
  const trial = drawn(before, endRound(kit, before, NOTHING), draw);
  const late = new Set(lateUnmarked(kit, trial, NOTHING));
  assert.deepEqual([...late], ['BoardCell']);
  assert.match(chosenExamples(kit, trial, late).get('BoardCell')?.code ?? '', /<Board mode="list"/);
  assert.deepEqual(openOf(kit, trial, late), ['BoardGhost']);
});

test('a part with an example of its own is not tried in its parent states', () => {
  const own = [kit[0], unit('BoardCell')].flatMap((c) => (c === undefined ? [] : [c]));
  const before = drawn(new Map(), firstRound(own), draw);
  const codes = (endRound(own, before, NOTHING).get('BoardCell') ?? []).map(
    (one) => one.example.code,
  );
  assert.equal(
    codes.some((code) => code.startsWith('<Board ')),
    false,
  );
});
