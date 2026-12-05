// A state the package's code sets on one item of a list, which the other items of that list lack:
// an option the list's keyboard code marks active once the list opens, a tab its code marks
// current. The copy draws it on the item at the same index of the same list, and only there.
// Never one whose index differs between the examples or between the rows of an outer list, and
// never a value every item holds, each its own: that is each item's data, not a state.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import type { IrComponent, IrExpr, IrNode } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  CHILDREN,
  classOn,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  local,
  member,
  noValues,
  open,
  prop,
  slot,
  when,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

/** A loop: `children` drawn for each item of `of`, the item named `item`. */
const each = (item: string, of: IrExpr, children: IrNode[]): IrNode => ({
  kind: 'for',
  item,
  of,
  named: {},
  children,
  empty: [],
});

/** A value the template draws as text. */
const shown = (expr: IrExpr): IrNode => ({ kind: 'value', expr });

/** How the source stands a component a trigger of the package opens, drawn as `tag`. */
const pressedBy = (tag: string, trigger: string): IrComponent['stand'] => ({
  from: ENTRY,
  opens: [`<${tag}`],
  gives: {},
  inside: null,
  trigger: { name: trigger, input: 'for' },
});

/** What the package drew of the examples of `name`, by index; nothing of any other. */
function drawnOf(name: string, list: (Drawn | undefined)[]) {
  return (one: string, index: number): Drawn | undefined =>
    one === name ? list[index] : undefined;
}

function titled(compiled: Compiled, name: string, title: string): CompiledExample {
  const found = componentOf(compiled, name).examples.find((one) => one.title === title);
  assert.ok(found, `${name} has an example "${title}"`);
  return found;
}

/** An option of a list: what the list gives it stands inside its element. */
const OPTION = component('Option', {
  selector: 'wd-option',
  host: { tags: ['wd-option'], classes: ['wd-option'] },
  slots: CHILDREN,
  template: [slot()],
  exported: false,
});

/** A list a trigger opens: its panel draws an option for each entry its class holds once open. */
const CHOOSER = component('Chooser', {
  selector: 'wd-chooser',
  host: { tags: ['wd-chooser'], classes: ['wd-chooser'] },
  props: [input('open', 'boolean', 'false')],
  template: [
    when(prop('open'), [
      element('div', 'wd-chooser__panel', [
        each('entry', open('_entries'), [
          {
            kind: 'component',
            name: 'Option',
            tag: 'wd-option',
            attributes: {},
            bound: [],
            listeners: [],
            children: [shown({ kind: 'member', object: local('entry'), name: 'label' })],
          },
        ]),
      ]),
    ]),
  ],
  open: [member('_entries', 'list', true, { source: '_entries = this._entriesOf(this.step)' })],
  styles: ['wd-chooser { display: none; }'],
  stand: pressedBy('wd-chooser', 'ChooserTrigger'),
});

const option = (label: string, more = ''): string =>
  `<wd-option class="wd-option${more}">${label}</wd-option>`;

/** What the press drew: the list's code marks its first option active once the list opens. */
const CHOOSER_OPENED = [
  `<div ${SCOPE_MARK}="Chooser" class="wd-chooser__panel">`,
  option('One', ' wd-option--active'),
  option('Two'),
  option('Three'),
  '</div>',
].join('');

test("opened, the one option the package's code marks holds the mark in the copy at its index, and no other option does", async () => {
  const entries = [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }];
  const opened: Drawn = { html: `${CHOOSER_OPENED}\n`, values: { _entries: entries } };
  const compiled = describeIr(
    irOf([CHOOSER, OPTION]),
    noValues,
    drawnOf('Chooser', [undefined, opened]),
  );
  const copy = await drawCopy(compiled, 'Chooser', titled(compiled, 'Chooser', 'open'));
  assert.ok(sameMarkup(copy, CHOOSER_OPENED), `copy:    ${copy}\npackage: ${CHOOSER_OPENED}`);
});

/** A grid a trigger opens: a row for each week its class holds once open, a cell for each day. */
const GRID = component('Grid', {
  selector: 'wd-grid',
  host: { tags: ['wd-grid'], classes: ['wd-grid'] },
  props: [input('open', 'boolean', 'false')],
  template: [
    when(prop('open'), [
      element('div', 'wd-grid__panel', [
        each('row', open('_rows'), [
          element('div', 'wd-grid__row', [
            each('cell', local('row'), [element('span', 'wd-grid__cell', [shown(local('cell'))])]),
          ]),
        ]),
      ]),
    ]),
  ],
  open: [member('_rows', 'list', true, { source: '_rows = this._weeksOf(this.month)' })],
  styles: ['wd-grid { display: none; }'],
  stand: pressedBy('wd-grid', 'GridTrigger'),
});

const MARKED = ' wd-grid__cell--marked';
const cell = (text: string, more = ''): string =>
  `<span class="wd-grid__cell${more}">${text}</span>`;

/**
 * The grid opened: every row's second cell marked, and the first row's third cell holding `third`.
 */
const gridWith = (third: string): string =>
  [
    `<div ${SCOPE_MARK}="Grid" class="wd-grid__panel">`,
    `<div class="wd-grid__row">${cell('1')}${cell('2', MARKED)}${cell('3', third)}</div>`,
    `<div class="wd-grid__row">${cell('4')}${cell('5', MARKED)}${cell('6')}</div>`,
    '</div>',
  ].join('');

test('in a list inside a list, a mark is drawn at an index only where every row holds it there', async () => {
  const rows = [
    ['1', '2', '3'],
    ['4', '5', '6'],
  ];
  const html = gridWith(' wd-grid__cell--active');
  const opened: Drawn = { html: `${html}\n`, values: { _rows: rows } };
  const compiled = describeIr(irOf([GRID]), noValues, drawnOf('Grid', [undefined, opened]));
  const copy = await drawCopy(compiled, 'Grid', titled(compiled, 'Grid', 'open'));
  // Every row marks its second cell: each row's second cell holds it. Only the first row holds the
  // active cell: the third cell of the second row lacks it, so the index says no one cell, and no
  // cell holds it.
  const expected = gridWith('');
  assert.ok(
    sameMarkup(copy, expected),
    `copy:     ${copy}\nexpected: ${expected}\npackage:  ${html}`,
  );
});

/** A strip of tabs, one for each label its class holds; a prop makes it dense. */
const STRIP = component('Strip', {
  selector: 'wd-strip',
  host: {
    tags: ['wd-strip'],
    classes: ['wd-strip'],
    bound: [classOn('wd-strip--dense', prop('dense'))],
  },
  props: [input('dense', 'boolean', 'false')],
  template: [each('tab', open('_tabs'), [element('span', 'wd-strip__tab', [shown(local('tab'))])])],
  open: [member('_tabs', 'list', true, { source: '_tabs = this._labels()' })],
});

const CURRENT = ' wd-strip__tab--current';
const LIT = ' wd-strip__tab--lit';

/**
 * A strip: the host's classes, then each tab with its own (`marks`, by index), and its place in
 * the set when `placed`.
 */
function strip(host: string, marks: string[], placed: boolean): string {
  const tabs = ['One', 'Two', 'Three'].map((label, index) => {
    const place = placed ? ` aria-posinset="${index + 1}"` : '';
    return `<span class="wd-strip__tab${marks[index] ?? ''}"${place}>${label}</span>`;
  });
  return `<wd-strip ${SCOPE_MARK}="Strip" class="${host}">${tabs.join('')}</wd-strip>`;
}

test('at rest, a mark one tab holds in every example is drawn at its index; one whose tab differs between the examples, and a place every tab holds as its own, are not', async () => {
  const values = { _tabs: ['One', 'Two', 'Three'] };
  // The package's code marks the first tab current in both examples, and lights the second tab in
  // one and the third in the other; each tab holds its own place in the set.
  const plain = 'wd-strip';
  const dense = 'wd-strip wd-strip--dense';
  const drawn: Drawn[] = [
    { html: `${strip(plain, [CURRENT, LIT, ''], true)}\n`, values },
    { html: `${strip(dense, [CURRENT, '', LIT], true)}\n`, values },
  ];
  const compiled = describeIr(irOf([STRIP]), noValues, drawnOf('Strip', drawn));
  const { examples } = componentOf(compiled, 'Strip');
  assert.deepEqual(
    examples.map((one) => one.title),
    ['At rest', 'dense'],
  );
  for (const [index, example] of examples.entries()) {
    const copy = await drawCopy(compiled, 'Strip', example);
    const expected = strip(index === 0 ? plain : dense, [CURRENT, '', ''], false);
    const theirs = drawn[index]?.html ?? '';
    assert.ok(
      sameMarkup(copy, expected),
      `${example.title}\ncopy:     ${copy}\nexpected: ${expected}\npackage:  ${theirs}`,
    );
  }
});
