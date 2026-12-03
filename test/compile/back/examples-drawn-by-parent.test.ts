// What the back end writes for components a parent of the package draws. A component that draws its
// part from a definition stands in the run with that definition holding the part, fed three items,
// and its copy holds three of that part. An input the class throws without when it starts is given
// the value its stand names, and is not read back. A component a trigger opens whose content query
// asks for a part holds three of it in every example, in the run and in the copy alike; one nothing
// opens gains nothing from its query.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample, CompiledMount } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  noValues,
  prop,
  slot,
  when,
} from '../fixtures/ir.ts';

/** The component with more of its stand, as the front end reads it from the package's source. */
const standing = (made: IrComponent, more: Record<string, unknown>): IrComponent => ({
  ...made,
  stand: Object.assign({ ...made.stand }, more),
});

/** The definition the tree draws its rows from: a directive that takes its element's template. */
const TREE_ROW_DEF = component('TreeRowDef', {
  selector: '[wdTreeRowDef]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: [] },
});

/** The row the definition holds: a directive with a tag of its own, drawn within the tree. */
const TREE_ROW = standing(
  component('TreeRow', {
    selector: 'wd-tree-row',
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: ['wd-tree-row'], classes: ['wd-tree-row'], attributes: { role: 'treeitem' } },
    styles: ['.wd-tree-row { display: flex; min-height: 48px; }'],
  }),
  { within: 'Tree' },
);

/**
 * A tree that draws a row for each of its items, from the definition its content holds, where its
 * outlet stands. It throws when it starts with no way to read levels: its stand gives one.
 */
const TREE = standing(
  component('Tree', {
    selector: 'wd-tree',
    host: { tags: ['wd-tree'], classes: ['wd-tree'], attributes: { role: 'tree' } },
    props: [
      input('control', 'unknown'),
      input('levelOf', 'unknown'),
      input('childrenOf', 'unknown'),
      input('items', 'unknown'),
    ],
    slots: [{ name: null, select: null, outlet: true }],
    template: [slot()],
  }),
  {
    defines: { definition: 'TreeRowDef', part: 'TreeRow', data: 'items' },
    starts: { levelOf: '() => 1' },
  },
);

/** A grid that throws when it starts with no columns, and a gap the package may set. */
const GRID = standing(
  component('Grid', {
    selector: 'wd-grid',
    host: { tags: ['wd-grid'], classes: ['wd-grid'] },
    props: [input('cols', 'number'), input('gap', 'string', "'4px'")],
    slots: CHILDREN,
    template: [element('div', 'wd-grid__cells', [slot()])],
  }),
  { starts: { cols: '1' } },
);

/** The field a person opens the pick through: a directive on an input whose input takes it. */
const PICK_FIELD = component('PickField', {
  selector: 'input[wdPickFor]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: ['input'] },
  props: [input('pick', 'unknown')],
  stand: {
    from: ENTRY,
    opens: ['<input wdPickFor'],
    gives: { pick: [' [wdPickFor]="', '"'] },
    inside: null,
  },
});

/** The part the pick's content query asks for. */
const PICK_OPTION = component('PickOption', {
  selector: 'wd-pick-option',
  host: { tags: ['wd-pick-option'], classes: ['wd-pick-option'], attributes: { role: 'option' } },
  slots: CHILDREN,
  template: [element('span', 'wd-pick-option__text', [slot()])],
});

/** A pick that draws its panel, holding its content, only when its field opens it. */
const PICK = standing(
  component('Pick', {
    selector: 'wd-pick',
    host: { tags: ['wd-pick'], classes: ['wd-pick'] },
    props: [input('open', 'boolean', 'false')],
    slots: CHILDREN,
    template: [when(prop('open'), [element('div', 'wd-pick__panel', [slot()])])],
    styles: ['.wd-pick__panel { padding: 8px 0; }'],
    // The open state is no input of the package: nothing gives it.
    stand: { from: ENTRY, opens: ['<wd-pick'], gives: {}, inside: null },
  }),
  { trigger: { name: 'PickField', input: 'pick' }, asks: 'PickOption' },
);

/** Tabs whose content query asks for a tab, and which nothing opens. */
const TABS_TAB = component('TabsTab', {
  selector: 'wd-tabs-tab',
  host: { tags: ['wd-tabs-tab'], classes: ['wd-tabs-tab'] },
  slots: CHILDREN,
  template: [slot()],
});
const TABS = standing(
  component('Tabs', {
    selector: 'wd-tabs',
    host: { tags: ['wd-tabs'], classes: ['wd-tabs'] },
    slots: CHILDREN,
    template: [element('div', 'wd-tabs__body', [slot()])],
  }),
  { asks: 'TabsTab' },
);

const PACKAGE = [TREE, TREE_ROW_DEF, TREE_ROW, GRID, PICK, PICK_FIELD, PICK_OPTION, TABS, TABS_TAB];

/** The example of `name` titled `title`, as the back end writes it from the package. */
function exampleOf(name: string, title: string): CompiledExample {
  const described = componentOf(describeIr(irOf(PACKAGE), noValues), name);
  const found = described.examples.find((example) => example.title === title);
  assert.ok(found, `${name} has an example titled ${title}`);
  return found;
}

const from = (...names: string[]): { name: string; from: string }[] =>
  names.map((name) => ({ name, from: ENTRY }));

/** A prop the run reads back under its own name. */
const readBack = (member: string): CompiledMount['reads'][number] => ({
  member,
  fields: [],
  args: null,
  as: member,
});

/** The tree's three items: its part's label, numbered. */
const ITEMS = "['Tree row 1', 'Tree row 2', 'Tree row 3']";

test('a component drawn from a definition stands in the run with it holding its part, fed three items', () => {
  assert.deepEqual(exampleOf('Tree', 'At rest').mount, {
    // The list, then what it starts with; the part holds the item the definition hands it.
    markup: `<wd-tree [items]="${ITEMS}" [levelOf]="() => 1" data-kv-scope="Tree"><wd-tree-row *wdTreeRowDef="let kvItem">{{ kvItem }}</wd-tree-row></wd-tree>`,
    // The component first, then the definition, then the part it holds.
    imports: from('Tree', 'TreeRowDef', 'TreeRow'),
    frame: ['', ''],
    // What the stand gives is set: only the others are read back.
    reads: [readBack('control'), readBack('childrenOf')],
  });
});

test('its copy holds three of the part, each with its item, and its original draws them where the outlet stands', () => {
  const tree = exampleOf('Tree', 'At rest');
  assert.equal(
    tree.code,
    '<Tree><TreeRow>Tree row 1</TreeRow><TreeRow>Tree row 2</TreeRow><TreeRow>Tree row 3</TreeRow></Tree>',
  );
  assert.deepEqual(tree.imports, ['Tree', 'TreeRow']);
  assert.equal(tree.notCompared, null);
  const original = tree.original ?? '';
  assert.match(original, /^<wd-tree\b/);
  assert.equal(original.match(/<wd-tree-row\b/g)?.length, 3);
  assert.match(
    original,
    /Tree row 1<\/wd-tree-row>[\s\S]*Tree row 2<\/wd-tree-row>[\s\S]*Tree row 3<\/wd-tree-row>/,
  );
});

test("the part a definition holds stands as its parent's example, with no root marked, and holds the text the parent gives the first", () => {
  const row = exampleOf('TreeRow', 'At rest');
  assert.deepEqual(row.mount, {
    // The tree as it stands, fed: the run finds the first row among what it drew.
    markup: `<wd-tree [items]="${ITEMS}" [levelOf]="() => 1"><wd-tree-row *wdTreeRowDef="let kvItem">{{ kvItem }}</wd-tree-row></wd-tree>`,
    // The part first, then what the tree's example uses, each once.
    imports: from('TreeRow', 'Tree', 'TreeRowDef'),
    frame: ['', ''],
    reads: [],
  });
  // The copy holds what the package drew in the first row.
  assert.equal(row.code, '<TreeRow>Tree row 1</TreeRow>');
});

test('an input the class throws without when it starts is given the value its stand names, and is not read back', () => {
  const grid = exampleOf('Grid', 'At rest');
  assert.deepEqual(grid.mount, {
    markup: '<wd-grid [cols]="1" data-kv-scope="Grid">Grid</wd-grid>',
    imports: from('Grid'),
    frame: ['', ''],
    reads: [readBack('gap')],
  });
  // The value is the stand's, not the package's: the copy is written as before.
  assert.equal(grid.code, '<Grid>Grid</Grid>');
});

test('a component a trigger opens whose content query asks for a part holds three of it in every example', () => {
  const options = [1, 2, 3]
    .map((at) => `<wd-pick-option>Pick option ${at}</wd-pick-option>`)
    .join('');
  assert.deepEqual(exampleOf('Pick', 'open').mount, {
    markup: `<input [wdPickFor]="kvOpened" data-kv-press><wd-pick #kvOpened data-kv-scope="Pick">${options}</wd-pick>`,
    // The component first, then the part it holds, then its trigger.
    imports: from('Pick', 'PickOption', 'PickField'),
    frame: ['', ''],
    reads: [],
  });
  assert.equal(
    exampleOf('Pick', 'At rest').mount.markup,
    `<wd-pick data-kv-scope="Pick">${options}</wd-pick>`,
  );
  // The copy holds the same parts, at rest and open, and its open original draws them in the panel.
  const parts =
    '<PickOption>Pick option 1</PickOption><PickOption>Pick option 2</PickOption><PickOption>Pick option 3</PickOption>';
  assert.equal(exampleOf('Pick', 'At rest').code, `<Pick>${parts}</Pick>`);
  const open = exampleOf('Pick', 'open');
  assert.equal(open.code, `<Pick open>${parts}</Pick>`);
  assert.deepEqual(open.imports, ['Pick', 'PickOption']);
  assert.match(
    open.original ?? '',
    /wd-pick__panel[\s\S]*Pick option 1[\s\S]*Pick option 2[\s\S]*Pick option 3/,
  );
  // A component nothing opens gains nothing from its query: it holds its own text, as before.
  const tabs = exampleOf('Tabs', 'At rest');
  assert.equal(tabs.mount.markup, '<wd-tabs data-kv-scope="Tabs">Tabs</wd-tabs>');
  assert.equal(tabs.code, '<Tabs>Tabs</Tabs>');
});
