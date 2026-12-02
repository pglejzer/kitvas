// The behaviour skeleton: the members the compiler left open, each named with its source, so the
// file is the whole of what is left to write by hand.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKELETON } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { BUTTON, componentOf, irOf, noValues, TOGGLE } from '../fixtures/ir.ts';

const skeletonOf = (component: IrComponent): string | undefined =>
  describeIr(irOf([component]), noValues).files.find(
    (file) => file.path === `components/${component.name}.behaviour.ts`,
  )?.text;

test('the skeleton starts with SKELETON and names each open member with its source', () => {
  const text = skeletonOf(TOGGLE) ?? '';
  assert.equal(text.split('\n')[0], SKELETON);
  for (const entry of TOGGLE.open) {
    assert.ok(text.includes(entry.name), `${entry.name} is named`);
    assert.ok(text.includes(entry.source), `the source of ${entry.name} is given`);
  }
  assert.equal(skeletonOf(BUTTON), undefined, 'nothing open, no skeleton');
});

test("a file name with a line break stays in the skeleton's comment", () => {
  const origin: IrComponent['origin'] = { file: "dist/x.mjs\nfetch('/x');//", kind: 'component' };
  const lines = (skeletonOf({ ...TOGGLE, origin }) ?? '').split('\n');
  assert.equal(lines[2], "import type { ToggleProps } from './Toggle';");
});

test('a state starts at its rest', () => {
  const text = skeletonOf(TOGGLE) ?? '';
  assert.match(text, /\b_on: false\b/);
  assert.match(text, /\b_picked: null\b/);
  const { open } = componentOf(describeIr(irOf([TOGGLE]), noValues), 'Toggle');
  assert.ok(open.some((entry) => entry.name === '_on' && entry.rest === false));
  assert.ok(open.some((entry) => entry.name === '_picked' && entry.rest === null));
  const flip = open.filter((entry) => entry.name === '_flip');
  assert.ok(flip.length > 0 && flip.every((entry) => entry.called && entry.rest === undefined));
});
