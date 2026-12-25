// The Angular front end's reading of a part whose container draws nothing its element holds but the
// templates it asks for by name: the container names the first such template its view draws, and a
// part that takes what it gives stands in it; one that takes what another part gives too names that
// one beside; its copy is given to the container's copy as that template. A service of the package
// no declaration gives is one the run must give. An input the declaration requires starts with a
// value of its type. One that cannot stand without the
// framework's form control stands with a form model. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

/** A content query that keeps the first template of the reference name `ref` in `field`. */
const named = (field: string, ref: string): string =>
  `{ propertyName: "${field}", first: true, predicate: ["${ref}"], isSignal: true }`;

/** An outlet that draws what the member `field` holds. */
const outlet = (field: string): string =>
  `<ng-container *ngTemplateOutlet="${field}()"></ng-container>`;

/** A class declared as a service the root does not give. */
const service = (type: string): string[] => [
  `class ${type} {`,
  `  static ɵprov = i0.ɵɵngDeclareService({ ngImport: i0, type: ${type}, autoProvided: false });`,
  '}',
];

const EXPORTED = [
  'TinyBoard',
  'TinyDial',
  'TinyEditRow',
  'TinyEditStart',
  'TinyGrid',
  'TinyHeadMark',
  'TinyList',
  'TinyListRow',
  'TinyModel',
  'TinyNotices',
  'TinyPad',
  'TinyPadKey',
  'TinyPads',
  'TinyPick',
  'TinyRadio',
  'TinyScroll',
  'TinySheet',
  'TinySwitch',
  'TinySortMark',
  'TinyToast',
];

const NAMED = packageWith(
  '@tiny/named',
  'named',
  [
    "const TINY_GRID = new InjectionToken('TinyGrid');",
    "const TINY_SHEET = new InjectionToken('TinySheet');",
    // A sheet that draws its head template, and a scroll view of its own when it is wide; the
    // scroll view draws the sheet's head template too.
    declaration(
      'class TinySheet',
      'Component',
      [
        ...drawn('wd-sheet', `<table>${outlet('head')}</table>@if (wide()) {<div wdScroll></div>}`),
        'inputs: { wide: { classPropertyName: "wide", publicName: "wide", isSignal: true, isRequired: false, transformFunction: null } }',
        'providers: [{ provide: TINY_SHEET, useExisting: TinySheet }]',
        `queries: [${named('head', 'head')}]`,
      ],
      ['wide = input(void 0, { transform: booleanAttribute });', 'head = contentChild("head");'],
    ),
    declaration(
      'class TinyScroll',
      'Component',
      [
        ...drawn(
          '[wdScroll]',
          `<div class="wd-scroll" [class.wd-scroll--fixed]="fixed()">${outlet('headTemplate')}</div>`,
        ),
        'inputs: { fixed: { classPropertyName: "fixed", publicName: "fixed", isSignal: true, isRequired: false, transformFunction: null } }',
      ],
      [
        '_sheet = inject(TINY_SHEET);',
        'headTemplate = computed(() => this._sheet.head());',
        'fixed = input(void 0, { transform: booleanAttribute });',
      ],
    ),
    // A grid that takes no content: it asks for two templates by name and draws the second only.
    declaration(
      'class TinyGrid',
      'Component',
      [
        ...drawn('wd-grid', `<table><thead>${outlet('head')}</thead></table>`),
        'providers: [{ provide: TINY_GRID, useExisting: TinyGrid }]',
        `queries: [${named('foot', 'foot')}, ${named('head', 'head')}]`,
      ],
      ['foot = contentChild("foot");', 'head = contentChild("head");'],
    ),
    declaration(
      'class TinySortMark',
      'Directive',
      ['selector: "[wdSortMark]"'],
      ['_grid = inject(TINY_GRID);'],
    ),
    // A mark that takes the sheet, which draws its head template in the table itself.
    declaration(
      'class TinyHeadMark',
      'Directive',
      ['selector: "[wdHeadMark]"'],
      ['_sheet = inject(TINY_SHEET);'],
    ),
    declaration('class TinyEditRow', 'Directive', ['selector: "[wdEditRow]"']),
    declaration(
      'class TinyEditStart',
      'Directive',
      ['selector: "[wdEditStart]"'],
      ['_grid = inject(TINY_GRID);', '_row = inject(TinyEditRow);'],
    ),
    // A list that draws a named template too, and asks for its rows by their class.
    declaration('class TinyListRow', 'Directive', ['selector: "[wdListRow]"']),
    declaration(
      'class TinyList',
      'Component',
      [
        ...drawn('wd-list', `<ul>${outlet('item')}</ul>`),
        `queries: [${named('item', 'item')}, { propertyName: "rows", predicate: TinyListRow }]`,
      ],
      ['item = contentChild("item");', 'rows;'],
    ),
    // A service nothing of the package gives, which a toast takes; one a pad gives its key.
    ...service('TinyNotices'),
    ...service('TinyPads'),
    declaration('class TinyToast', 'Component', drawn('wd-toast', '<p>Saved</p>'), [
      '_notices = inject(TinyNotices);',
    ]),
    // A board that takes nothing itself and draws the toast.
    declaration('class TinyBoard', 'Component', drawn('wd-board', '<wd-toast></wd-toast>')),
    // An abstract service: the framework cannot make it, so only a part's provider gives it.
    'class TinyModel {',
    '  static ɵfac = i0.ɵɵngDeclareFactory({ ngImport: i0, type: TinyModel, deps: "invalid", target: i0.ɵɵFactoryTarget.Injectable });',
    '  static ɵprov = i0.ɵɵngDeclareInjectable({ ngImport: i0, type: TinyModel });',
    '}',
    declaration('class TinyPick', 'Component', drawn('wd-pick', '<p>Pick</p>'), [
      '_model = inject(TinyModel);',
    ]),
    // A form control that cannot stand without the framework's form control; one that can.
    declaration('class TinyRadio', 'Component', drawn('wd-radio', '<input type="radio">'), [
      'injector = inject(Injector);',
      'ngOnInit() { this.control = this.injector.get(NgControl); }',
    ]),
    declaration('class TinySwitch', 'Component', drawn('wd-switch', '<input type="checkbox">'), [
      'injector = inject(Injector);',
      'ngOnInit() { this.control = this.injector.get(NgControl, null); }',
    ]),
    declaration('class TinyPad', 'Component', [
      ...drawn('wd-pad', '<ng-content></ng-content>'),
      'providers: [TinyPads]',
    ]),
    declaration(
      'class TinyPadKey',
      'Directive',
      ['selector: "[wdPadKey]"'],
      ['_pads = inject(TinyPads);'],
    ),
    // A dial whose declaration requires its channel, one of a few texts.
    declaration('class TinyDial', 'Component', [
      ...drawn('wd-dial', '<i></i>'),
      'inputs: { channel: { classPropertyName: "channel", publicName: "channel", isSignal: true, isRequired: true, transformFunction: null } }',
    ]),
  ],
  EXPORTED,
  typesOf(
    [
      "import { InputSignal } from '@angular/core';",
      "type TinyChannel = TinyAxis | 'css';",
      ...declared('TinyDial', ['readonly channel: InputSignal<TinyChannel>;'], 'cmp', 'wd-dial'),
    ],
    ['TinyDial'],
  ),
);

const IR = irOfPackage(NAMED);

const standOf = (name: string): IrComponent['stand'] => componentIn(IR, name).stand;

/** The markup the run stands the example at rest of `name` in. */
const markupOf = (name: string): string =>
  componentOf(describeIr(IR, noValues), name).examples.find(
    (example) => example.title === 'At rest',
  )?.mount.markup ?? '';

test('a component that draws only the templates it asks for by name names the first its view draws', () => {
  // Failed while a stand named no template: what stood in the grid was never drawn.
  assert.equal(standOf('TinyGrid').named, 'head');
  // One that asks for a declaration of the package draws its parts its own way.
  assert.equal(Object.hasOwn(standOf('TinyList'), 'named'), false);
  // One that takes content draws what it holds where it stands.
  assert.equal(Object.hasOwn(standOf('TinyPad'), 'named'), false);
});

test('a part that takes what such a component gives stands in it, on a template of that name', () => {
  assert.equal(standOf('TinySortMark').inside, 'TinyGrid');
  // Failed while the mark stood as the grid's content, which the grid does not draw.
  assert.match(
    markupOf('TinySortMark'),
    /^<wd-grid><ng-template #head><tr><td><div wdSortMark data-kv-scope="TinySortMark">.*<\/div><\/td><\/tr><\/ng-template><\/wd-grid>$/,
  );
});

test('a part on a template drawn in a table part stands in the parts that table part holds, on both sides', () => {
  // Failed while the mark stood bare on the template the sheet draws in its table: the copy's
  // example put a div in a table, which HTML refuses.
  assert.equal(standOf('TinyHeadMark').inside, 'TinySheet');
  assert.match(
    markupOf('TinyHeadMark'),
    /^<wd-sheet><ng-template #head><tbody><tr><td><div wdHeadMark data-kv-scope="TinyHeadMark">.*<\/div><\/td><\/tr><\/tbody><\/ng-template><\/wd-sheet>$/,
  );
  const html =
    '<wd-sheet><table><tbody><tr><td><div wdHeadMark></div></td></tr></tbody></table></wd-sheet>';
  const held = (name: string, index: number): Drawn | undefined =>
    name === 'TinyHeadMark' && index === 0 ? { html, values: {}, whole: true } : undefined;
  const mark = componentOf(describeIr(IR, noValues, held), 'TinyHeadMark').examples[0];
  // The copy stands it in the same parts, in the template the sheet's copy is given.
  assert.match(
    mark?.code ?? '',
    /^<TinySheet[^>]* headTemplate=\{<tbody><tr><td><TinyHeadMark[^>]*>.*<\/TinyHeadMark><\/td><\/tr><\/tbody>\} \/>$/,
  );
});

test('a part that draws the template it would stand on in its part stands within that part, which draws it when given true where its view tests', () => {
  // Failed while it stood on that template: it drew the template that holds it, without end.
  assert.equal(standOf('TinyScroll').inside, null);
  assert.equal(standOf('TinyScroll').within, 'TinySheet');
  // The sheet draws what its own example draws: the template it draws its parts from, given.
  assert.equal(
    markupOf('TinyScroll'),
    '<wd-sheet [wide]="true"><ng-template #head><tbody><tr><td>Tiny sheet</td></tr></tbody></ng-template></wd-sheet>',
  );
  // Failed while its input stood alone, where nothing gives what it takes from the sheet: the sheet
  // sets its inputs, so it is drawn only as the sheet draws it.
  const examples = componentOf(describeIr(IR, noValues), 'TinyScroll').examples;
  assert.deepEqual(
    examples.map((example) => example.title),
    ['At rest'],
  );
});

test('the copy of a part the run held whole there is given to the copy of that component as that template', () => {
  const html = '<wd-grid><table><thead><div wdSortMark></div></thead></table></wd-grid>';
  const held = (name: string, index: number): Drawn | undefined =>
    name === 'TinySortMark' && index === 0 ? { html, values: {}, whole: true } : undefined;
  const mark = componentOf(describeIr(IR, noValues, held), 'TinySortMark').examples[0];
  // Failed while the mark stood as the grid's children, which the grid's copy does not draw.
  assert.match(
    mark?.code ?? '',
    /^<TinyGrid[^>]* headTemplate=\{<tr><td><TinySortMark[^>]*>.*<\/TinySortMark><\/td><\/tr>\} \/>$/,
  );
  assert.deepEqual(mark?.imports, ['TinySortMark', 'TinyGrid']);
});

test('a part that takes what two parts give stands in the first and names the other beside', () => {
  assert.equal(standOf('TinyEditStart').inside, 'TinyGrid');
  // Failed while the stand named one part only: nothing gave the button its row.
  assert.deepEqual(standOf('TinyEditStart').around, ['TinyEditRow']);
  assert.match(
    markupOf('TinyEditStart'),
    /^<div wdEditRow><wd-grid><ng-template #head><tr><td><div wdEditStart data-kv-scope="TinyEditStart">.*<\/div><\/td><\/tr><\/ng-template><\/wd-grid><\/div>$/,
  );
  // One that takes from one part names none beside.
  assert.equal(Object.hasOwn(standOf('TinySortMark'), 'around'), false);
});

test('a service of the package no declaration gives is one the run gives the example', () => {
  // Failed while a stand named no service: the package found no provider of it.
  assert.deepEqual(standOf('TinyToast').provides, [{ name: 'TinyNotices', from: '@tiny/named' }]);
  // Failed while only the class's own takes counted: the board threw as it drew the toast.
  assert.deepEqual(standOf('TinyBoard').provides, [{ name: 'TinyNotices', from: '@tiny/named' }]);
  // One a part of the package gives is given where the key stands.
  assert.equal(standOf('TinyPadKey').inside, 'TinyPad');
  assert.equal(Object.hasOwn(standOf('TinyPadKey'), 'provides'), false);
});

test('a service the framework cannot make is none the run gives', () => {
  // Failed while the run gave it: the framework threw that its class takes no injection.
  assert.equal(Object.hasOwn(standOf('TinyPick'), 'provides'), false);
});

test('a class that cannot stand without the form control on its element stands with a form model', () => {
  // Failed while the run stood it bare: the framework threw that nothing gives the form control.
  assert.equal(standOf('TinyRadio').controlled, true);
  assert.equal(markupOf('TinyRadio'), '<wd-radio ngModel data-kv-scope="TinyRadio"></wd-radio>');
  const example = componentOf(describeIr(IR, noValues), 'TinyRadio').examples[0];
  assert.deepEqual(example?.mount.imports.at(-1), { name: 'FormsModule', from: '@angular/forms' });
  // One given a value for when none is found stands bare.
  assert.equal(Object.hasOwn(standOf('TinySwitch'), 'controlled'), false);
});

test('an input the declaration requires starts with the first single value of its type', () => {
  // Failed while a required input had no value: the framework threw as the class read it.
  assert.deepEqual(standOf('TinyDial').starts, { channel: "'css'" });
  assert.match(markupOf('TinyDial'), /^<wd-dial \[channel\]="'css'" data-kv-scope="TinyDial">/);
});
