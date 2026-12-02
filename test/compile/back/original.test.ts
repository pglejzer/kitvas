// The original of an example: the source's template filled with the example's values. It is
// written only where nothing it reads is a guess; an open member's value comes from the values file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledComponent } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { BUTTON, componentOf, FIELD, HINT, irOf, LOOP, METER, noValues } from '../fixtures/ir.ts';

const described = (
  component: IrComponent,
  values: (name: string) => string | undefined = noValues,
): CompiledComponent => componentOf(describeIr(irOf([component]), values), component.name);

test('a look-open member with no values gives no original and the reason', () => {
  const { examples } = described(METER);
  assert.ok(examples.length > 0);
  for (const example of examples) {
    assert.equal(example.original, null);
    assert.equal(example.notCompared, 'open values not filled');
  }
});

test('filled values give the original', () => {
  const skeleton = describeIr(irOf([METER]), noValues).files.find(
    (file) => file.path === 'components/Meter.values.json',
  );
  assert.ok(skeleton, 'the values file is written');
  const filled = (value: string) => (name: string) =>
    name === 'Meter' ? skeleton.text.replaceAll('null', value) : undefined;

  const lit = described(METER, filled('true'));
  assert.ok(lit.examples.length > 0);
  for (const example of lit.examples) {
    assert.equal(example.notCompared, null);
    assert.match(example.original ?? '', /\bwd-meter-lit\b/);
  }
  for (const example of described(METER, filled('false')).examples) {
    assert.equal(example.notCompared, null);
    assert.match(example.original ?? '', /^<div [^>]*class="wd-meter"/);
    assert.doesNotMatch(example.original ?? '', /\bwd-meter-lit\b/);
  }
});

test("one example's error leaves that example without an original and the rest compile", () => {
  // `_open` true makes the fragment draw itself without end.
  const values = (name: string) =>
    name === 'Loop' ? '{ "At rest": { "_open": true } }' : undefined;
  const compiled = describeIr(irOf([LOOP, BUTTON]), values);
  const [atRest] = componentOf(compiled, 'Loop').examples;
  assert.equal(atRest?.original, null);
  assert.ok((atRest?.notCompared ?? '') !== '', 'a reason is given');
  assert.ok(componentOf(compiled, 'Button').examples.every((one) => one.original !== null));
});

// Rule 5: a method of a text that reads it and changes nothing is called at rest.
test('a pure method of a text is worked out', () => {
  const [atRest] = described(HINT).examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /\bwd-hint-top\b/);
  assert.doesNotMatch(atRest?.original ?? '', /\bwd-hint-start\b/);
});

// Rule 6: only the property bindings that show in the markup are worked out.
test('a property binding that does not show is not drawn', () => {
  const [atRest] = described(FIELD).examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /<input [^>]*title="Name"/);
  assert.doesNotMatch(atRest?.original ?? '', /config/i);
});
