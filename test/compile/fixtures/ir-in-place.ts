// Hand-written IR components for what an example draws where it stands: a host hidden or empty,
// parts HTML keeps only inside a table, the sheets that style a host from another component, and
// elements whose text React holds apart. The package, the components and the classes are invented.

import type { IrBinding, IrComponent, IrExpr } from '../../../src/compile/domain/ir.ts';
import { HOST_TAG } from '../../../src/compile/domain/ir.ts';
import { CHILDREN, component, element, input, literal, prop, property, slot, text } from './ir.ts';

const DIRECTIVE: IrComponent['origin'] = { file: 'dist/widgets.mjs', kind: 'directive' };

/** Whether the host stands as `tag`. */
const standsAs = (tag: string): IrExpr => ({
  kind: 'binary',
  op: '===',
  left: { kind: 'read', from: 'tag', name: HOST_TAG },
  right: literal(tag),
});

/** A host hidden at rest by its own attribute. */
export const HIDDEN_PANE = component('HiddenPane', {
  selector: 'wd-hidden-pane',
  host: { tags: ['wd-hidden-pane'], classes: ['wd-hidden-pane'], attributes: { hidden: '' } },
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-hidden-pane { display: block; padding: 8px; }'],
});

/** A host hidden only while a prop holds. */
export const CLOSABLE = component('Closable', {
  selector: 'wd-closable',
  host: {
    tags: ['wd-closable'],
    classes: ['wd-closable'],
    bound: [property('hidden', prop('closed'))],
  },
  props: [input('closed', 'boolean', 'false')],
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-closable { display: block; }'],
});

/** An element of its own tag with an empty template, no class and no style. */
export const PICKER = component('Picker', {
  selector: 'wd-picker',
  host: { tags: ['wd-picker'] },
  template: [],
});

/** One whose whole template is a part its class draws elsewhere, with a value given there. */
export const POPUP = component('Popup', {
  selector: 'wd-popup',
  host: { tags: ['wd-popup'] },
  slots: CHILDREN,
  template: [
    { kind: 'fragment', name: '', children: [element('div', 'wd-popup-panel', [slot()])] },
  ],
  styles: ['.wd-popup-panel { padding: 8px; }'],
});

/** An empty template whose host class gives it a box. */
export const RULE = component('Rule', {
  selector: 'wd-rule',
  host: { tags: ['wd-rule'], classes: ['wd-rule'] },
  template: [],
  styles: ['.wd-rule { display: block; border-top: 1px solid #ccc; }'],
});

/** An empty template whose sheet names its tag. */
export const SPACER = component('Spacer', {
  selector: 'wd-spacer',
  host: { tags: ['wd-spacer'] },
  template: [],
  styles: ['wd-spacer { display: block; height: 8px; }'],
});

/** A row that is its own element or a table row; the parent's content is drawn in it. */
export const GRID_ROW = component('GridRow', {
  selector: 'wd-row, tr[wdRow]',
  host: { tags: ['wd-row', 'tr'], classes: ['wd-row'], attributes: { role: 'row' } },
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-row { display: table-row; }'],
});

/** A cell that is its own element or a table cell. */
export const GRID_CELL = component('GridCell', {
  selector: 'wd-cell, td[wdCell]',
  host: { tags: ['wd-cell', 'td'], classes: ['wd-cell'], attributes: { role: 'cell' } },
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-cell { padding: 0 16px; }'],
});

/** A directive on a table: what stands in its element is its content. */
export const GRID = component('Grid', {
  selector: 'table[wdGrid]',
  origin: DIRECTIVE,
  host: { tags: ['table'], classes: ['wd-grid'] },
  styles: ['.wd-grid { border-collapse: collapse; }'],
});

/** A part with a sheet of its own that styles none of its host's classes. */
export const TAB_LINK = component('TabLink', {
  selector: 'wd-tab-link',
  host: { tags: ['wd-tab-link'], classes: ['wd-tab'] },
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-tab-link-label { font-weight: 500; }'],
});

/** Four sheets with a selector that starts with the tab's class or its tag. */
export const TAB_OWNERS = [
  component('TabNav', {
    host: { classes: ['wd-tab-nav'] },
    template: [element('nav', 'wd-tab-nav-bar')],
    styles: ['.wd-tab-nav { display: flex; }\n.wd-tab { padding: 0 24px; place-content: center; }'],
  }),
  component('TabBar', {
    host: { classes: ['wd-tab-bar'] },
    styles: ['.wd-tab-bar { display: block; }\n.wd-tab:hover { color: #222; }'],
  }),
  component('TabStrip', {
    host: { classes: ['wd-tab-strip'] },
    styles: ['.wd-tab-strip { gap: 0; }\n.wd-tab.wd-tab-active .wd-tab-mark { opacity: 1; }'],
  }),
  component('TabGroup', {
    host: { classes: ['wd-tab-group'] },
    styles: ['.wd-tab-group { display: grid; }\nwd-tab-link > .wd-tab-link-label { margin: 0; }'],
  }),
];

/** A sheet that names the tab only inside its own element: the tab alone is not styled by it. */
export const TAB_PANEL = component('TabPanel', {
  host: { classes: ['wd-tab-panel'] },
  styles: ['.wd-tab-panel { display: block; }\n.wd-tab-panel .wd-tab { color: #b00020; }'],
});

/** A part with no sheet of its own, styled by the fourth sheet that names it. */
export const MENU_ITEM = component('MenuItem', {
  selector: 'button[wdMenuItem]',
  host: { tags: ['button'], classes: ['wd-menu-item'] },
  slots: CHILDREN,
  template: [slot()],
});

/** Three sheets that name the menu item inside another element, then the one that styles it. */
export const MENU_SHEETS = [
  component('ButtonBase', {
    host: { classes: ['wd-button-base'] },
    styles: ['.wd-button-base { border: 0; }\n.wd-button-base .wd-menu-item { color: inherit; }'],
  }),
  component('IconBox', {
    host: { classes: ['wd-icon-box'] },
    styles: ['.wd-icon-box { width: 24px; }\n.wd-icon-box + .wd-menu-item { margin: 0; }'],
  }),
  component('OptionRow', {
    host: { classes: ['wd-option-row'] },
    styles: ['.wd-option-row { display: flex; }\n.wd-option-row > .wd-menu-item { gap: 0; }'],
  }),
  component('Menu', {
    host: { classes: ['wd-menu'] },
    styles: ['.wd-menu { display: block; }\n.wd-menu-item { display: flex; height: 48px; }'],
  }),
];

/** A directive on an input or a textarea: in a textarea its content is the first value. */
export const TEXT_FIELD = component('TextField', {
  selector: 'input[wdTextField], textarea[wdTextField]',
  origin: DIRECTIVE,
  host: { tags: ['input', 'textarea'], classes: ['wd-text-field'] },
  styles: ['.wd-text-field { font: inherit; }'],
});

/** An element the person types in, with the parent's content in it. */
export const EDIT_TEXT = component('EditText', {
  selector: 'span[wdEditText]',
  host: {
    tags: ['span'],
    classes: ['wd-edit-text'],
    attributes: { role: 'textbox', contenteditable: 'true' },
  },
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-edit-text { outline: none; }'],
});

/**
 * A table of its own tag or a table: standing as a table it draws its parent's content in its
 * head, its body and its foot, each the place of the default slot.
 */
export const TINY_TABLE = component('TinyTable', {
  selector: 'wd-table, table[wdTable]',
  host: { tags: ['wd-table', 'table'], classes: ['wd-table'] },
  slots: CHILDREN,
  template: [
    {
      kind: 'if',
      branches: [
        {
          test: standsAs('table'),
          children: [
            element('thead', 'wd-table-head', [slot()], { attributes: { role: 'rowgroup' } }),
            element('tbody', 'wd-table-body', [slot()]),
            element('tfoot', 'wd-table-foot', [slot()], { attributes: { role: 'rowgroup' } }),
          ],
        },
        { test: null, children: [slot()] },
      ],
    },
  ],
  styles: ['.wd-table { display: table; }'],
});

/** A table whose content stands in a row of its head and in its body: places that need other parts. */
export const SPLIT_TABLE = component('SplitTable', {
  selector: 'table[wdSplitTable]',
  host: { tags: ['table'], classes: ['wd-split-table'] },
  slots: CHILDREN,
  template: [
    element('thead', 'wd-split-head', [element('tr', 'wd-split-row', [slot()])]),
    element('tbody', 'wd-split-body', [slot()]),
  ],
});

/** A body of its own tag or a table body, with a label of its own after the parent's rows. */
export const TINY_BODY = component('TinyBody', {
  selector: 'wd-body, tbody[wdBody]',
  host: { tags: ['wd-body', 'tbody'], classes: ['wd-body'], attributes: { role: 'rowgroup' } },
  slots: CHILDREN,
  template: [slot(), element('span', 'wd-body-label', [text('Week')])],
  styles: [
    [
      '.wd-body { display: table-row-group; }',
      '.wd-body-label { display: block; height: 12px; background: rgb(32, 48, 74); }',
    ].join('\n'),
  ],
});

/** A host its own sheet hides by its tag, with a panel in it: only a script shows it. */
export const SHUT_MENU = component('ShutMenu', {
  selector: 'wd-shut-menu',
  host: { tags: ['wd-shut-menu'] },
  slots: CHILDREN,
  template: [element('div', 'wd-shut-menu-panel', [slot()], { attributes: { role: 'menu' } })],
  styles: ['wd-shut-menu { display: none; }\n.wd-shut-menu-panel { padding: 8px; }'],
});

/** An empty host with a class, hidden by its own sheet by that class. */
export const SHUT_PICK = component('ShutPick', {
  selector: 'wd-shut-pick',
  host: { tags: ['wd-shut-pick'], classes: ['wd-shut-pick'] },
  template: [],
  styles: ['.wd-shut-pick { display: none; }\n.wd-shut-pick-panel { padding: 8px; }'],
});

/** A host its sheet hides only with another class, an attribute or inside another element. */
export const FOLD = component('Fold', {
  selector: 'wd-fold',
  host: { tags: ['wd-fold'], classes: ['wd-fold'] },
  slots: CHILDREN,
  template: [slot()],
  styles: [
    [
      '.wd-fold { display: block; padding: 8px; }',
      '.wd-fold.wd-fold-shut { display: none; }',
      'wd-fold[hidden] { display: none; }',
      'wd-shelf wd-fold { display: none; }',
    ].join('\n'),
  ],
});

/** A style the host binds to a value. */
const styleOn = (name: string, value: string): IrBinding => ({
  target: 'style',
  name,
  value: literal(value),
});

/** An empty element of its own tag whose style sets only a custom property: it has no box. */
export const STEPS = component('Steps', {
  selector: 'wd-steps, wd-steps-column',
  host: { tags: ['wd-steps', 'wd-steps-column'], bound: [styleOn('--wd-steps-speed', '225ms')] },
  template: [],
  styles: ['.wd-steps-row { display: block; }'],
});

/** The same with a style that also sets a height: it has a box. */
export const SIZED_STEPS = component('SizedSteps', {
  selector: 'wd-sized-steps',
  host: {
    tags: ['wd-sized-steps'],
    bound: [styleOn('--wd-steps-speed', '225ms'), styleOn('height', '8px')],
  },
  template: [],
});

/** Rows with no tag of their own: the one that draws them gives the tag. A label stands after the rows. */
export const DAY_ROWS = component('DayRows', {
  selector: '[wdDayRows]',
  host: { tags: [], classes: ['wd-day-rows'] },
  template: [
    element('tr', 'wd-day-row', [element('td', 'wd-day', [text('1')])]),
    element('span', 'wd-day-rows-label', [text('Week')]),
  ],
  styles: ['.wd-day-rows-label { display: block; height: 12px; }'],
});

/** A table whose body another component draws, as a table body. */
export const DAY_TABLE = component('DayTable', {
  selector: 'wd-day-table',
  host: { tags: ['wd-day-table'], classes: ['wd-day-table'] },
  template: [
    element('table', 'wd-day-grid', [
      {
        kind: 'component',
        name: 'DayRows',
        tag: 'tbody',
        attributes: { wdDayRows: '' },
        bound: [],
        listeners: [],
        children: [],
      },
    ]),
  ],
  styles: ['.wd-day-table { display: block; }'],
});
