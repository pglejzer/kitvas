// What the package's code sets on a part where a parent draws it once (from what the parent gives
// it, from the date of the day), which the part's own example never shows. Every example of the
// parent asks each member the part's view reads and does not call, or calls with no argument, on the
// part's instance. When the
// package drew every example of the parent and each held one value, the part's copy holds that value
// inside that parent, marked as measured, where it differs from what the part held standing alone.
// The parent's copy names itself to the part; alone, the part draws as before.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  call,
  classOn,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  member,
  noValues,
  open,
  prop,
  when,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A grid: a label its code sets from what it is given, wide by another member. */
const GRID = component('Grid', {
  selector: 'wd-grid',
  host: { tags: ['wd-grid'], classes: ['wd-grid'] },
  template: [
    element('span', 'wd-grid__label', [{ kind: 'value', expr: open('_label') }], {
      bound: [classOn('wd-grid__label--wide', open('_wide'))],
    }),
  ],
  open: [
    member('_label', 'text', true, { source: '_label = null' }),
    member('_wide', 'class', true, { sets: 'wd-grid__label--wide', source: '_wide = this.wide()' }),
  ],
  styles: ['.wd-grid__label--wide { width: 100%; }'],
});

const GRID_NODE: IrNode = {
  kind: 'component',
  name: 'Grid',
  tag: 'wd-grid',
  attributes: {},
  bound: [],
  listeners: [],
  children: [],
};

/** A month that draws the grid once; compact by a prop, so it has two examples. */
const MONTH = component('Month', {
  selector: 'wd-month',
  host: {
    tags: ['wd-month'],
    classes: ['wd-month'],
    bound: [classOn('wd-month--compact', prop('compact'))],
  },
  props: [input('compact', 'boolean', 'false')],
  template: [GRID_NODE],
  styles: ['.wd-month--compact { gap: 0; }'],
});

/** The grid as the package drew it, its label `label`. */
const gridDrawn = (label: string): string =>
  `<wd-grid class="wd-grid"><span class="wd-grid__label wd-grid__label--wide">${label}</span></wd-grid>`;

/** The month drawn by the package, each example's grid holding `labels[index]`; the grid alone. */
const compiledWith = (labels: string[]): Compiled =>
  describeIr(irOf([MONTH, GRID]), noValues, (name, index): Drawn | undefined => {
    if (name === 'Grid')
      return {
        html: `<wd-grid ${SCOPE_MARK}="Grid" class="wd-grid"><span class="wd-grid__label wd-grid__label--wide"></span></wd-grid>\n`,
        values: { _label: null, _wide: true },
      };
    const label = labels[index];
    if (name !== 'Month' || label === undefined) return undefined;
    return {
      html: `<wd-month ${SCOPE_MARK}="Month" class="wd-month">${gridDrawn(label)}</wd-month>\n`,
      values: { 'Grid._label': label, 'Grid._wide': true },
    };
  });

function atRest(compiled: Compiled, name: string): CompiledExample {
  const found = componentOf(compiled, name).examples.find((one) => one.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

const viewOf = (compiled: Compiled, name: string): string =>
  compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';

test("each member the part's view reads is asked on the part's instance in every example of the parent", () => {
  const compiled = compiledWith([]);
  for (const example of componentOf(compiled, 'Month').examples)
    assert.deepEqual(
      example.mount.reads.filter((one) => one.on !== undefined),
      ['_label', '_wide'].map((name) => ({
        member: name,
        fields: [],
        args: null,
        as: `Grid.${name}`,
        on: { name: 'Grid', from: ENTRY },
      })),
      example.title,
    );
});

test('inside the parent, the part holds what its instance held there, marked as measured', async () => {
  const compiled = compiledWith(['May', 'May']);
  const copy = await drawCopy(compiled, 'Month', atRest(compiled, 'Month'));
  const expected = `<wd-month class="wd-month">${gridDrawn('May')}</wd-month>`;
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
  // Only what differs from the part alone: it held the same `_wide` there.
  const grid = viewOf(compiled, 'Grid');
  assert.match(
    grid,
    /\.\.\.\(kvParent === "Month" \? \{ \/\* Measured in the package's own render\. \*\/ _label: "May" \} : \{\}\),/,
  );
  // Alone, it draws as it did.
  const alone = await drawCopy(compiled, 'Grid', atRest(compiled, 'Grid'));
  assert.ok(sameMarkup(alone, gridDrawn('')), `alone: ${alone}`);
});

test('a parent whose examples held different values, or that the package did not draw whole, hands the part nothing', () => {
  for (const labels of [['May', 'June'], ['May']])
    assert.doesNotMatch(viewOf(compiledWith(labels), 'Grid'), /kvParent/, labels.join(', '));
});

/** A fold: it draws its body only while a member its view calls with no argument holds. */
const FOLD = component('Fold', {
  selector: 'wd-fold',
  host: { tags: ['wd-fold'], classes: ['wd-fold'] },
  template: [when(call(open('_shown')), [element('span', 'wd-fold__body')])],
  open: [member('_shown', 'condition', true, { source: '_shown()' })],
});

/** A shelf that draws the fold once; compact by a prop, so it has two examples. */
const SHELF = component('Shelf', {
  selector: 'wd-shelf',
  host: {
    tags: ['wd-shelf'],
    classes: ['wd-shelf'],
    bound: [classOn('wd-shelf--compact', prop('compact'))],
  },
  props: [input('compact', 'boolean', 'false')],
  template: [
    {
      kind: 'component',
      name: 'Fold',
      tag: 'wd-fold',
      attributes: {},
      bound: [],
      listeners: [],
      children: [],
    },
  ],
  styles: ['.wd-shelf--compact { gap: 0; }'],
});

const FOLD_SHOWN = '<wd-fold class="wd-fold"><span class="wd-fold__body"></span></wd-fold>';

test('a member the part calls with no argument is asked on its instance and answered by a function inside the parent', async () => {
  const compiled = describeIr(irOf([SHELF, FOLD]), noValues, (name): Drawn | undefined =>
    name === 'Fold'
      ? {
          html: `<wd-fold ${SCOPE_MARK}="Fold" class="wd-fold"></wd-fold>\n`,
          values: { _shown: false },
        }
      : {
          html: `<wd-shelf ${SCOPE_MARK}="Shelf" class="wd-shelf">${FOLD_SHOWN}</wd-shelf>\n`,
          values: { 'Fold._shown': true },
        },
  );
  // Failed while only a member the view does not call was asked: the run was asked nothing here.
  assert.deepEqual(
    atRest(compiled, 'Shelf').mount.reads.filter((one) => one.on !== undefined),
    [
      {
        member: '_shown',
        fields: [],
        args: [],
        as: 'Fold._shown',
        on: { name: 'Fold', from: ENTRY },
      },
    ],
  );
  // Failed while the part answered as it does alone: the fold drew no body inside the shelf.
  assert.match(
    viewOf(compiled, 'Fold'),
    /\.\.\.\(kvParent === "Shelf" \? \{ \/\* Measured in the package's own render\. \*\/ _shown: \(\) => \(true\) \} : \{\}\),/,
  );
  const copy = await drawCopy(compiled, 'Shelf', atRest(compiled, 'Shelf'));
  const expected = `<wd-shelf class="wd-shelf">${FOLD_SHOWN}</wd-shelf>`;
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});
