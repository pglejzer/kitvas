// Phase one for a component the source passes on from another package: inside each component of
// that package that holds an element (`outer`), as it is and with samples. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../../src/compile/domain/described.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  ex,
  played,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const number = (name: string) => ({ name, type: 'number' as const });

const OUTER: DescribedComponent[] = [
  unit('Dial', { import: { from: 'dial-pack', name: 'Dial' }, props: [number('size')] }),
  unit('Ring', { import: { from: 'dial-pack', name: 'Ring' } }),
];

const TIP = unit('GaugeTip', { props: [number('gap')], outer: OUTER });

/** The codes tried that stand in a component of the other package. */
const inOuter = (kit: DescribedComponent[]): string[] =>
  triedOf(kit, () => THREW, 'GaugeTip')
    .map((variant) => variant.example.code)
    .filter((code) => code.startsWith('<Dial') || code.startsWith('<Ring'));

test('a passed-on part is tried inside each outer component, as it is, then both with their samples', () => {
  assert.deepEqual(inOuter([TIP]).slice(0, 4), [
    '<Dial><GaugeTip>Gauge tip</GaugeTip></Dial>',
    '<Dial size={1}><GaugeTip gap={1}>Gauge tip</GaugeTip></Dial>',
    '<Ring><GaugeTip>Gauge tip</GaugeTip></Ring>',
    '<Ring><GaugeTip gap={1}>Gauge tip</GaugeTip></Ring>',
  ]);
});

test('a passed-on part that draws only inside an outer component with its samples keeps that example, the outer one imported', () => {
  const code = '<Dial size={1}><GaugeTip gap={1}>Gauge tip</GaugeTip></Dial>';
  const trial = untilDone([TIP], (_, variant) => (variant.example.code === code ? CLEAN : THREW));
  assert.deepEqual(
    chosenExamples([TIP], trial, new Set()).get('GaugeTip'),
    ex(code, ['Dial', 'GaugeTip']),
  );
});

test('a passed-on part that draws at round 0 is tried in no outer component', () => {
  assert.deepEqual(played([TIP], () => CLEAN).rounds, []);
});

test('a part with no outer component is tried in none', () => {
  assert.deepEqual(inOuter([unit('GaugeTip', { props: [number('gap')] })]), []);
});
