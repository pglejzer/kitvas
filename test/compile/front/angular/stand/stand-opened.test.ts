// The Angular front end's reading of parts a parent draws only once it is opened, or draws itself.
// A part whose needed token only a component that takes no content gives stands in that component,
// to be opened; one that cannot be drawn there but through a part that takes content stands in that
// part. A directive on a lazy template stands in the parent whose content query asks for it, with
// the boolean input the parent's code reads where it draws that template, or, with none, the
// method that opens the parent. A component a parent's
// code hands to a call as the default of its first argument stands within that parent: the run
// reads it in the parent's own drawing. A component whose template is parts only its parent draws
// has no element of its own where that parent draws nothing of what it holds. The package is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageOf,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

/** A content query that keeps only its first match of `predicate` in `field`. */
const firstOf = (field: string, predicate: string): string =>
  `queries: [{ propertyName: "${field}", first: true, predicate: ${predicate}, descendants: true }]`;

const EXPORTED = [
  'TinyCalendar',
  'TinyCalendarHeader',
  'TinyMenu',
  'TinyMenuContent',
  'TinyPanel',
  'TinyPanelContent',
  'TinyPanelFoot',
  'TinyPicker',
  'TinyPickerActions',
  'TinyPickerApply',
];

const OPENED = packageOf(
  '@tiny/opened',
  [
    'class TinyPortal {',
    '  constructor(type) {',
    '    this.type = type;',
    '  }',
    '}',
    'class TinyPickerBase {}',
    // A picker that takes no content: it draws what its actions hand it only once opened.
    declaration(
      'class TinyPicker extends TinyPickerBase',
      'Component',
      [
        ...drawn('wd-picker', ''),
        'providers: [{ provide: TinyPickerBase, useExisting: TinyPicker }]',
      ],
      ['open() {', '  this._opened = true;', '}'],
    ),
    // Actions that take content and hand their template to the picker, and a button in them.
    declaration(
      'class TinyPickerActions',
      'Component',
      drawn(
        'wd-picker-actions, wd-range-picker-actions',
        '<ng-template><div class="wd-picker-actions"><ng-content></ng-content></div></ng-template>',
      ),
      [
        '_picker = inject(TinyPickerBase);',
        'ngAfterViewInit() {',
        '  this._picker.registerActions(this._template);',
        '}',
      ],
    ),
    declaration(
      'class TinyPickerApply',
      'Directive',
      ['selector: "[wdPickerApply]"'],
      ['_picker = inject(TinyPickerBase);'],
    ),
    // A panel that draws its lazy content once a boolean input of its own is true.
    declaration(
      'class TinyPanelContent',
      'Directive',
      ['selector: "ng-template[wdPanelContent]"'],
      ['_template = inject(TemplateRef);'],
    ),
    declaration(
      'class TinyPanel',
      'Component',
      [
        ...drawn('wd-panel', '<div class="wd-panel__body"><ng-content></ng-content></div>'),
        'inputs: { disabled: ["disabled", "disabled", booleanAttribute], expanded: ["expanded", "expanded", booleanAttribute] }',
        firstOf('_lazy', 'TinyPanelContent'),
      ],
      [
        '_lazy;',
        '_portal = null;',
        'ngAfterContentInit() {',
        '  if (this.disabled) {',
        '    this._portal = null;',
        '  }',
        '  if (this._lazy) {',
        '    this.opened.pipe(filter(() => this.expanded && !this._portal)).subscribe(() => {',
        '      this._portal = new TinyPortal(this._lazy._template);',
        '    });',
        '  }',
        '}',
      ],
    ),
    // A foot that hands its template to the panel, which draws what its element holds too.
    declaration(
      'class TinyPanelFoot',
      'Component',
      drawn(
        'wd-panel-foot, wd-panel-end',
        '<ng-template><div class="wd-panel-foot"><ng-content></ng-content></div></ng-template>',
      ),
      ['_panel = inject(TinyPanel);'],
    ),
    // A menu whose lazy content its trigger draws: its own code never reads it.
    declaration(
      'class TinyMenuContent',
      'Directive',
      ['selector: "ng-template[wdMenuContent]"'],
      ['_template = inject(TemplateRef);'],
    ),
    declaration(
      'class TinyMenu',
      'Component',
      [
        ...drawn(
          'wd-menu',
          '<ng-template><div class="wd-menu__panel"><ng-content></ng-content></div></ng-template>',
        ),
        'inputs: { overlap: ["overlap", "overlap", booleanAttribute] }',
        firstOf('lazyContent', 'TinyMenuContent'),
      ],
      ['lazyContent;', 'overlap = false;'],
    ),
    // A calendar whose code draws its header, unless it is handed another one.
    declaration(
      'class TinyCalendarHeader',
      'Component',
      drawn(
        'wd-calendar-header',
        '<span class="wd-calendar-header__label">{{ calendar.label }}</span>',
      ),
      ['calendar = inject(TinyCalendar);'],
    ),
    declaration(
      'class TinyCalendar',
      'Component',
      [
        ...drawn('wd-calendar', '<div class="wd-calendar__head"></div>'),
        'inputs: { headerComponent: "headerComponent" }',
      ],
      [
        'label = "May";',
        'ngAfterContentInit() {',
        '  this._header = new TinyPortal(this.headerComponent || TinyCalendarHeader);',
        '}',
      ],
    ),
  ],
  EXPORTED,
);

const IR = irOfPackage(OPENED);

const standOf = (name: string): IrComponent['stand'] => componentIn(IR, name).stand;

test('a part whose needed token only a component that takes no content gives stands in that component', () => {
  assert.equal(standOf('TinyPickerActions').inside, 'TinyPicker');
});

test('a component whose template only its parent draws has no element of its own in a parent that draws nothing of what it holds', () => {
  const actions = componentIn(IR, 'TinyPickerActions');
  assert.equal(actions.stand.trigger, null);
  assert.equal(actions.stand.alone, true);
  // Its tag leaves no choice: the first stands for it in the run's markup.
  assert.deepEqual(actions.host.tags, ['wd-picker-actions']);
  assert.deepEqual(actions.stand.opens, ['<wd-picker-actions']);
});

test('one in a parent that draws what it holds keeps its element, with each of its tags', () => {
  const foot = componentIn(IR, 'TinyPanelFoot');
  assert.equal(foot.stand.inside, 'TinyPanel');
  assert.equal(foot.stand.trigger, null);
  assert.equal(Object.hasOwn(foot.stand, 'alone'), false);
  assert.deepEqual(foot.host.tags, ['wd-panel-foot', 'wd-panel-end']);
});

test('a part that component draws only through a part that takes content stands in that part', () => {
  // The button needs what the picker gives too: the picker draws it only inside its actions.
  assert.equal(standOf('TinyPickerApply').inside, 'TinyPickerActions');
});

test('a part whose needed service an opened part and one that stands at rest both give stands in the one at rest', () => {
  const flyouts = packageOf(
    '@tiny/flyouts',
    [
      'class TinyFlow {}',
      declaration('class TinyFlyout', 'Component', [
        ...drawn(
          'wd-flyout',
          '<ng-template><div class="wd-flyout"><ng-content></ng-content></div></ng-template>',
        ),
        'providers: [TinyFlow]',
      ]),
      declaration('class TinyBar', 'Directive', [
        'selector: "[wdBar]"',
        'providers: [{ provide: TinyFlow, useClass: TinyFlow }]',
      ]),
      declaration(
        'class TinyLine',
        'Component',
        drawn('wd-line', '<b class="wd-line__text"><ng-content></ng-content></b>'),
        ['flow = inject(TinyFlow);'],
      ),
    ],
    ['TinyFlyout', 'TinyBar', 'TinyLine'],
  );
  // Failed while the first giver was taken: the flyout opens only at a press, so the copy stood
  // alone with no service, and its class threw at the first event that reached it.
  assert.equal(componentIn(irOfPackage(flyouts), 'TinyLine').stand.inside, 'TinyBar');
});

test("a directive on a lazy template stands in its parent with the boolean input the parent's code reads where it draws it", () => {
  assert.equal(standOf('TinyPanelContent').inside, 'TinyPanel');
  assert.equal(standOf('TinyPanelContent').template, true);
  // The input it reads in that statement, not one it reads elsewhere.
  assert.equal(standOf('TinyPanelContent').shownWhen, 'expanded');
  // Failed while the template's tag was the host's: the framework's template is never an element
  // of the page, so the directive on it has no tag of its own (its copy draws what the run draws).
  assert.deepEqual(componentIn(IR, 'TinyPanelContent').host.tags, []);
  // A parent whose own code never reads its lazy content names none: what opens it draws it.
  assert.equal(standOf('TinyMenuContent').inside, 'TinyMenu');
  assert.equal(Object.hasOwn(standOf('TinyMenuContent'), 'shownWhen'), false);
});

test('a directive on a lazy template names the method that opens its parent when no input shows it', () => {
  const lazy = (type: string, attribute: string): string =>
    declaration(
      `class ${type}`,
      'Directive',
      [`selector: "[${attribute}]"`],
      ['template = inject(TemplateRef);'],
    );
  const crates = packageWith(
    '@tiny/crates',
    'crates',
    [
      lazy('TinyCrateContent', 'wdCrateContent'),
      declaration(
        'class TinyCrate',
        'Component',
        [...drawn('wd-crate', ''), firstOf('content', 'TinyCrateContent')],
        ['content;', 'open() {', '  this.panel.draw(this.content.template);', '}'],
      ),
      lazy('TinyShelfContent', 'wdShelfContent'),
      declaration('class TinyShelf', 'Component', [
        ...drawn('wd-shelf', ''),
        firstOf('content', 'TinyShelfContent'),
      ]),
    ],
    ['TinyCrate', 'TinyCrateContent', 'TinyShelf', 'TinyShelfContent'],
    typesOf(
      [
        ...declared('TinyCrate', ['open(): void;'], 'cmp', 'wd-crate'),
        ...declared('TinyShelf', [], 'cmp', 'wd-shelf'),
      ],
      ['TinyCrate', 'TinyShelf'],
    ),
  );
  const ir = irOfPackage(crates);
  // Failed while nothing said how the parent opens: the run stood the part in a closed one.
  assert.equal(componentIn(ir, 'TinyCrateContent').stand.openedBy, 'open');
  assert.equal(Object.hasOwn(componentIn(ir, 'TinyShelfContent').stand, 'openedBy'), false);
});

test("a component a parent's code hands to a call as the default of its first argument stands within that parent", () => {
  assert.equal(standOf('TinyCalendarHeader').within, 'TinyCalendar');
  // The parent itself stands within nothing.
  assert.equal(Object.hasOwn(standOf('TinyCalendar'), 'within'), false);
});
