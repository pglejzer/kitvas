// The Angular front end's reading of components a parent of the package draws. A component whose
// content query asks for a definition (a directive that takes its element's template) stands with
// the package's own definition holding the part it draws, fed by the input whose declared type is a
// list of its items. An input the class throws without when it starts is given the simplest value
// of the type the class reads it as, the first such one only. A content query that asks for a
// component of the package names that part when the class sets, from what the query holds, a
// member its drawing binds: an opened one then holds three of it. A component a trigger opens whose
// part takes its context's variables is still opened by it. The declared types are the declaration
// files the manifests name, a base package's too. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledMount } from '../../../../../src/compile/domain/back/describe.ts';
import { angularPackage } from '../../../../../src/compile/domain/front/angular/front.ts';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import type { PackageSource } from '../../../../../src/compile/ports/source.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';
import { parser } from '../../../helpers/tiny-ir.ts';

/**
 * The base package: a definition that takes its element's template, a row that takes the tree, and
 * a tree whose content query asks for the definition. When it starts, the tree throws unless
 * exactly one way to read levels is given; it reads them in the order control, levelOf, childrenOf.
 */
const BASE = packageWith(
  '@tiny/rows-base',
  'rows-base',
  [
    declaration(
      'class BaseRowDef',
      'Directive',
      ['selector: "[baseRowDef]"'],
      ['template = inject(TemplateRef);'],
    ),
    declaration(
      'class BaseRow',
      'Directive',
      ['selector: "base-row"'],
      ['_tree = inject(BaseTree);'],
    ),
    declaration(
      'class BaseTree',
      'Component',
      [
        ...drawn('base-tree', ''),
        'inputs: { control: "control", levelOf: "levelOf", childrenOf: "childrenOf", items: "items" }',
        'queries: [{ propertyName: "_defs", predicate: BaseRowDef, descendants: true }]',
      ],
      [
        '_defs;',
        'ngOnInit() {',
        '  this._checkWays();',
        '}',
        'ngAfterContentChecked() {',
        '  this._def = this._defs.first;',
        '}',
        '_checkWays() {',
        '  if (typeof ngDevMode === "undefined" || ngDevMode) {',
        '    let ways = 0;',
        '    if (this.control) ways++;',
        '    if (this.levelOf) ways++;',
        '    if (this.childrenOf) ways++;',
        '    if (!ways) {',
        '      throw Error("base-tree: give it a way to read levels.");',
        '    } else if (ways > 1) {',
        '      throw Error("base-tree: give it one way only.");',
        '    }',
        '  }',
        '}',
      ],
    ),
  ],
  ['BaseRow', 'BaseRowDef', 'BaseTree'],
  typesOf(
    [
      "import { TemplateRef } from '@angular/core';",
      'interface BaseSource<T> {',
      '    connect(): T[];',
      '}',
      'interface BaseControl<T> {',
      '    expand(node: T): void;',
      '}',
      ...declared('BaseRowDef<T>', ['template: TemplateRef<T>;'], 'dir', '[baseRowDef]'),
      ...declared('BaseRow<T>', [], 'dir', 'base-row'),
      ...declared(
        'BaseTree<T>',
        [
          'control?: BaseControl<T>;',
          'levelOf?: (node: T) => number;',
          'childrenOf?: (node: T) => T[];',
          'get items(): BaseSource<T> | T[];',
          'set items(items: BaseSource<T> | T[]);',
        ],
        'cmp',
        'base-tree',
      ),
    ],
    ['BaseControl', 'BaseRow', 'BaseRowDef', 'BaseSource', 'BaseTree'],
  ),
);

/**
 * The package itself: a directive with no tag that takes the base tree, then a row and a nested row
 * that do, the definition that gives the base's, and the tree that gives the base's.
 */
const ROWS = packageWith(
  '@tiny/rows',
  'rows',
  [
    declaration(
      'class TinyRowPadding',
      'Directive',
      ['selector: "[wdRowPadding]"'],
      ['_tree = inject(BaseTree);'],
    ),
    declaration('class TinyRow extends BaseRow', 'Directive', [
      'selector: "wd-row"',
      'host: { attributes: { role: "treeitem" }, classAttribute: "wd-row" }',
    ]),
    declaration('class TinyNestedRow extends BaseRow', 'Directive', [
      'selector: "wd-nested-row"',
      'host: { classAttribute: "wd-nested-row" }',
    ]),
    declaration('class TinyRowDef extends BaseRowDef', 'Directive', [
      'selector: "[wdRowDef]"',
      'inputs: { when: ["wdRowDefWhen", "when"] }',
      'providers: [{ provide: BaseRowDef, useExisting: TinyRowDef }]',
    ]),
    declaration('class TinyTree extends BaseTree', 'Component', [
      ...drawn('wd-tree', ''),
      'host: { attributes: { role: "tree" }, classAttribute: "wd-tree" }',
      'providers: [{ provide: BaseTree, useExisting: TinyTree }]',
    ]),
  ],
  ['TinyNestedRow', 'TinyRow', 'TinyRowDef', 'TinyRowPadding', 'TinyTree'],
  typesOf(
    [
      "import { BaseRow, BaseRowDef, BaseTree } from '@tiny/rows-base';",
      ...declared('TinyRowPadding', [], 'dir', '[wdRowPadding]'),
      ...declared('TinyRow<T> extends BaseRow<T>', [], 'dir', 'wd-row'),
      ...declared('TinyNestedRow<T> extends BaseRow<T>', [], 'dir', 'wd-nested-row'),
      ...declared(
        'TinyRowDef<T> extends BaseRowDef<T>',
        ['when: (index: number, node: T) => boolean;'],
        'dir',
        '[wdRowDef]',
      ),
      ...declared('TinyTree<T> extends BaseTree<T>', [], 'cmp', 'wd-tree'),
    ],
    ['TinyNestedRow', 'TinyRow', 'TinyRowDef', 'TinyRowPadding', 'TinyTree'],
  ),
);

/**
 * A grid whose start throws without columns (its class reads them as a number, set as a wider
 * type), reads a gap with no throw, and throws without `wrap` only in a method nothing starts.
 */
const GRID = packageWith(
  '@tiny/grid',
  'grid',
  [
    declaration(
      'class TinyGrid',
      'Component',
      [
        ...drawn('wd-grid', '<div class="wd-grid__cells"><ng-content></ng-content></div>'),
        'inputs: { cols: "cols", gap: "gap", wrap: "wrap" }',
        'host: { classAttribute: "wd-grid" }',
      ],
      [
        '_cols = 0;',
        '_gap = "";',
        'wrap = false;',
        'get cols() {',
        '  return this._cols;',
        '}',
        'set cols(value) {',
        '  this._cols = Number(value);',
        '}',
        'get gap() {',
        '  return this._gap;',
        '}',
        'set gap(value) {',
        '  this._gap = value;',
        '}',
        'ngOnInit() {',
        '  this._checkCols();',
        '  this._checkGap();',
        '}',
        '_checkCols() {',
        '  if (!this.cols && (typeof ngDevMode === "undefined" || ngDevMode)) {',
        '    throw Error("wd-grid: must pass in a number of columns.");',
        '  }',
        '}',
        '_checkGap() {',
        '  if (!this.gap) {',
        '    this._gap = "4px";',
        '  }',
        '}',
        'move(step) {',
        '  if (!this.wrap) {',
        '    throw Error("wd-grid: cannot move past the edge.");',
        '  }',
        '}',
      ],
    ),
  ],
  ['TinyGrid'],
  typesOf(
    [
      'type TinyNumberInput = string | number | null | undefined;',
      ...declared(
        'TinyGrid',
        [
          'wrap: boolean;',
          'get cols(): number;',
          'set cols(value: TinyNumberInput);',
          'get gap(): string;',
          'set gap(value: string);',
        ],
        'cmp',
        'wd-grid',
      ),
    ],
    ['TinyGrid', 'TinyNumberInput'],
  ),
);

/**
 * A pick whose template is one part that takes its context's variables, whose content query asks
 * for its option, and whose class sets the member its part binds from what that query holds; a
 * field whose input takes the pick. A drop whose content query asks for the same option, and whose
 * class sets from it only a member nothing binds; a button whose input takes the drop.
 */
const PICK = pickOf('options', []);

/** The same package, the pick's query filling the field `query`, its class with `members` too. */
function pickOf(query: string, members: string[]): ReturnType<typeof packageWith> {
  return packageWith(
    '@tiny/pick',
    'pick',
    [
      declaration('class TinyPickOption', 'Component', [
        ...drawn(
          'wd-pick-option',
          '<span class="wd-pick-option__text"><ng-content></ng-content></span>',
        ),
        'host: { attributes: { role: "option" }, classAttribute: "wd-pick-option" }',
      ]),
      declaration(
        'class TinyPick',
        'Component',
        [
          ...drawn(
            'wd-pick',
            '<ng-template let-fieldId="id"><div class="wd-pick__panel" role="listbox" [class.wd-pick__panel--shown]="shown"><ng-content></ng-content></div></ng-template>',
          ),
          'host: { classAttribute: "wd-pick" }',
          `queries: [{ propertyName: "${query}", predicate: TinyPickOption, descendants: true }]`,
        ],
        [
          'shown = false;',
          `${query};`,
          ...members,
          'ngAfterContentInit() {',
          '  this.shown = !!this.options.length;',
          '}',
        ],
      ),
      declaration('class TinyPickField', 'Directive', [
        'selector: "input[wdPickFor]"',
        'inputs: { pick: "wdPickFor" }',
      ]),
      declaration(
        'class TinyDrop',
        'Component',
        [
          ...drawn(
            'wd-drop',
            '<ng-template><div class="wd-drop__panel" role="menu"><ng-content></ng-content></div></ng-template>',
          ),
          'host: { classAttribute: "wd-drop" }',
          'queries: [{ propertyName: "_items", predicate: TinyPickOption, descendants: true }]',
        ],
        [
          '_items;',
          '_count = 0;',
          'ngAfterContentInit() {',
          '  this._count = this._items.length;',
          '}',
        ],
      ),
      declaration('class TinyDropButton', 'Directive', [
        'selector: "button[wdDropFor]"',
        'inputs: { drop: "wdDropFor" }',
      ]),
    ],
    ['TinyDrop', 'TinyDropButton', 'TinyPick', 'TinyPickField', 'TinyPickOption'],
    typesOf(
      [
        ...declared('TinyPickOption', [], 'cmp', 'wd-pick-option'),
        ...declared('TinyPick', ['shown: boolean;'], 'cmp', 'wd-pick'),
        ...declared(
          'TinyPickField',
          ['get pick(): TinyPick;', 'set pick(pick: TinyPick);'],
          'dir',
          'input[wdPickFor]',
        ),
        ...declared('TinyDrop', [], 'cmp', 'wd-drop'),
        ...declared('TinyDropButton', ['drop: TinyDrop;'], 'dir', 'button[wdDropFor]'),
      ],
      ['TinyDrop', 'TinyDropButton', 'TinyPick', 'TinyPickField', 'TinyPickOption'],
    ),
  );
}

/** How the component `name` of `source` stands, as the front end reads it beside `bases`. */
const standIn = (
  source: PackageSource,
  bases: PackageSource[],
  name: string,
): IrComponent['stand'] => componentIn(angularPackage.ir({ source, bases }, parser), name).stand;

test('a component whose content query asks for a definition stands with the package definition holding its part, fed by its list', () => {
  const tree = standIn(ROWS, [BASE], 'TinyTree');
  // The package's own definition, which gives the base's; the first of its own declarations with a
  // tag that takes what the tree gives; the input whose type is, as a whole, a list of its items.
  assert.deepEqual(Reflect.get(tree, 'defines'), {
    definition: 'TinyRowDef',
    part: 'TinyRow',
    data: 'items',
  });
  // The parts and the definition themselves gain nothing.
  for (const name of ['TinyRow', 'TinyNestedRow', 'TinyRowDef', 'TinyRowPadding']) {
    assert.equal(Object.hasOwn(standIn(ROWS, [BASE], name), 'defines'), false, name);
  }
});

/**
 * A board that hands what its query finds to a part from its template alone: its class never reads
 * it. Its line takes the board, and it reads the sizes it may take as a list.
 */
const BOARD = packageWith(
  '@tiny/board',
  'board',
  [
    declaration(
      'class TinyLineDef',
      'Directive',
      ['selector: "[wdLineDef]"'],
      ['template = inject(TemplateRef);'],
    ),
    declaration(
      'class TinyLine',
      'Directive',
      ['selector: "wd-line"'],
      ['_board = inject(TinyBoard);'],
    ),
    declaration(
      'class TinyBoard',
      'Component',
      [
        ...drawn(
          'wd-board',
          '<ng-content></ng-content><wd-pane [line]="_def ? _def.template : null"></wd-pane>',
        ),
        'inputs: { sizes: "sizes" }',
        'queries: [{ propertyName: "_def", first: true, predicate: TinyLineDef, descendants: true }]',
      ],
      ['_def;'],
    ),
  ],
  ['TinyBoard', 'TinyLine', 'TinyLineDef'],
  typesOf(
    [
      ...declared('TinyLineDef', [], 'dir', '[wdLineDef]'),
      ...declared('TinyLine', [], 'dir', 'wd-line'),
      ...declared('TinyBoard', ['sizes: number[];'], 'cmp', 'wd-board'),
    ],
    ['TinyBoard', 'TinyLine', 'TinyLineDef'],
  ),
);

test('a component that only hands on the definition its query finds draws no part from it', () => {
  // Failed while the query alone decided: its example was given a list of sizes as its items and
  // three lines, which the package never drew.
  assert.equal(Object.hasOwn(standIn(BOARD, [], 'TinyBoard'), 'defines'), false);
  // The line stands in the board whose class it takes, as any part does.
  assert.equal(standIn(BOARD, [], 'TinyLine').inside, 'TinyBoard');
});

test('the part a definition holds stands within the component that defines it; another part does not', () => {
  // The run finds the row among what the tree draws, where the tree's code sets what it holds.
  assert.equal(Reflect.get(standIn(ROWS, [BASE], 'TinyRow'), 'within'), 'TinyTree');
  for (const name of ['TinyNestedRow', 'TinyRowDef', 'TinyRowPadding', 'TinyTree']) {
    assert.equal(Object.hasOwn(standIn(ROWS, [BASE], name), 'within'), false, name);
  }
});

test('an input the class throws without when it starts is given the simplest value of the type it reads it as', () => {
  // The first the start reads whose type has one: the control's type is an interface, so the
  // level reader is given one, and the children reader, read after it, is not. What it answers no
  // start tests: the first number, so each item is at the root's level.
  assert.deepEqual(Reflect.get(standIn(ROWS, [BASE], 'TinyTree'), 'starts'), {
    levelOf: '() => 0',
  });
  // A number the class reads through its getter, set as a wider type. The gap is read with no
  // throw, and `wrap` only in a method nothing starts: neither is given.
  assert.deepEqual(Reflect.get(standIn(GRID, [], 'TinyGrid'), 'starts'), { cols: '1' });
  // A class that throws without nothing has no such entry.
  for (const name of ['TinyRow', 'TinyRowDef']) {
    assert.equal(Object.hasOwn(standIn(ROWS, [BASE], name), 'starts'), false, name);
  }
});

test('a component whose part takes its context variables is still opened by the trigger that takes it', () => {
  assert.deepEqual(standIn(PICK, [], 'TinyPick').trigger, { name: 'TinyPickField', input: 'pick' });
});

test('a content query that asks for a component of the package names that part in the stand', () => {
  assert.equal(Reflect.get(standIn(PICK, [], 'TinyPick'), 'asks'), 'TinyPickOption');
  // Failed while the class was to read the query itself: this one reads it through an accessor.
  const through = pickOf('_given', ['get options() {', '  return this._given;', '}']);
  assert.equal(Reflect.get(standIn(through, [], 'TinyPick'), 'asks'), 'TinyPickOption');
  // A query that asks for a definition names no part, nor does a component with no query.
  assert.equal(Object.hasOwn(standIn(ROWS, [BASE], 'TinyTree'), 'asks'), false);
  assert.equal(Object.hasOwn(standIn(PICK, [], 'TinyPickOption'), 'asks'), false);
});

/** The mount of the example titled `title` of the component `name` of the pick package. */
function mountIn(name: string, title: string): CompiledMount {
  const compiled = describeIr(angularPackage.ir({ source: PICK, bases: [] }, parser), noValues);
  const found = componentOf(compiled, name).examples.find((example) => example.title === title);
  assert.ok(found, `${name} has an example titled ${title}`);
  return found.mount;
}

test('an opened component whose class sets a member it binds from its query holds three of the part', () => {
  const options = [1, 2, 3]
    .map((at) => `<wd-pick-option>Tiny pick option ${at}</wd-pick-option>`)
    .join('');
  assert.equal(
    mountIn('TinyPick', 'open').markup,
    `<input [wdPickFor]="kvOpened" data-kv-press><wd-pick #kvOpened data-kv-scope="TinyPick">${options}</wd-pick>`,
  );
});

test('an opened component whose query feeds nothing it binds holds none of the part', () => {
  const drop = standIn(PICK, [], 'TinyDrop');
  assert.deepEqual(drop.trigger, { name: 'TinyDropButton', input: 'drop' });
  // Its query asks for a component of the package, but sets only a member nothing binds.
  assert.equal(Object.hasOwn(drop, 'asks'), false);
  // Its open example stands after its trigger with its own text, as any opened component does.
  const mount = mountIn('TinyDrop', 'open');
  assert.equal(
    mount.markup,
    '<button [wdDropFor]="kvOpened" data-kv-press></button><wd-drop #kvOpened data-kv-scope="TinyDrop">Tiny drop</wd-drop>',
  );
  assert.deepEqual(
    mount.imports.map((one) => one.name),
    ['TinyDrop', 'TinyDropButton'],
  );
});
