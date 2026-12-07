// An expression read at rest: a prop, a local or the host's tag, and an open member from the values
// file. Only the marker `{ "$fill": … }` is "not filled"; any other JSON is a value. A method of
// the class takes its entry as its result; a part that would be a guess leaves the example without
// an original, with the reason.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  CompiledComponent,
  CompiledExample,
} from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { componentOf, HINT, irOf, METER, noValues } from '../fixtures/ir.ts';
import { FLOAT, FORWARD, PICKED, SIZES, STATUS, UNWRAP } from '../fixtures/ir-values.ts';

const described = (
  component: IrComponent,
  values: (name: string) => string | undefined = noValues,
): CompiledComponent => componentOf(describeIr(irOf([component]), values), component.name);

/** The example at rest of a component with no prop, with these values for its open members. */
function atRestWith(component: IrComponent, members: Record<string, unknown>): CompiledExample {
  const file = { 'At rest': members };
  const values = (name: string) => (name === component.name ? JSON.stringify(file) : undefined);
  const [atRest] = described(component, values).examples;
  assert.ok(atRest, 'an example at rest');
  return atRest;
}

// Rule 5: a method of a text that reads it and changes nothing is called at rest.
test('a pure method of a text is worked out', () => {
  const [atRest] = described(HINT).examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /\bwd-hint-top\b/);
  assert.doesNotMatch(atRest?.original ?? '', /\bwd-hint-start\b/);
});

test('a member given null is filled, and the original is drawn with it', () => {
  const atRest = atRestWith(METER, { _lit: null });
  assert.equal(atRest.notCompared, null);
  assert.match(atRest.original ?? '', /^<div [^>]*class="wd-meter"/);
  assert.doesNotMatch(atRest.original ?? '', /\bwd-meter-lit\b/);
});

test('a member that still holds the fill marker is not filled', () => {
  const atRest = atRestWith(METER, { _lit: { $fill: 'the class wd-meter-lit on the host' } });
  assert.equal(atRest.original, null);
  assert.equal(atRest.notCompared, 'open values not filled');
});

test('an object with the fill key and another key is a value, not the marker', () => {
  const atRest = atRestWith(METER, { _lit: { $fill: 'lit', level: 2 } });
  assert.equal(atRest.notCompared, null);
  assert.match(atRest.original ?? '', /\bwd-meter-lit\b/);
});

test("an object's fields are read by the original as the view reads them", () => {
  const on = atRestWith(STATUS, {
    _tracker: { errorState: true },
    _labels: { title: 'Items per page' },
  });
  assert.equal(on.notCompared, null);
  assert.match(on.original ?? '', /\bwd-status-error\b/);
  assert.match(on.original ?? '', /<span class="wd-status-label">Items per page<\/span>/);

  const off = atRestWith(STATUS, { _tracker: { errorState: false }, _labels: { title: 'Rows' } });
  assert.equal(off.notCompared, null);
  assert.doesNotMatch(off.original ?? '', /\bwd-status-error\b/);
  assert.match(off.original ?? '', />Rows<\/span>/);
});

test("a list's items, their fields and its length are read by the original as the view reads them", () => {
  const drawn = (example: CompiledExample): string[] =>
    [...(example.original ?? '').matchAll(/<span class="wd-sizes-option">([^<]*)<\/span>/g)].map(
      (match) => match[1] ?? '',
    );
  const two = atRestWith(SIZES, { _options: [{ label: '10' }, { label: '50' }] });
  assert.equal(two.notCompared, null);
  assert.deepEqual(drawn(two), ['10', '50']);
  assert.match(two.original ?? '', /\bwd-sizes-many\b/);

  const one = atRestWith(SIZES, { _options: [{ label: '10' }] });
  assert.equal(one.notCompared, null);
  assert.deepEqual(drawn(one), ['10']);
  assert.doesNotMatch(one.original ?? '', /\bwd-sizes-many\b/);

  const none = atRestWith(SIZES, { _options: [] });
  assert.equal(none.notCompared, null);
  assert.deepEqual(drawn(none), []);
  assert.match(none.original ?? '', /\bwd-sizes-none\b/);
});

test('a call on a value an agent gave stays not read', () => {
  const atRest = atRestWith(PICKED, { _selection: { selected: [] } });
  assert.equal(atRest.original, null);
  assert.equal(atRest.notCompared, 'a call at rest');
});

// A method of the class called at rest: its entry in the values file is what it returns there.

test('a method of the class called at rest takes its entry as its result', () => {
  const atRest = atRestWith(FLOAT, { _floats: true, _ready: false });
  assert.equal(atRest.notCompared, null);
  assert.match(atRest.original ?? '', /\bwd-float-up\b/);
  assert.match(atRest.original ?? '', /\bwd-float-label-up\b/);
  assert.doesNotMatch(atRest.original ?? '', /\bwd-float-ready\b/);
});

test('a method of the class called with an argument waits for its entry, and the skeleton names it', () => {
  const compiled = describeIr(irOf([FLOAT]), noValues);
  const [atRest] = componentOf(compiled, 'Float').examples;
  assert.equal(atRest?.original, null);
  assert.equal(atRest?.notCompared, 'open values not filled');
  const skeleton = compiled.files.find((file) => file.path === 'components/Float.values.json');
  assert.ok(skeleton, 'the values file is written');
  const parsed: unknown = JSON.parse(skeleton.text);
  const examples = parsed as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(examples['At rest'] ?? {}).sort(), ['_floats', '_ready']);
});

/** The entries of Forward's two calls: each set of arguments under its call. */
const TOUCHED = '_forwards("touched")';
const DIRTY = '_forwards("dirty")';

test('one method called with two sets of arguments takes the entry of each call as its result', () => {
  const touched = atRestWith(FORWARD, { [TOUCHED]: true, [DIRTY]: false });
  assert.equal(touched.notCompared, null);
  const one = touched.original ?? '';
  assert.match(one, /\bwd-forward-touched\b/);
  assert.doesNotMatch(one, /\bwd-forward-dirty\b/);
  assert.doesNotMatch(one, /\bwd-forward-mark\b/, 'the element the second call decides');

  const dirty = atRestWith(FORWARD, { [TOUCHED]: false, [DIRTY]: true });
  assert.equal(dirty.notCompared, null);
  const other = dirty.original ?? '';
  assert.doesNotMatch(other, /\bwd-forward-touched\b/);
  assert.match(other, /\bwd-forward-dirty\b/);
  assert.match(other, /<span class="wd-forward-mark"><\/span>/);
});

test('a method called with two sets of arguments waits for an entry of each, and the skeleton names each call', () => {
  const compiled = describeIr(irOf([FORWARD]), noValues);
  const [atRest] = componentOf(compiled, 'Forward').examples;
  assert.equal(atRest?.original, null);
  assert.equal(atRest?.notCompared, 'open values not filled');
  const skeleton = compiled.files.find((file) => file.path === 'components/Forward.values.json');
  assert.ok(skeleton, 'the values file is written');
  const parsed: unknown = JSON.parse(skeleton.text);
  const examples = parsed as Record<string, Record<string, unknown>>;
  const entries = examples['At rest'] ?? {};
  assert.deepEqual(Object.keys(entries).sort(), [DIRTY, TOUCHED]);
  // Each holds the marker, saying how the view reads the member.
  for (const entry of Object.values(entries)) {
    const marker = entry as Record<string, unknown>;
    assert.deepEqual(Object.keys(marker), ['$fill']);
    assert.match(String(marker.$fill), /class at host/);
  }
  // One entry only, or the member's own name: a call still waits for its value.
  assert.equal(atRestWith(FORWARD, { [TOUCHED]: true }).notCompared, 'open values not filled');
  assert.equal(atRestWith(FORWARD, { _forwards: true }).notCompared, 'open values not filled');
});

test('a method called with an argument the original cannot read leaves the example not compared, with the reason', () => {
  const atRest = atRestWith(UNWRAP, { _unwrap: true });
  assert.equal(atRest.original, null);
  assert.match(atRest.notCompared ?? '', /argument|not read/);
});

test('an example no value can make comparable keeps its reason, and the values file asks nothing of it', () => {
  const compiled = describeIr(irOf([UNWRAP]), noValues);
  const [atRest] = componentOf(compiled, 'Unwrap').examples;
  assert.equal(atRest?.original, null);
  assert.match(atRest?.notCompared ?? '', /argument|not read/);
  assert.equal(
    compiled.files.some((file) => file.path === 'components/Unwrap.values.json'),
    false,
    'no values file',
  );
});
