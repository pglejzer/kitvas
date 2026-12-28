// An input a template gives a nested component, whose value calls a method of something the
// component holds as null when it stands alone (an optional inject the package's own app provides):
// the copy cannot work it out. The run reads that input on the nested component's instance in what
// the example drew, and when every example held one value, the copy gives the nested component
// that value, marked as measured. When the examples held different values, or the package did not
// draw every example, the copy gives what it works out, as before. A nested component the template
// draws in a loop, or in two places, is not read: the run could not tell which one it holds.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrBinding, IrComponent, IrExpr, IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  classOn,
  component,
  componentOf,
  ENTRY,
  input,
  irOf,
  literal,
  method,
  noValues,
  prop,
  property,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A month's body: it draws the cell it is given as active. */
const BODY = component('MonthBody', {
  selector: 'wd-month-body',
  host: { tags: ['wd-month-body'], classes: ['wd-month-body'] },
  props: [input('active', 'number', '0')],
  template: [{ kind: 'value', expr: prop('active') }],
  exported: false,
});

/** The day of the date the month shows, less one, by a method of what it injects (null alone). */
const ACTIVE: IrExpr = {
  kind: 'binary',
  op: '-',
  left: method({ kind: 'literal', value: null, member: '_dates' }, 'getDate', prop('shown')),
  right: literal(1),
};

const body = (bound: IrBinding[]): IrNode => ({
  kind: 'component',
  name: 'MonthBody',
  tag: 'wd-month-body',
  attributes: {},
  bound,
  listeners: [],
  children: [],
});

/** A month that gives its body the active cell, with a compact look: two examples. */
const monthOf = (name: string, template: IrNode[]): IrComponent =>
  component(name, {
    selector: `wd-${name.toLowerCase()}`,
    host: {
      tags: [`wd-${name.toLowerCase()}`],
      classes: ['wd-month'],
      bound: [classOn('wd-month--compact', prop('compact'))],
    },
    props: [input('shown', 'unknown'), input('compact', 'boolean', 'false')],
    template,
  });

const MONTH = monthOf('Month', [body([property('active', ACTIVE)])]);

/** The month's examples drawn by the package, each holding the body's active cell of `held`. */
const compiledWith = (held: (number | undefined)[]): Compiled =>
  describeIr(irOf([MONTH, BODY]), noValues, (name, index): Drawn | undefined => {
    const value = held[index];
    if (name !== 'Month' || value === undefined) return undefined;
    return {
      html: `<wd-month ${SCOPE_MARK}="Month" class="wd-month"><wd-month-body class="wd-month-body">${value}</wd-month-body></wd-month>\n`,
      values: { 'MonthBody.active': value },
    };
  });

function exampleOf(compiled: Compiled, name: string, title: string): CompiledExample {
  const found = componentOf(compiled, name).examples.find((one) => one.title === title);
  assert.ok(found, `${name} has an example "${title}"`);
  return found;
}

/** What the run is asked of a component the example's template draws. */
const nestedReads = (compiled: Compiled, name: string) =>
  exampleOf(compiled, name, 'At rest').mount.reads.filter((one) => one.on !== undefined);

const viewOf = (compiled: Compiled): string =>
  compiled.files.find((file) => file.path === 'components/Month.tsx')?.text ?? '';

test('the run is asked an input the copy cannot work out on the nested component it is given to', () => {
  assert.deepEqual(nestedReads(compiledWith([]), 'Month'), [
    {
      member: 'active',
      fields: [],
      args: null,
      as: 'MonthBody.active',
      on: { name: 'MonthBody', from: ENTRY },
    },
  ]);
});

test('the value every example held is what the copy gives the nested component, marked as measured', async () => {
  const compiled = compiledWith([2, 2]);
  const copy = await drawCopy(compiled, 'Month', exampleOf(compiled, 'Month', 'At rest'));
  const expected =
    '<wd-month class="wd-month"><wd-month-body class="wd-month-body">2</wd-month-body></wd-month>';
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
  assert.match(viewOf(compiled), /active: \/\* Measured in the package's own render\. \*\/ 2/);
});

test('examples that held different values, or one the package did not draw, change nothing', () => {
  for (const held of [[2, 5], [2]]) {
    const view = viewOf(compiledWith(held));
    assert.ok(view.includes('active: math("-", send(null, "getDate", shown), 1)'), view);
  }
});

// Failed before: the copy that makes its class wrote the measured value as a constant too, so the
// input never followed what the class's code held.
test('a copy that makes its class works the input out from its instance, and gives the measured value while the member is null', () => {
  const made: IrComponent = {
    ...monthOf('MadeMonth', [body([property('active', ACTIVE)])]),
    carried: { members: [], text: 'export default {};\n', parts: [], made: true },
  };
  const compiled = describeIr(irOf([made, BODY]), noValues, (name): Drawn | undefined =>
    name === 'MadeMonth'
      ? {
          html: `<wd-mademonth ${SCOPE_MARK}="MadeMonth" class="wd-month"><wd-month-body class="wd-month-body">2</wd-month-body></wd-mademonth>\n`,
          values: { 'MonthBody.active': 2 },
        }
      : undefined,
  );
  const view = compiled.files.find((file) => file.path === 'components/MadeMonth.tsx')?.text ?? '';
  // The instance answers the member, and null answers where the class did not start; it answers the
  // input the source tells no first value of too, and what the copy is given where it did not.
  assert.ok(
    view.includes('...carry($made, { _dates: null as unknown, shown: shown as unknown })'),
    view,
  );
  const note = "/* Measured in the package's own render. */";
  const worked = 'math("-", send(self._dates, "getDate", self.shown), 1)';
  assert.ok(view.includes(`active: self._dates === null ? ${note} 2 : ${worked}`), view);
  // With no measured value the binding is worked out alone: a method of null gives nothing.
  const bare = describeIr(irOf([made, BODY]), noValues);
  const alone = bare.files.find((file) => file.path === 'components/MadeMonth.tsx')?.text ?? '';
  assert.ok(alone.includes(`active: ${worked}`), alone);
});

test('a nested component drawn in a loop, or in two places, is not read', () => {
  const looped = monthOf('LoopMonth', [
    {
      kind: 'for',
      item: 'week',
      of: prop('shown'),
      named: {},
      children: [body([property('active', ACTIVE)])],
      empty: [],
    },
  ]);
  const twice = monthOf('TwiceMonth', [
    body([property('active', ACTIVE)]),
    body([property('active', literal(0))]),
  ]);
  const compiled = describeIr(irOf([looped, twice, BODY]), noValues);
  for (const name of ['LoopMonth', 'TwiceMonth'])
    assert.deepEqual(nestedReads(compiled, name), [], name);
});
