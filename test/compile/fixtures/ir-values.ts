// Hand-written IR components for the values file: open members whose values are an object, a list,
// or what a method of the class returns at rest. The package, the components and the classes are
// invented.

import type { IrExpr } from '../../../src/compile/domain/ir.ts';
import {
  attribute,
  call,
  classOn,
  component,
  element,
  literal,
  local,
  member,
  method,
  open,
  text,
  when,
} from './ir.ts';

/** `object.name`: a field of a value. */
const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/** An object's field read by a class on the host and by the text inside it. */
export const STATUS = component('Status', {
  host: {
    classes: ['wd-status'],
    bound: [classOn('wd-status-error', field(open('_tracker'), 'errorState'))],
  },
  template: [
    element('span', 'wd-status-label', [{ kind: 'value', expr: field(open('_labels'), 'title') }]),
  ],
  open: [
    member('_tracker', 'class', true, {
      sets: 'wd-status-error',
      where: 'host',
      source: '_tracker = new ErrorTracker()',
    }),
    member('_labels', 'text', true, { source: '_labels = new StatusLabels()' }),
  ],
  styles: ['.wd-status { display: block; }\n.wd-status-error { color: #b00020; }'],
});

/** A list drawn item by item, each item's field as text, and its length read by a class. */
export const SIZES = component('Sizes', {
  host: {
    classes: ['wd-sizes'],
    bound: [
      classOn('wd-sizes-many', {
        kind: 'binary',
        op: '>',
        left: field(open('_options'), 'length'),
        right: literal(1),
      }),
    ],
  },
  template: [
    {
      kind: 'for',
      item: 'option',
      of: open('_options'),
      named: {},
      children: [
        element('span', 'wd-sizes-option', [
          { kind: 'value', expr: field(local('option'), 'label') },
        ]),
      ],
      empty: [element('span', 'wd-sizes-none', [text('None')])],
    },
  ],
  open: [
    member('_options', 'class', true, {
      sets: 'wd-sizes-many',
      where: 'host',
      source: '_options = this.sizes.map(toOption)',
    }),
    member('_options', 'list', true, { source: '_options = this.sizes.map(toOption)' }),
  ],
  styles: ['.wd-sizes { display: flex; }\n.wd-sizes-many { gap: 4px; }'],
});

/** A method called on a member's value: its result is no value a values file gives. */
export const PICKED = component('Picked', {
  host: {
    classes: ['wd-picked'],
    bound: [classOn('wd-picked-empty', method(open('_selection'), 'isEmpty'))],
  },
  template: [element('span', 'wd-picked-mark')],
  open: [
    member('_selection', 'class', true, {
      sets: 'wd-picked-empty',
      where: 'host',
      source: '_selection = new Selection()',
    }),
  ],
  styles: ['.wd-picked-empty { opacity: 0.5; }'],
});

/** A method of the class called with an argument, twice alike, and one called with nothing. */
export const FLOAT = component('Float', {
  host: {
    classes: ['wd-float'],
    bound: [
      classOn('wd-float-up', call(open('_floats'), literal('label'))),
      classOn('wd-float-ready', call(open('_ready'))),
    ],
  },
  template: [
    element('label', 'wd-float-label', [], {
      bound: [classOn('wd-float-label-up', call(open('_floats'), literal('label')))],
    }),
  ],
  open: [
    member('_floats', 'class', true, {
      sets: 'wd-float-up',
      where: 'host',
      source: "_floats(part) { return this.focused || part === 'label'; }",
    }),
    member('_floats', 'class', true, {
      sets: 'wd-float-label-up',
      source: "_floats(part) { return this.focused || part === 'label'; }",
    }),
    member('_ready', 'class', true, {
      sets: 'wd-float-ready',
      where: 'host',
      source: '_ready() { return this.loaded; }',
    }),
  ],
  styles: ['.wd-float-up { padding-top: 8px; }\n.wd-float-ready { opacity: 1; }'],
});

const FORWARDS_SOURCE = '_forwards(state) { return this.states.has(state); }';

/**
 * One method of the class called with two sets of literal arguments in the same example: each set
 * binds a class on the host, and the second one also decides whether an element stands.
 */
export const FORWARD = component('Forward', {
  host: {
    classes: ['wd-forward'],
    bound: [
      classOn('wd-forward-touched', call(open('_forwards'), literal('touched'))),
      classOn('wd-forward-dirty', call(open('_forwards'), literal('dirty'))),
    ],
  },
  template: [when(call(open('_forwards'), literal('dirty')), [element('span', 'wd-forward-mark')])],
  open: [
    member('_forwards', 'class', true, {
      sets: 'wd-forward-touched',
      where: 'host',
      source: FORWARDS_SOURCE,
    }),
    member('_forwards', 'class', true, {
      sets: 'wd-forward-dirty',
      where: 'host',
      source: FORWARDS_SOURCE,
    }),
    member('_forwards', 'condition', true, { source: FORWARDS_SOURCE }),
  ],
  styles: ['.wd-forward-touched { outline: 1px solid; }\n.wd-forward-dirty { color: #222; }'],
});

/** A method of the class called with an argument the front end could not read. */
export const UNWRAP = component('Unwrap', {
  host: {
    classes: ['wd-unwrap'],
    bound: [
      classOn(
        'wd-unwrap-off',
        call(open('_unwrap'), { kind: 'unknown', source: 'this.control?.disabled' }),
      ),
    ],
  },
  template: [element('span', 'wd-unwrap-mark')],
  open: [
    member('_unwrap', 'class', true, {
      sets: 'wd-unwrap-off',
      where: 'host',
      source: "_unwrap(value) { return typeof value === 'function' ? value() : value; }",
    }),
  ],
  styles: ['.wd-unwrap-off { opacity: 0.38; }'],
});

/** A list of lists drawn row by row: each loop names its own values, and a cell reads the names. */
export const GRID = component('Grid', {
  host: { classes: ['wd-grid'] },
  template: [
    {
      kind: 'for',
      item: 'row',
      of: open('_rows'),
      named: { rowIndex: '$index' },
      children: [
        {
          kind: 'for',
          item: 'cell',
          of: local('row'),
          named: { colIndex: '$index', last: '$last' },
          children: [
            element('span', 'wd-grid-cell', [{ kind: 'value', expr: local('cell') }], {
              bound: [
                attribute('data-row', local('rowIndex')),
                attribute('data-col', local('colIndex')),
                classOn('wd-grid-last', local('last')),
              ],
            }),
          ],
          empty: [],
        },
      ],
      empty: [],
    },
  ],
  open: [member('_rows', 'list', true, { source: '_rows = this.cells()' })],
});

const PANEL_SOURCE = { where: 'host', source: 'panel = inject(Panel)' };

/** An object read by a class a sheet names and by an attribute no sheet names (`look: false`). */
export const HEADER = component('Header', {
  host: {
    classes: ['wd-header'],
    bound: [
      classOn('wd-header-open', field(open('panel'), 'expanded')),
      attribute('tabindex', {
        kind: 'conditional',
        test: field(open('panel'), 'disabled'),
        yes: literal(-1),
        no: literal(0),
      }),
      // A call the values file holds no result of.
      attribute('aria-owns', method(open('panel'), 'owns')),
    ],
  },
  open: [
    member('panel', 'class', true, { ...PANEL_SOURCE, sets: 'wd-header-open' }),
    member('panel', 'attribute', false, { ...PANEL_SOURCE, sets: 'tabindex' }),
    member('panel', 'attribute', false, { ...PANEL_SOURCE, sets: 'aria-owns' }),
  ],
  styles: ['.wd-header { display: flex; }', '.wd-header-open { height: 64px; }'],
});
