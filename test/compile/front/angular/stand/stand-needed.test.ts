// The Angular front end's reading of where a component's own code needs it to stand. It stands in
// the declaration of the package that gives what it injects: the class itself, one that extends it
// or provides it, a directive too; an optional inject counts when its code throws without it. One
// that injects as optional a token of a declaration whose content query asks for it may be held
// there (`holder`) and still stands alone. It
// holds the directive that gives the first match of a content query its start throws without, read
// through a getter or a method, and through a function of its module that throws, or one the query
// itself requires. An input it needs
// whose declared type is a component of the package names that component. A directive that takes
// the template it stands on stands in the declaration whose content query asks for it; one nothing
// asks for is skipped. A member the
// part it hands itself to throws without as it starts is one it throws without, and a part that
// part asks for in a list it throws without stands beside its other forms. The packages are
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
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

/** The providers entry of a declaration that gives `token` as itself. */
const giving = (token: string, type: string): string =>
  `providers: [{ provide: ${token}, useExisting: ${type} }]`;

/** A component of its own tag that draws its content in an element of its own. */
const holding = (
  type: string,
  tag: string,
  fields: string[] = [],
  members: string[] = [],
): string =>
  declaration(
    `class ${type}`,
    'Component',
    [...drawn(tag, `<div class="${tag}__body"><ng-content></ng-content></div>`), ...fields],
    members,
  );

/** A content query that keeps only its first match of `predicate` in `field`. */
const firstOf = (field: string, predicate: string): string =>
  `queries: [{ propertyName: "${field}", first: true, predicate: ${predicate}, descendants: true }]`;

/** A start hook, or a method, `head` that throws `words` when `missing` holds. */
const throwing = (head: string, missing: string, words: string): string[] => [
  `${head} {`,
  `  if (${missing} && (typeof ngDevMode === "undefined" || ngDevMode)) {`,
  `    throw Error("${words}");`,
  '  }',
  '}',
];

/** A required signal input `name`, given under `source`. */
const required = (name: string, source: string): string =>
  `${name}: { classPropertyName: "${name}", publicName: "${source}", isSignal: true, isRequired: true, transformFunction: null }`;

const EXPORTED = [
  'TinyBox',
  'TinyCard',
  'TinyCell',
  'TinyChip',
  'TinyChipIcon',
  'TinyClock',
  'TinyClockToggle',
  'TinyColumn',
  'TinyDeck',
  'TinyField',
  'TinyHeading',
  'TinyInput',
  'TinyLabel',
  'TinyNav',
  'TinyNavPanel',
  'TinyRowDef',
  'TinySelect',
  'TinySlider',
  'TinySort',
  'TinyStep',
  'TinyStepLabel',
  'TinyTab',
  'TinyTabLabel',
  'TinyTagField',
  'TinyTagGrid',
  'TinyTagHint',
  'TinyThumb',
];

/** A component whose input `grid` alone gives its field `_grid`, and whose `hook` runs `start`. */
const tagged = (type: string, tag: string, hook: string, start: string): string =>
  holding(
    type,
    tag,
    ['inputs: { grid: "grid" }'],
    [
      'set grid(value) {',
      '  if (value) {',
      '    this._grid = value;',
      '  }',
      '}',
      '_grid;',
      `${hook}() {`,
      `  ${start}`,
      '}',
    ],
  );

const NEEDS = packageWith(
  '@tiny/needs',
  'needs',
  [
    "const TINY_THUMB = new InjectionToken('TinyThumb');",
    "const TINY_TAB_LABEL = new InjectionToken('TinyTabLabel');",
    'class BaseColumn {}',
    'class TinyControl {}',
    'function fail() {',
    '  throw Error("wd-slider: give it a thumb.");',
    '}',
    'function checkThumb(thumb) {',
    '  if (!thumb) {',
    '    fail();',
    '  }',
    '}',
    // Rule 1: a column, a directive that gives the base its cell injects; a sort the heading injects
    // as optional and throws without; a label that injects the sort as optional and reads it only.
    declaration('class TinyColumn extends BaseColumn', 'Directive', [
      'selector: "[wdColumn]"',
      'inputs: { name: ["wdColumn", "name"] }',
      giving('BaseColumn', 'TinyColumn'),
    ]),
    holding('TinyCell', 'wd-cell', [], ['_column = inject(BaseColumn);']),
    declaration('class TinySort', 'Directive', ['selector: "[wdSort]"']),
    holding(
      'TinyHeading',
      'wd-heading',
      [],
      [
        '_sort = inject(TinySort, { optional: true });',
        ...throwing('constructor()', '!this._sort', 'wd-heading: stand it in a wd-sort.'),
      ],
    ),
    holding(
      'TinyLabel',
      'wd-label',
      [],
      [
        '_sort = inject(TinySort, { optional: true });',
        'constructor() {',
        '  this._sorted = this._sort !== null;',
        '}',
      ],
    ),
    // A card that injects a token as optional that a deck gives, whose content query asks for it.
    "const TINY_DECK = new InjectionToken('TinyDeck');",
    holding('TinyCard', 'wd-card', [], ['_deck = inject(TINY_DECK, { optional: true });']),
    holding('TinyDeck', 'wd-deck', [
      giving('TINY_DECK', 'TinyDeck'),
      'queries: [{ propertyName: "cards", predicate: TinyCard }]',
    ]),
    // Rule 2: a field whose control a component and a directive give; a slider whose thumb a
    // function of the module checks; a chip whose icon nothing throws without.
    holding('TinySelect', 'wd-select', [giving('TinyControl', 'TinySelect')]),
    declaration('class TinyInput', 'Directive', [
      'selector: "input[wdInput]"',
      giving('TinyControl', 'TinyInput'),
    ]),
    holding(
      'TinyField',
      'wd-field',
      [firstOf('_control', 'TinyControl')],
      [
        '_explicit = null;',
        '_control;',
        'get control() {',
        '  return this._explicit || this._control;',
        '}',
        'ngAfterContentInit() {',
        '  this._assertControl();',
        '}',
        ...throwing('_assertControl()', '!this.control', 'wd-field: give it a control.'),
      ],
    ),
    declaration('class TinyThumb', 'Directive', [
      'selector: "input[wdThumb]"',
      giving('TINY_THUMB', 'TinyThumb'),
    ]),
    holding(
      'TinySlider',
      'wd-slider',
      [firstOf('_thumb', 'TINY_THUMB')],
      [
        '_thumb;',
        'ngAfterViewInit() {',
        '  checkThumb(this._thumbOf());',
        '}',
        '_thumbOf() {',
        '  return this._thumb;',
        '}',
      ],
    ),
    declaration('class TinyChipIcon', 'Directive', ['selector: "[wdChipIcon]"']),
    holding(
      'TinyChip',
      'wd-chip',
      [firstOf('_icon', 'TinyChipIcon')],
      ['_icon;', 'ngAfterContentInit() {', '  this._iconed = !!this._icon;', '}'],
    ),
    // A box whose content query itself requires its first match.
    holding(
      'TinyBox',
      'wd-box',
      [firstOf('_entry', 'TinyInput')],
      ['_entry = contentChild.required(TinyInput);'],
    ),
    // Rule 3: a nav that throws without its panel, and a toggle that requires its clock.
    holding('TinyNavPanel', 'wd-nav-panel'),
    holding(
      'TinyNav',
      'wd-nav',
      ['inputs: { panel: "panel", next: "next" }'],
      throwing('ngAfterViewInit()', '!this.panel', 'wd-nav: give it a panel.'),
    ),
    declaration('class TinyClock', 'Component', drawn('wd-clock', '')),
    holding('TinyClockToggle', 'wd-clock-toggle', [
      `inputs: { ${required('clock', 'for')}, ${required('label', 'label')} }`,
    ]),
    // A tag field whose start reads a member of the grid only its input's setter gives, and a hint
    // that tests the grid first.
    holding('TinyTagGrid', 'wd-tag-grid'),
    tagged('TinyTagField', 'wd-tag-field', 'ngOnChanges', 'this._grid.changes.next();'),
    tagged('TinyTagHint', 'wd-tag-hint', 'ngOnInit', 'this._grid && this._grid.changes.next();'),
    // Rule 4: labels that take the template they stand on, asked for by a step and a tab, and a
    // definition nothing asks for.
    declaration(
      'class TinyStepLabel',
      'Directive',
      ['selector: "[wdStepLabel]"'],
      ['template = inject(TemplateRef);'],
    ),
    holding('TinyStep', 'wd-step', [firstOf('label', 'TinyStepLabel')]),
    declaration(
      'class TinyTabLabel',
      'Directive',
      ['selector: "[wdTabLabel]"', giving('TINY_TAB_LABEL', 'TinyTabLabel')],
      ['constructor() {', '  this.template = inject(TemplateRef);', '}'],
    ),
    holding('TinyTab', 'wd-tab', [firstOf('templateLabel', 'TINY_TAB_LABEL')]),
    declaration(
      'class TinyRowDef',
      'Directive',
      ['selector: "[wdRowDef]"'],
      ['template = inject(TemplateRef);'],
    ),
  ],
  EXPORTED,
  typesOf(
    [
      "import { InputSignal } from '@angular/core';",
      ...declared('TinyNavPanel', [], 'cmp', 'wd-nav-panel'),
      ...declared(
        'TinyNav',
        ['panel: TinyNavPanel | undefined;', 'next: TinyNavPanel | null;'],
        'cmp',
        'wd-nav',
      ),
      ...declared('TinyClock', [], 'cmp', 'wd-clock'),
      ...declared(
        'TinyClockToggle',
        ['readonly clock: InputSignal<TinyClock>;', 'readonly label: InputSignal<string>;'],
        'cmp',
        'wd-clock-toggle',
      ),
      ...declared('TinyTagGrid', [], 'cmp', 'wd-tag-grid'),
      ...declared('TinyTagField', ['set grid(value: TinyTagGrid);'], 'cmp', 'wd-tag-field'),
      ...declared('TinyTagHint', ['set grid(value: TinyTagGrid);'], 'cmp', 'wd-tag-hint'),
    ],
    [
      'TinyClock',
      'TinyClockToggle',
      'TinyNav',
      'TinyNavPanel',
      'TinyTagField',
      'TinyTagGrid',
      'TinyTagHint',
    ],
  ),
);

const IR = irOfPackage(NEEDS);

const standOf = (name: string): IrComponent['stand'] => componentIn(IR, name).stand;

test('a component stands in the directive that gives the base class it injects', () => {
  assert.equal(standOf('TinyCell').inside, 'TinyColumn');
});

test('an optional inject its code throws without is one it stands in; one it only reads is not', () => {
  assert.equal(standOf('TinyHeading').inside, 'TinySort');
  assert.equal(standOf('TinyLabel').inside, null);
});

test('one that takes as optional a token of a declaration whose content query asks for it may be held there; it stands alone', () => {
  assert.equal(standOf('TinyCard').inside, null);
  assert.equal(standOf('TinyCard').holder, 'TinyDeck');
  // A sort asks for no label: the label may be held by nothing.
  assert.equal(Object.hasOwn(standOf('TinyLabel'), 'holder'), false);
  // One that must stand in a part names no holder.
  assert.equal(Object.hasOwn(standOf('TinyHeading'), 'holder'), false);
});

test('a component holds the directive that gives the first match its start throws without, read through a getter', () => {
  // A component gives the control first; the directive stands on a plain element.
  assert.equal(standOf('TinyField').requires, 'TinyInput');
});

test('what a function of its module that throws is given counts, read through a method', () => {
  assert.equal(standOf('TinySlider').requires, 'TinyThumb');
});

test('a component holds the directive a content query requires its first match to give', () => {
  // Failed while only a `throw` of the package's own code counted: the framework itself refused
  // the example, whose query matched nothing.
  assert.equal(standOf('TinyBox').requires, 'TinyInput');
  const atRest = componentOf(describeIr(IR, noValues), 'TinyBox').examples[0];
  assert.match(atRest?.mount.markup ?? '', /^<wd-box\b[^>]*><input wdInput>/);
});

test('a first match nothing throws without is not required', () => {
  assert.equal(Object.hasOwn(standOf('TinyChip'), 'requires'), false);
});

test('an input the start throws without, or one the declaration requires, names the component its type takes', () => {
  // The next panel is neither: only the panel is named.
  assert.deepEqual(standOf('TinyNav').refers, { panel: 'TinyNavPanel' });
  // A required text takes no component.
  assert.deepEqual(standOf('TinyClockToggle').refers, { clock: 'TinyClock' });
  // Failed while a required text had no value: the framework threw as the class read it.
  assert.deepEqual(standOf('TinyClockToggle').starts, { label: "'a'" });
  // A component of the package is no value to start with.
  assert.equal(Object.hasOwn(standOf('TinyNav'), 'starts'), false);
  assert.equal(Object.hasOwn(standOf('TinyNavPanel'), 'refers'), false);
});

test('an input whose setter alone gives a field the start reads a member of names the component its type takes', () => {
  assert.deepEqual(standOf('TinyTagField').refers, { grid: 'TinyTagGrid' });
  // A start that tests the field first needs nothing.
  assert.equal(Object.hasOwn(standOf('TinyTagHint'), 'refers'), false);
});

test('a directive that takes its template stands on one, in the declaration whose content query asks for it', () => {
  // Asked for by its class, and by a token it provides.
  assert.equal(standOf('TinyStepLabel').inside, 'TinyStep');
  assert.equal(standOf('TinyTabLabel').inside, 'TinyTab');
  for (const name of ['TinyStepLabel', 'TinyTabLabel'])
    assert.equal(standOf(name).template, true, name);
  // One nothing asks for draws nothing: it is skipped (`front.test.ts`).
  assert.equal(
    IR.components.some((one) => one.name === 'TinyRowDef'),
    false,
  );
  // A component never stands on a template.
  assert.equal(Object.hasOwn(standOf('TinyStep'), 'template'), false);
});

/** A component of its own attribute, which names its input; its start runs `start`. */
const keyed = (type: string, attribute: string, start: string): string =>
  declaration(
    `class ${type}`,
    'Component',
    [
      ...drawn(`[${attribute}]`, '<span class="wd-keyed"><ng-content></ng-content></span>'),
      `inputs: { key: ["${attribute}", "key"] }`,
    ],
    ['_order = inject(TinyOrder);', 'key;', 'ngOnInit() {', `  ${start}`, '}'],
  );

/** The content queries of a range: its one knob, its knobs and its ticks. */
const RANGE_QUERIES = [
  '{ propertyName: "_knob", first: true, predicate: TINY_KNOB, descendants: true }',
  '{ propertyName: "_knobs", predicate: TINY_RANGE_KNOB }',
  '{ propertyName: "_ticks", predicate: TinyTick }',
].join(', ');

const REGISTERED = [
  'TinyEntry',
  'TinyKnob',
  'TinyOrder',
  'TinyOrderItem',
  'TinyOrderMark',
  'TinyRange',
  'TinyRangeKnob',
  'TinyStrictEntry',
  'TinyTick',
  'TinyWizard',
];

/** A class declared as a service, with `more` in its declaration's options. */
const service = (type: string, more: string): string[] => [
  `class ${type} {`,
  `  static ɵprov = i0.ɵɵngDeclareService({ ngImport: i0, type: ${type}${more} });`,
  '}',
];

const REGISTERS = packageWith(
  '@tiny/registers',
  'registers',
  [
    // An order whose method throws without the key of the item it is handed; one only reads it.
    declaration(
      'class TinyOrder',
      'Directive',
      ['selector: "[wdOrder]"'],
      [
        'register(item) {',
        '  if (!item.key) {',
        '    throw Error("wd-order: give each item a key.");',
        '  }',
        '}',
        'watch(item) {',
        '  this._watched = item.key;',
        '}',
      ],
    ),
    keyed('TinyOrderItem', 'wd-order-item', 'this._order.register(this);'),
    keyed('TinyOrderMark', 'wd-order-mark', 'this._order.watch(this);'),
    // A range that throws without its one knob or its knobs, a knob of two forms, and a tick.
    "const TINY_RANGE = new InjectionToken('TinyRange');",
    "const TINY_KNOB = new InjectionToken('TinyKnob');",
    "const TINY_RANGE_KNOB = new InjectionToken('TinyRangeKnob');",
    holding(
      'TinyRange',
      'wd-range',
      [giving('TINY_RANGE', 'TinyRange'), `queries: [${RANGE_QUERIES}]`],
      [
        '_knob;',
        '_knobs;',
        '_ticks;',
        ...throwing('ngAfterViewInit()', '!this._knob && !this._knobs.length', 'wd-range: knob.'),
      ],
    ),
    declaration(
      'class TinyKnob',
      'Directive',
      ['selector: "input[wdKnob]"', giving('TINY_KNOB', 'TinyKnob')],
      ['_range = inject(TINY_RANGE);'],
    ),
    declaration(
      'class TinyRangeKnob',
      'Directive',
      [
        'selector: "input[wdKnobStart], input[wdKnobEnd]"',
        giving('TINY_RANGE_KNOB', 'TinyRangeKnob'),
      ],
      ['_range = inject(TINY_RANGE);'],
    ),
    declaration(
      'class TinyTick',
      'Directive',
      ['selector: "[wdTick], [wdTickMajor]"'],
      ['_range = inject(TINY_RANGE);'],
    ),
    // A check the root gives and one it does not, a wizard that takes content and gives both, and
    // an entry that injects each.
    ...service('TinyCheck', ''),
    ...service('TinyStrictCheck', ', autoProvided: false'),
    holding('TinyWizard', 'wd-wizard', [
      'providers: [{ provide: TinyCheck, useExisting: TinyWizard }, ' +
        '{ provide: TinyStrictCheck, useExisting: TinyWizard }]',
    ]),
    holding('TinyEntry', 'wd-entry', [], ['_check = inject(TinyCheck);']),
    holding('TinyStrictEntry', 'wd-strict-entry', [], ['_check = inject(TinyStrictCheck);']),
  ],
  REGISTERED,
  typesOf(
    [
      ...declared('TinyOrderItem', ['key: string;'], 'cmp', '[wd-order-item]'),
      ...declared('TinyOrderMark', ['key: string;'], 'cmp', '[wd-order-mark]'),
    ],
    ['TinyOrderItem', 'TinyOrderMark'],
  ),
);

const REGISTERS_IR = irOfPackage(REGISTERS);

const registered = (name: string): IrComponent['stand'] => componentIn(REGISTERS_IR, name).stand;

test('a member the part it hands itself to throws without as it starts is given, by the attribute its selector asks', () => {
  assert.equal(registered('TinyOrderItem').inside, 'TinyOrder');
  assert.deepEqual(registered('TinyOrderItem').starts, { key: "'a'" });
  // A part that reads it and throws nothing asks for nothing.
  assert.equal(Object.hasOwn(registered('TinyOrderMark'), 'starts'), false);
  const atRest = componentOf(describeIr(REGISTERS_IR, noValues), 'TinyOrderItem').examples.find(
    (example) => example.title === 'At rest',
  );
  assert.equal(
    atRest?.mount.markup,
    `<div wdOrder><div [wd-order-item]="'a'" data-kv-scope="TinyOrderItem">Tiny order item</div></div>`,
  );
});

test('a token the root gives places no part inside a parent that gives it too', () => {
  assert.equal(registered('TinyEntry').inside, null);
  assert.equal(Object.hasOwn(registered('TinyEntry'), 'holder'), false);
  // A service the root does not give still places it there.
  assert.equal(registered('TinyStrictEntry').inside, 'TinyWizard');
});

test('a component declared with no selector is no parent: the one that extends it, which a page writes, is', () => {
  const plants = packageOf(
    'wd-plants',
    [
      'class TinyPlant {}',
      // The framework's own selector for a component declared with none.
      holding('TinyPlantShape extends TinyPlant', 'ng-component'),
      holding('TinyPlantBed extends TinyPlantShape', 'wd-plant-bed', [
        giving('TinyPlant', 'TinyPlantBed'),
      ]),
      holding('TinySprout', 'wd-sprout', [], ['_plant = inject(TinyPlant);']),
    ],
    ['TinyPlantBed', 'TinyPlantShape', 'TinySprout'],
  );
  // Failed while the first that gives the token was the parent: the example stood in an element of
  // no component, and the package refused it.
  assert.equal(componentIn(irOfPackage(plants), 'TinySprout').stand.inside, 'TinyPlantBed');
});

test('a part asked for in a list its part throws without stands beside its other forms', () => {
  assert.equal(registered('TinyRange').requires, 'TinyKnob');
  assert.equal(registered('TinyRangeKnob').inside, 'TinyRange');
  assert.deepEqual(registered('TinyRangeKnob').opens, ['<input wdKnobStart']);
  assert.deepEqual(registered('TinyRangeKnob').forms, ['<input wdKnobEnd']);
  // One form only, and a list nothing throws without: nothing beside.
  assert.equal(Object.hasOwn(registered('TinyKnob'), 'forms'), false);
  assert.equal(Object.hasOwn(registered('TinyTick'), 'forms'), false);
});
