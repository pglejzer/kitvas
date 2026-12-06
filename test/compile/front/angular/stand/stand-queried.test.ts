// The Angular front end's reading of a component whose drawing reads the parts its content query
// finds: its code fills a member it draws from with them, each time what the query holds changes.
// The stand names that member and the part, and the component's example holds three of the part.
// A component whose code only walks what its query holds (its drawing draws its content through its
// slot), or fills a member its drawing never reads, names none and keeps its text. The package is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

/**
 * A tab, whose template is only its content for its parent to draw; tabs that draw a label for
 * each tab they keep; a rack that places each cell its query finds from its code and draws its
 * content through its slot; a bar that keeps the cells it finds in a member it never draws.
 */
const TABS = packageOf(
  '@tiny/tabs',
  [
    declaration(
      'class TinyTab',
      'Component',
      [
        ...drawn('wd-tab', '<ng-template><ng-content></ng-content></ng-template>'),
        'inputs: { label: "label", disabled: "disabled" }',
        'host: { attributes: { hidden: "" } }',
      ],
      ["label = '';", 'disabled = false;'],
    ),
    declaration(
      'class TinyTabs',
      'Component',
      [
        ...drawn(
          'wd-tabs',
          '<div class="wd-tabs__labels" role="tablist">@for (tab of _tabs; track tab) {<span class="wd-tabs__label" role="tab" [class.wd-tabs__label--off]="tab.disabled">{{ tab.label }}</span>}</div>',
          '.wd-tabs__label { padding: 0 12px; }',
        ),
        'host: { classAttribute: "wd-tabs" }',
        'queries: [{ propertyName: "_allTabs", predicate: TinyTab, descendants: true }]',
      ],
      [
        '_allTabs;',
        '_tabs = new QueryList();',
        'ngAfterContentInit() {',
        '  this._allTabs.changes.pipe(startWith(this._allTabs)).subscribe((tabs) => {',
        '    this._tabs.reset(tabs.filter((tab) => tab._group === this));',
        '    this._tabs.notifyOnChanges();',
        '  });',
        '}',
      ],
    ),
    declaration('class TinyRackCell', 'Component', [
      ...drawn('wd-rack-cell', '<div class="wd-rack-cell__inner"><ng-content></ng-content></div>'),
      'host: { classAttribute: "wd-rack-cell" }',
    ]),
    declaration(
      'class TinyRack',
      'Component',
      [
        ...drawn('wd-rack', '<div class="wd-rack__cells"><ng-content></ng-content></div>'),
        'inputs: { cols: "cols" }',
        'host: { classAttribute: "wd-rack" }',
        'queries: [{ propertyName: "_cells", predicate: TinyRackCell, descendants: true }]',
      ],
      [
        'cols = 1;',
        '_cells;',
        'ngAfterContentChecked() {',
        '  this._cells.forEach((cell, index) => cell._placeAt(index, this.cols));',
        '}',
      ],
    ),
    declaration(
      'class TinyBar',
      'Component',
      [
        ...drawn('wd-bar', '<div class="wd-bar__items"><ng-content></ng-content></div>'),
        'host: { classAttribute: "wd-bar" }',
        'queries: [{ propertyName: "_allCells", predicate: TinyRackCell, descendants: true }]',
      ],
      [
        '_allCells;',
        '_cells = new QueryList();',
        'ngAfterContentInit() {',
        '  this._allCells.changes.pipe(startWith(this._allCells)).subscribe((cells) => {',
        '    this._cells.reset(cells.toArray());',
        '  });',
        '}',
      ],
    ),
  ],
  ['TinyBar', 'TinyRack', 'TinyRackCell', 'TinyTab', 'TinyTabs'],
);

const IR = irOfPackage(TABS);

/** How the component `name` of the package stands. */
const standOf = (name: string): IrComponent['stand'] => componentIn(IR, name).stand;

/** The example at rest of the component `name`, as the back end writes it from the package. */
function atRest(name: string): CompiledExample {
  const found = componentOf(describeIr(IR, noValues), name).examples.find(
    (example) => example.title === 'At rest',
  );
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

test('a component whose drawing reads a member its code fills from what its content query finds names that member and the part', () => {
  assert.deepEqual(standOf('TinyTabs').queried, {
    member: '_tabs',
    part: 'TinyTab',
    content: null,
    index: null,
  });
  // Its code sets no member from the query: it asks for no part to open with.
  assert.equal(Object.hasOwn(standOf('TinyTabs'), 'asks'), false);
});

test('its example holds three of the part, in the run and in the copy alike', () => {
  const tabs = atRest('TinyTabs');
  // The label the tabs draw of each tab holds the tab's text, by the name the source binds it by.
  const given = [1, 2, 3]
    .map((at) => `<wd-tab [label]="'Tiny tab ${at}'">Tiny tab ${at}</wd-tab>`)
    .join('');
  assert.equal(tabs.mount.markup, `<wd-tabs data-kv-scope="TinyTabs">${given}</wd-tabs>`);
  assert.deepEqual(
    tabs.mount.imports.map((one) => one.name),
    ['TinyTabs', 'TinyTab'],
  );
  const parts = [1, 2, 3]
    .map((at) => `<TinyTab label="Tiny tab ${at}">Tiny tab ${at}</TinyTab>`)
    .join('');
  assert.equal(tabs.code, `<TinyTabs>${parts}</TinyTabs>`);
  assert.deepEqual(tabs.imports, ['TinyTabs', 'TinyTab']);
});

test('a component whose code only walks what its query finds, or fills a member it never draws, names none and keeps its text', () => {
  // The rack draws its cells through its slot; where each stands, its code works out.
  for (const name of ['TinyRack', 'TinyBar', 'TinyTab', 'TinyRackCell']) {
    assert.equal(Object.hasOwn(standOf(name), 'queried'), false, name);
  }
  const rack = atRest('TinyRack');
  assert.equal(rack.code, '<TinyRack>Tiny rack</TinyRack>');
  assert.equal(rack.mount.markup, '<wd-rack data-kv-scope="TinyRack">Tiny rack</wd-rack>');
  assert.equal(atRest('TinyBar').code, '<TinyBar>Tiny bar</TinyBar>');
});
