import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  firstRound,
  nextRound,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import { unmarkedCandidates } from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { CLEAN, drawing, drawn, THREW, unit } from '../../../fixtures/react-trial.ts';

const SHOWN_DIRTY = drawing({ shown: true, clean: false });

const group = unit('Group');
const layer = unit('Layer');
const solid = unit('Solid');
const empty = unit('Empty', { example: null, alone: null, opening: null, bare: null });
const rescued = unit('Rescued');
const seen = unit('Seen');
const kit = [group, layer, solid, empty, rescued, seen];

/** Round 0 drawn: Group threw, Layer showed with a console error, the rest drew clean. */
const round0 = drawn(new Map(), firstRound(kit), (name) => {
  if (name === 'Group') return THREW;
  if (name === 'Layer') return SHOWN_DIRTY;
  return name === 'Rescued' || name === 'Seen' ? THREW : CLEAN;
});

test('unmarkedCandidates: a component whose alone drew and was not shown, or shown and not clean, is named', () => {
  assert.deepEqual(unmarkedCandidates([group, layer, solid], round0, new Set()), [
    'Group',
    'Layer',
  ]);
});

test('unmarkedCandidates: leaves out a clean alone, no alone, one already chosen and one already probed', () => {
  // Rescued threw alone, then a later variant drew clean: it is chosen already.
  const later = drawn(round0, nextRound(kit, round0, new Set()), (name, variant) =>
    name === 'Rescued' && variant.example.code !== rescued.alone?.code ? CLEAN : THREW,
  );
  const names = unmarkedCandidates(kit, later, new Set(['Seen']));
  assert.equal(names.includes('Solid'), false);
  assert.equal(names.includes('Empty'), false);
  assert.equal(names.includes('Rescued'), false);
  assert.equal(names.includes('Seen'), false);
  assert.equal(names.includes('Group'), true);
  assert.equal(names.includes('Layer'), true);
});
