// A part of a table that draws only in a whole one: a table refuses a row whose cells are not as
// many as its columns, and one with no column that heads its rows. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endRound } from '../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import { firstRound } from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  openOf,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { CLEAN, type Draw, drawing, drawn, THREW, unit } from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

const TAGS: Record<string, string> = {
  Ledger: 'div',
  LedgerSheet: 'table',
  LedgerHead: 'thead',
  LedgerTitle: 'th',
  LedgerBody: 'tbody',
  LedgerRow: 'tr',
  LedgerStretch: 'div',
  // A family with no part that draws a row.
  Roster: 'table',
  RosterHead: 'thead',
  RosterTitle: 'th',
  RosterBody: 'tbody',
};

const kit = [
  ...Object.keys(TAGS).map((name) =>
    unit(name, name === 'LedgerTitle' ? { props: [{ name: 'leads', type: 'boolean' }] } : {}),
  ),
  unit('LedgerCell'),
  unit('LedgerGrip'),
  unit('RosterCell'),
];

/** The cell draws in a row under a column that heads the rows. */
const IN_ROW =
  '<LedgerSheet><LedgerHead><LedgerTitle leads>Ledger title</LedgerTitle></LedgerHead><LedgerBody><LedgerRow><LedgerCell>Ledger cell</LedgerCell></LedgerRow></LedgerBody></LedgerSheet>';

/** The grip draws in such a column, of a table in the part of the family it asks for. */
const IN_COLUMN =
  '<LedgerStretch><LedgerSheet><LedgerHead><LedgerTitle leads><LedgerGrip>Ledger grip</LedgerGrip></LedgerTitle></LedgerHead><LedgerBody /></LedgerSheet></LedgerStretch>';

const draw: Draw = (name, variant) => {
  const tag = TAGS[name];
  if (tag !== undefined) return drawing({ shown: true, clean: true, tags: { [name]: tag } });
  return [IN_ROW, IN_COLUMN].includes(variant.example.code) ? CLEAN : THREW;
};

test('an open part is tried in a row and in the heading column of one whole table of the family’s own parts, plain and inside each other part that may hold the table; none in a family that lacks a level', () => {
  const before = drawn(new Map(), firstRound(kit), draw);
  const round = endRound(kit, before, NOTHING);
  const cells = (round.get('LedgerCell') ?? []).map((one) => one.example.code);
  assert.equal(cells[0], IN_ROW);
  assert.equal(cells.includes(`<LedgerStretch>${IN_ROW}</LedgerStretch>`), true);
  // The root and the other two parts that stand in no table: each of the two tables four times.
  assert.equal(cells.length, 8);
  assert.equal(round.has('RosterCell'), false);
  const trial = drawn(before, round, draw);
  const chosen = chosenExamples(kit, trial, NOTHING);
  assert.equal(chosen.get('LedgerCell')?.code, IN_ROW);
  assert.equal(chosen.get('LedgerGrip')?.code, IN_COLUMN);
  assert.deepEqual([...(chosen.get('LedgerGrip')?.imports ?? [])].sort(), [
    'LedgerBody',
    'LedgerGrip',
    'LedgerHead',
    'LedgerSheet',
    'LedgerStretch',
    'LedgerTitle',
  ]);
  assert.deepEqual(openOf(kit, trial, NOTHING), ['RosterCell']);
});
