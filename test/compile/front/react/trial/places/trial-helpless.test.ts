// A context many components provide, read by a component that needs something else (each component of
// a library that extends one base provides and reads the base's own). Names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const HOLDERS = [
  ...['Arbor', 'Bench', 'Crate', 'Drum', 'Easel', 'Flask', 'Gable', 'Hoist', 'Inlet', 'Jetty'],
  ...['Kiln', 'Ladder', 'Mantel', 'Niche', 'Oriel', 'Pylon', 'Quoin', 'Rafter', 'Sill', 'Trellis'],
];
const kit = [...HOLDERS, 'Whisk'].map((name) => unit(name));
const PROVIDES = (name: string) =>
  drawing({ shown: true, clean: true, provides: { [name]: [1] }, rendered: { [name]: 'div' } });

/** What a `Whisk` with no row comes to; `held`: inside a component that provides the context. */
const noRow = (held: boolean) =>
  drawing({
    errors: ["TypeError: Cannot read properties of null (reading 'row')"],
    rendered: { Whisk: '' },
    ...(held ? {} : { missing: [1], misses: { Whisk: [1] } }),
  });

test('a component that a context did not help is not tried in every other component that provides it', () => {
  const draw: Draw = (name, { chain }) =>
    name === 'Whisk' ? noRow(chain.length > 0) : PROVIDES(name);
  const held = new Set(triedOf(kit, draw, 'Whisk').flatMap(({ chain }) => chain));
  assert.ok(held.size > 0, 'it is tried in some');
  assert.ok(held.size < HOLDERS.length / 2, `tried in ${held.size} of ${HOLDERS.length}`);
});

test('one that comes to something else inside a provider is tried in each, up to the one it draws in', () => {
  const draw: Draw = (name, { chain }) => {
    if (name !== 'Whisk') return PROVIDES(name);
    if (chain.includes('Trellis')) return CLEAN;
    return chain.length === 0
      ? noRow(false)
      : drawing({ errors: ['Error: a whisk needs a trellis'], rendered: { Whisk: '' } });
  };
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('Whisk')?.code,
    '<Trellis><Whisk>Whisk</Whisk></Trellis>',
  );
});
