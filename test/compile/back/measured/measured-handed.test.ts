// A value the view hands to a component it draws, read by that component's own drawing through its
// loops: the run asks it with the fields that drawing reads of the input, below the path of the
// value, whether the value is a member, what a member returns when called, or a field of an item of
// a list the view loops over. A list whose items are objects of a class is then measured as data
// with those fields, and when every example held it alike, the copy draws it, marked as measured.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrBinding, IrExpr, IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  call,
  classOn,
  component,
  componentOf,
  element,
  input,
  irOf,
  local,
  member,
  noValues,
  open,
  prop,
  property,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** The segment of a field's path that stands for each item of a list. */
const EACH = '[]';

const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/** A loop of `item` over `list`, drawing `children` for each. */
const loop = (item: string, list: IrExpr, children: IrNode[]): IrNode => ({
  kind: 'for',
  item,
  of: list,
  named: {},
  children,
  empty: [],
});

/** A week's body: a cell for each day of each row it is given, its label, marked when today. */
const WEEK_BODY = component('WeekBody', {
  selector: 'wd-week-body',
  host: { tags: ['wd-week-body'], classes: ['wd-week-body'] },
  props: [input('rows', 'unknown')],
  template: [
    loop('row', prop('rows'), [
      loop('day', local('row'), [
        element('span', 'wd-week__day', [{ kind: 'value', expr: field(local('day'), 'label') }], {
          bound: [classOn('wd-week__day--today', field(local('day'), 'today'))],
        }),
      ]),
    ]),
  ],
  styles: ['.wd-week__day--today { font-weight: 700; }'],
  exported: false,
});

/** The week's body as a template draws it, given `bound`. */
const body = (bound: IrBinding[]): IrNode => ({
  kind: 'component',
  name: 'WeekBody',
  tag: 'wd-week-body',
  attributes: {},
  bound,
  listeners: [],
  children: [],
});

/** Weeks: its body is given what a member returns when called, a list its code fills. */
const WEEKS = component('Weeks', {
  selector: 'wd-weeks',
  host: { tags: ['wd-weeks'], classes: ['wd-weeks'] },
  template: [body([property('rows', call(open('_weeks')))])],
  open: [member('_weeks', 'property', true, { source: '_weeks = signal([])' })],
});

/** A month: a body for each of its weeks, given the days of the week. */
const MONTH = component('Month', {
  selector: 'wd-month',
  host: { tags: ['wd-month'], classes: ['wd-month'] },
  template: [
    loop('week', open('_month'), [body([property('rows', field(local('week'), 'days'))])]),
  ],
  open: [member('_month', 'list', true, { source: '_month = this.weeksOf(this.shown)' })],
});

/** What the package's instance held: one row of two days, as the run reads them of each day. */
const ROWS = [
  [
    { today: true, label: '1' },
    { today: false, label: '2' },
  ],
];

/** The days as the package drew them, and as the copy draws them from what was held. */
const DAYS =
  '<wd-week-body class="wd-week-body"><span class="wd-week__day wd-week__day--today">1</span><span class="wd-week__day">2</span></wd-week-body>';

/** The weeks' examples, each drawn by the package holding `held`; none when it is undefined. */
const compiledWith = (held: unknown): Compiled =>
  describeIr(irOf([WEEKS, MONTH, WEEK_BODY]), noValues, (name): Drawn | undefined =>
    name === 'Weeks' && held !== undefined
      ? {
          html: `<wd-weeks ${SCOPE_MARK}="Weeks" class="wd-weeks">${DAYS}</wd-weeks>\n`,
          values: { _weeks: held },
        }
      : undefined,
  );

function atRest(compiled: Compiled, name: string): CompiledExample {
  const found = componentOf(compiled, name).examples.find((one) => one.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

test('what a called member returns, handed to a component that loops over it, is asked with the fields its drawing reads', () => {
  assert.deepEqual(atRest(compiledWith(undefined), 'Weeks').mount.reads, [
    {
      member: '_weeks',
      fields: [
        [EACH, EACH, 'today'],
        [EACH, EACH, 'label'],
      ],
      args: [],
      as: '_weeks',
    },
  ]);
});

test("a field of an item the view loops over, handed on, is asked below the item's path", () => {
  // The field the view reads itself is inside the longer ones: it is left out.
  assert.deepEqual(atRest(compiledWith(undefined), 'Month').mount.reads, [
    {
      member: '_month',
      fields: [
        [EACH, 'days', EACH, EACH, 'today'],
        [EACH, 'days', EACH, EACH, 'label'],
      ],
      args: null,
      as: '_month',
    },
  ]);
});

test('the list every example held is what the copy hands on, marked as measured', async () => {
  const compiled = compiledWith(ROWS);
  const copy = await drawCopy(compiled, 'Weeks', atRest(compiled, 'Weeks'));
  const expected = `<wd-weeks class="wd-weeks">${DAYS}</wd-weeks>`;
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
  const behaviour =
    compiled.files.find((file) => file.path === 'components/Weeks.behaviour.ts')?.text ?? '';
  assert.match(behaviour, /Measured in the package's own render, the same in every example\./);
});

test('without the package drawing it, the copy hands on nothing it did not draw', async () => {
  const compiled = compiledWith(undefined);
  const copy = await drawCopy(compiled, 'Weeks', atRest(compiled, 'Weeks'));
  const expected =
    '<wd-weeks class="wd-weeks"><wd-week-body class="wd-week-body"></wd-week-body></wd-weeks>';
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});
