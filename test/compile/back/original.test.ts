// The original of an example: the source's template filled with the example's values. It is
// written only where nothing it reads is a guess; an open member's value comes from the values file
// (how an expression is read at rest: `at-rest.test.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledComponent } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { BUTTON, componentOf, FIELD, irOf, LOOP, METER, noValues } from '../fixtures/ir.ts';
import { HEADER } from '../fixtures/ir-values.ts';

const described = (
  component: IrComponent,
  values: (name: string) => string | undefined = noValues,
): CompiledComponent => componentOf(describeIr(irOf([component]), values), component.name);

/** The skeleton's text with every member it names given `value`. */
function fillAll(skeleton: string, value: unknown): string {
  const parsed: unknown = JSON.parse(skeleton);
  const examples = parsed as Record<string, Record<string, unknown>>;
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(examples).map(([title, members]) => [
        title,
        Object.fromEntries(Object.keys(members).map((member) => [member, value])),
      ]),
    ),
  );
}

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
  const filled = (value: boolean) => (name: string) =>
    name === 'Meter' ? fillAll(skeleton.text, value) : undefined;

  const lit = described(METER, filled(true));
  assert.ok(lit.examples.length > 0);
  for (const example of lit.examples) {
    assert.equal(example.notCompared, null);
    assert.match(example.original ?? '', /\bwd-meter-lit\b/);
  }
  for (const example of described(METER, filled(false)).examples) {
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

// Rule 6: only the property bindings that show in the markup are worked out.
test('a property binding that does not show is not drawn', () => {
  const [atRest] = described(FIELD).examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /<input [^>]*title="Name"/);
  assert.doesNotMatch(atRest?.original ?? '', /config/i);
});

test('an attribute no sheet names is drawn once the values file gives every member it reads', () => {
  const skeleton = describeIr(irOf([HEADER]), noValues).files.find(
    (file) => file.path === 'components/Header.values.json',
  );
  assert.ok(skeleton, 'the values file is written');
  // The attribute alone asks for no value: the class a sheet names does.
  const asked = JSON.parse(skeleton.text) as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(asked['At rest'] ?? {}), ['panel']);
  const given = (panel: Record<string, boolean>) => (name: string) =>
    name === 'Header' ? JSON.stringify({ 'At rest': { panel } }) : undefined;

  const [enabled] = described(HEADER, given({ expanded: false, disabled: false })).examples;
  assert.equal(enabled?.notCompared, null);
  assert.match(enabled?.original ?? '', / tabindex="0"/);
  const [disabled] = described(HEADER, given({ expanded: false, disabled: true })).examples;
  assert.match(disabled?.original ?? '', / tabindex="-1"/);
});

test('an attribute no sheet names that the given values cannot work out is left out, and the example keeps its original', () => {
  const values = JSON.stringify({ 'At rest': { panel: { expanded: false, disabled: false } } });
  const [example] = described(HEADER, (name) => (name === 'Header' ? values : undefined)).examples;
  assert.equal(example?.notCompared, null);
  assert.match(example?.original ?? '', / tabindex="0"/);
  assert.doesNotMatch(example?.original ?? '', /aria-owns/);
});
