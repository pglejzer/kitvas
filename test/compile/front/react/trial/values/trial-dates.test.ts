// A date in place of the words of a string: a page that formats one throws on words. Every name is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withDates } from '../../../../../../src/compile/domain/front/react/trial/variants.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  ex,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const DAY = '2026-01-15';
const BILLS = '<Bills bills={[{ id: "a", title: "title", due: "due" }]} today="today" />';

/** `Bills` draws once `needed` stand in it, and throws `error` before. */
function bills(error: string, needed: string[]): { kept: string | undefined; codes: string[] } {
  const example = ex(BILLS, ['Bills']);
  const kit = [unit('Bills', { example, alone: example })];
  const draw: Draw = (_, { example: { code } }) =>
    needed.every((one) => code.includes(one)) ? CLEAN : drawing({ shown: false, errors: [error] });
  return {
    kept: chosenExamples(kit, untilDone(kit, draw), new Set()).get('Bills')?.code,
    codes: triedOf(kit, draw, 'Bills').map((variant) => variant.example.code),
  };
}

test('a component that throws on words where a date belongs is kept with a date in the strings that need one', () => {
  const one = [`today="${DAY}"`];
  const both = [`due: "${DAY}"`, ...one];
  for (const said of ['RangeError: Invalid time value', '"today" is an Invalid Date']) {
    assert.equal(
      bills(said, one).kept,
      `<Bills bills={[{ id: "a", title: "title", due: "due" }]} today="${DAY}" />`,
    );
  }
  assert.equal(
    bills(
      'RangeError: Value need to be finite number for Intl.RelativeTimeFormat.prototype.format()',
      both,
    ).kept,
    `<Bills bills={[{ id: "a", title: "title", due: "${DAY}" }]} today="${DAY}" />`,
  );
});

test('another error puts no date in place of words', () => {
  const { codes } = bills('TypeError: bills.map is not a function', [DAY]);
  assert.ok(!codes.some((code) => code.includes(DAY)), codes.join('\n'));
});

test('dates take the place of one string, of two, then of all; a string that is no name keeps its own', () => {
  const code = '<Row from="from" to="to" by="Ann" item={{ last: "last" }} />';
  const having = (...names: string[]): string =>
    names.reduce((out, name) => out.replace(`"${name}"`, `"${DAY}"`), code);
  assert.deepEqual(withDates(code), [
    having('from'),
    having('to'),
    having('last'),
    having('from', 'to'),
    having('from', 'last'),
    having('to', 'last'),
    having('from', 'to', 'last'),
  ]);
  assert.deepEqual(withDates('<Row by="Ann" />'), []);
});
