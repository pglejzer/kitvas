// `kit compile` names each component that draws only when opened and that nothing in the package
// opens: its parts are drawn where it stands. The answer lists them, and says so in a line each.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../src/compile/index.ts';
import { compiledOf, component, fakeCompiler, KIT_ID, kitCli, packageProject } from './fixtures.ts';

/** The described component `name` drawn in place: nothing in the package opens it. */
const inPlace = (name: string, extra: Parameters<typeof component>[1] = {}) =>
  Object.assign(component(name, extra), { inPlace: true });

/**
 * A tip drawn in place, a button that draws where it stands, and a hint drawn in place that the
 * package does not offer.
 */
const described = (): Compiled =>
  compiledOf([inPlace('Tip'), component('Button'), inPlace('Hint', { exported: false })]);

/** The field `name` of a value read from JSON. */
const field = (data: unknown, name: string): unknown =>
  typeof data === 'object' && data !== null ? Reflect.get(data, name) : undefined;

test('`kit compile --json` lists each component it offers that is drawn in place', async () => {
  const h = kitCli(packageProject(), fakeCompiler(described()));
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  assert.deepEqual(field(h.data(), 'inPlace'), ['Tip']);
});

test('`kit compile` says of each such component that its parts are drawn where it stands', async () => {
  const h = kitCli(packageProject(), fakeCompiler(described()));
  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  assert.deepEqual(
    lines.filter((line) => line.includes('draws only when opened')),
    [
      'Tip draws only when opened and nothing in the package opens it: its parts are drawn where it stands.',
    ],
  );
});
