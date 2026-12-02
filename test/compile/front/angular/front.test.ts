// The Angular front end over a whole package: what the package offers, which declarations are
// sheets, which are not compiled and why, and the definitions an agent is handed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type IrComponent, stateOf } from '../../../../src/compile/domain/ir.ts';
import { named, parser, tinyIr } from '../../helpers/tiny-ir.ts';

/** Why a component was not compiled. */
function whyOf(component: IrComponent): string {
  const { why } = component;
  assert.ok(why !== null, `${component.name} says why it is not compiled`);
  return why;
}

test('exported follows the export line', () => {
  const hidden = tinyIr.components.filter((one) => !one.exported);
  assert.deepEqual(
    hidden.map((one) => one.name),
    ['_TinyHidden'],
  );
  assert.equal(named('TinyMenu').exported, true);
});

test("an open member's definition is its text, cut at 40 lines", () => {
  // `_points` has 42 lines in the class, `_summary` 4; the class indent is not part of the text.
  const chart = named('TinyChart');
  const [points, summary] = chart.definitions;
  const lines = points?.text.split('\n') ?? [];
  const whole = [
    '_summary() {',
    '  const total = this.values.reduce((sum, each) => sum + each, 0);',
    "  return this.values.length + ' values, ' + total + ' in all';",
    '}',
  ].join('\n');
  assert.deepEqual(
    chart.definitions.map((one) => one.name),
    ['_points', '_summary'],
  );
  assert.equal(lines.length, 40);
  assert.deepEqual(lines.slice(0, 2), ['_points() {', '  const values = this.values;']);
  assert.equal(lines[38], '    return text.slice(0, 2000);');
  assert.equal(summary?.text, whole);
});

test('a declaration with only styles is a sheet', () => {
  const css = [
    '.tiny-focus-ring {',
    '  outline: 2px solid currentColor;',
    '  outline-offset: 2px;',
    '}',
    '',
  ].join('\n');
  assert.deepEqual(tinyIr.sheets, [{ name: '_TinyCommonStyles', css }]);
  assert.equal(
    tinyIr.components.some((one) => one.name === '_TinyCommonStyles'),
    false,
  );
});

test("a minVersion above the parser's major is not compiled and the reason names both", () => {
  const future = named('TinyFuture');
  const why = whyOf(future);
  assert.equal(stateOf(future), 'not-compiled');
  assert.ok(why.includes('23.0.0'), why);
  assert.ok(why.includes(parser.VERSION.full), why);
});

test('a declaration that does not parse is not compiled and the others are', () => {
  const failed = tinyIr.components.filter((one) => stateOf(one) === 'not-compiled');
  const explained = tinyIr.components.filter((one) => one.why !== null);
  assert.deepEqual(
    failed.map((one) => one.name),
    ['TinyFuture', 'TinyBroken'],
  );
  assert.deepEqual(explained, failed);
  // The parse error's first line names the closing tag no element opened.
  assert.match(whyOf(named('TinyBroken')), /span/);
});
