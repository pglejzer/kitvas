// What the back end writes for components a parent of the package draws. A component that draws its
// part from a definition stands in the run with that definition holding the part, fed three items,
// and its copy holds three of that part. An input the class throws without when it starts is given
// the value its stand names, and is not read back. A component a trigger opens whose content query
// asks for a part holds three of it in every example, in the run and in the copy alike; one nothing
// opens holds them when the part stands, or may be held, in it and goes into its content, with what
// its class starts with given in the copy too. A component whose drawing reads the parts its query
// finds holds three of the part too, each text input it reads of a part holding that part's text,
// and its copy reads them from the children of the part's type a draft gives it, however many.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { CompiledExample, CompiledMount } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent, IrExpr } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  attribute,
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

/** A component drawn as an element of its own tag around its content, with `more` of its stand. */
const holding = (
  name: string,
  tag: string,
  more: Record<string, unknown>,
  shape: Partial<IrComponent> = {},
): IrComponent =>
  standing(
    component(name, {
      selector: tag,
      host: { tags: [tag], classes: [tag] },
      slots: CHILDREN,
      template: [slot()],
      ...shape,
    }),
    more,
  );

/** A rack that starts with its columns, and its cell, which stands alone or held in it. */
const RACK = holding(
  'Rack',
  'wd-rack',
  { starts: { cols: '1' }, finds: ['Cell'] },
  { props: [input('cols', 'number')] },
);
const CELL = holding('Cell', 'wd-cell', { holder: 'Rack' });

/** A nav that takes a panel, which stands beside it, and its link, which must stand in it. */
const NAV = holding(
  'Nav',
  'wd-nav',
  { refers: { panel: 'NavPanel' }, finds: ['Mark', 'NavLink'] },
  { props: [input('panel', 'unknown')] },
);
const NAV_LINK = holding('NavLink', 'wd-nav-link', { inside: 'Nav' });
const NAV_PANEL = holding('NavPanel', 'wd-nav-panel', {});

/** A mark that stands in nothing of its own. */
const MARK = holding('Mark', 'wd-mark', {});

/** A dock that takes its side in a slot of its own, beside its content. */
const DOCK = holding(
  'Dock',
  'wd-dock',
  { finds: ['Side'] },
  {
    slots: [{ name: 'side', select: 'wd-side' }, ...CHILDREN],
    template: [slot('side'), slot()],
  },
);
const SIDE = holding('Side', 'wd-side', { inside: 'Dock' });

/** A reel that draws an item for each value of the list it is given, and asks for its frame. */
const REEL = holding(
  'Reel',
  'wd-reel',
  { finds: ['ReelFrame'] },
  {
    props: [input('values', 'unknown')],
    template: [
      {
        kind: 'for',
        item: 'one',
        of: prop('values'),
        named: {},
        children: [element('i', 'wd-reel__item', [{ kind: 'value', expr: local('one') }])],
        empty: [],
      },
      slot(),
    ],
  },
);
const REEL_FRAME = holding('ReelFrame', 'wd-reel-frame', { inside: 'Reel' });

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
  { asks: 'TabsTab', finds: ['TabsTab'] },
);

/** A tab: its element draws nothing; the strip that holds it draws a label from what it is given. */
const STRIP_TAB = component('StripTab', {
  selector: 'wd-strip-tab',
  host: { tags: ['wd-strip-tab'], attributes: { hidden: '' } },
  props: [
    input('label', 'string', "''"),
    input('disabled', 'boolean', 'false'),
    // A member the copy's prop names without its underscore: `hint`.
    { name: '_hint', source: 'hint', kind: 'string', initial: "'none'" },
  ],
  slots: CHILDREN,
  template: [slot()],
});

const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/**
 * A strip whose drawing reads the tabs its code keeps, each time what its content query finds
 * changes: a label for each, and how many there are.
 */
const STRIP = standing(
  component('Strip', {
    selector: 'wd-strip',
    host: { tags: ['wd-strip'], classes: ['wd-strip'] },
    template: [
      element('div', 'wd-strip__labels', [
        {
          kind: 'for',
          item: 'tab',
          of: open('_tabs'),
          named: {},
          children: [
            element(
              'span',
              'wd-strip__label',
              [{ kind: 'value', expr: field(local('tab'), 'label') }],
              {
                bound: [
                  classOn('wd-strip__label--off', field(local('tab'), 'disabled')),
                  attribute('title', field(local('tab'), '_hint')),
                  attribute('aria-setsize', field(open('_tabs'), 'length')),
                ],
              },
            ),
          ],
          empty: [],
        },
      ]),
    ],
    open: [member('_tabs', 'list', true, { source: '_tabs = new QueryList()' })],
  }),
  { queried: { member: '_tabs', part: 'StripTab', content: null, index: null } },
);

/** A calendar whose own code makes its header, with no content: the header takes content elsewhere. */
const CALENDAR = component('Calendar', {
  selector: 'wd-calendar',
  host: { tags: ['wd-calendar'], classes: ['wd-calendar'] },
});
const CALENDAR_HEADER = standing(
  component('CalendarHeader', {
    selector: 'wd-calendar-header',
    host: { tags: ['wd-calendar-header'], classes: ['wd-calendar-header'] },
    slots: CHILDREN,
    template: [element('div', 'wd-calendar-header__row', [slot()])],
  }),
  { within: 'Calendar' },
);

const PACKAGE = [
  CALENDAR,
  CALENDAR_HEADER,
  TREE,
  TREE_ROW_DEF,
  TREE_ROW,
  GRID,
  PICK,
  PICK_FIELD,
  PICK_OPTION,
  RACK,
  CELL,
  NAV,
  NAV_LINK,
  NAV_PANEL,
  MARK,
  DOCK,
  SIDE,
  REEL,
  REEL_FRAME,
  TABS,
  TABS_TAB,
  STRIP,
  STRIP_TAB,
];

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
    markup: `<wd-tree [items]="${ITEMS}" [levelOf]="() => 1" data-kv-scope="Tree"><ng-template wdTreeRowDef let-kvItem><wd-tree-row>{{ kvItem }}</wd-tree-row></ng-template></wd-tree>`,
    // The component first, then the definition, then the part it holds.
    imports: from('Tree', 'TreeRowDef', 'TreeRow'),
    frame: ['', ''],
    // What the stand gives is set: only the others are read back.
    reads: [readBack('control'), readBack('childrenOf')],
  });
});

test('its copy holds three of the part, each with its item, is given the list and what it starts with, and its original draws them where the outlet stands', () => {
  const tree = exampleOf('Tree', 'At rest');
  assert.equal(
    tree.code,
    '<Tree items={["Tree row 1","Tree row 2","Tree row 3"]} levelOf={() => 1}><TreeRow>Tree row 1</TreeRow><TreeRow>Tree row 2</TreeRow><TreeRow>Tree row 3</TreeRow></Tree>',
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

// Failed while it stood as its parent's example with no root marked: the run read the first row
// alone, with what the parent's code had written on it, which its copy alone never draws.
test('the part a definition holds stands in its parent on that definition, its root marked, and holds the text the parent gives the first', () => {
  const row = exampleOf('TreeRow', 'At rest');
  assert.deepEqual(row.mount, {
    // The tree fed as it stands, the row itself on the definition: the run holds all of it.
    markup: `<wd-tree [items]="${ITEMS}" [levelOf]="() => 1"><ng-template wdTreeRowDef let-kvItem><wd-tree-row data-kv-scope="TreeRow">Tree row 1</wd-tree-row></ng-template></wd-tree>`,
    // The part first, then the definition it stands on, then the tree.
    imports: from('TreeRow', 'TreeRowDef', 'Tree'),
    frame: ['', ''],
    reads: [],
  });
  // The copy holds what the package drew in the first row.
  assert.equal(row.code, '<TreeRow>Tree row 1</TreeRow>');
});

// Failed while it held its label: the parent's code gives it nothing, and the label stood in its copy
// where the original drew none.
test('a part its parent makes with no content holds none in its example either', () => {
  assert.equal(exampleOf('CalendarHeader', 'At rest').code, '<CalendarHeader />');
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
  // A component nothing opens, whose part does not stand in it, holds its own text.
  const tabs = exampleOf('Tabs', 'At rest');
  assert.equal(tabs.mount.markup, '<wd-tabs data-kv-scope="Tabs">Tabs</wd-tabs>');
  assert.equal(tabs.code, '<Tabs>Tabs</Tabs>');
});

// Failed while it held its name as text: its code laid out no part, and the copy had none of what
// the class starts with.
test('a component whose content query keeps the part held in it holds three, with what it starts with, in the run and in the copy alike', () => {
  const rack = exampleOf('Rack', 'At rest');
  const cells = [1, 2, 3].map((at) => `<wd-cell>Cell ${at}</wd-cell>`).join('');
  assert.equal(rack.mount.markup, `<wd-rack [cols]="1" data-kv-scope="Rack">${cells}</wd-rack>`);
  assert.deepEqual(rack.mount.imports, from('Rack', 'Cell'));
  assert.equal(
    rack.code,
    '<Rack cols={1}><Cell>Cell 1</Cell><Cell>Cell 2</Cell><Cell>Cell 3</Cell></Rack>',
  );
  assert.deepEqual(rack.imports, ['Rack', 'Cell']);
  assert.equal(rack.original?.match(/<wd-cell\b/g)?.length, 3);
});

test('the first part its queries keep that stands in it is the one it holds, and the component its input takes stands beside', () => {
  const nav = exampleOf('Nav', 'At rest');
  const links = [1, 2, 3].map((at) => `<wd-nav-link>Nav link ${at}</wd-nav-link>`).join('');
  assert.ok(nav.mount.markup.includes(`${links}</wd-nav><wd-nav-panel`), nav.mount.markup);
  assert.deepEqual(nav.mount.imports, from('Nav', 'NavLink', 'NavPanel'));
  assert.equal(
    nav.code,
    '<Nav panel={NavPanel}><NavLink>Nav link 1</NavLink><NavLink>Nav link 2</NavLink><NavLink>Nav link 3</NavLink></Nav><NavPanel />',
  );
  assert.deepEqual(nav.imports, ['Nav', 'NavLink', 'NavPanel']);
});

test('a component that takes the part in a slot of its own, or is given a list of items, holds what it held', () => {
  assert.equal(exampleOf('Dock', 'At rest').code, '<Dock>Dock</Dock>');
  const reel = exampleOf('Reel', 'At rest');
  assert.equal(reel.code, '<Reel values={["Reel 1","Reel 2","Reel 3"]}>Reel</Reel>');
  assert.ok(!reel.mount.markup.includes('wd-reel-frame'), reel.mount.markup);
});

test('a component whose drawing reads the parts its content query finds holds three of the part, in the run and in the copy alike', () => {
  const strip = exampleOf('Strip', 'At rest');
  // Each text input the strip reads of a tab holds the tab's text too; the flag keeps its default.
  const tabs = [1, 2, 3]
    .map((at) => {
      const text = `Strip tab ${at}`;
      return `<wd-strip-tab [label]="'${text}'" [hint]="'${text}'">${text}</wd-strip-tab>`;
    })
    .join('');
  assert.equal(strip.mount.markup, `<wd-strip data-kv-scope="Strip">${tabs}</wd-strip>`);
  // The component first, then the part it holds.
  assert.deepEqual(strip.mount.imports, from('Strip', 'StripTab'));
  const parts = [1, 2, 3]
    .map((at) => `Strip tab ${at}`)
    .map((text) => `<StripTab label="${text}" hint="${text}">${text}</StripTab>`)
    .join('');
  assert.equal(strip.code, `<Strip>${parts}</Strip>`);
  assert.deepEqual(strip.imports, ['Strip', 'StripTab']);
});

test("its copy draws the text each part it holds is given where the strip reads it, as the package's run does", async () => {
  const compiled = describeIr(irOf(PACKAGE), noValues);
  const strip = componentOf(compiled, 'Strip').examples.find((one) => one.title === 'At rest');
  assert.ok(strip, 'Strip has an example at rest');
  const copy = await drawCopy(compiled, 'Strip', strip);
  const label = (text: string): string =>
    `<span class="wd-strip__label" title="${text}" aria-setsize="3">${text}</span>`;
  const expected = [
    '<wd-strip class="wd-strip"><div class="wd-strip__labels">',
    ...[1, 2, 3].map((at) => label(`Strip tab ${at}`)),
    '</div></wd-strip>',
  ].join('');
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});

test('the member its copy reads from the parts it is given is no longer open: the strip is done', () => {
  assert.equal(componentOf(describeIr(irOf(PACKAGE), noValues), 'Strip').state, 'done');
});

test("its copy reads the member from the children of the part's type: each child's props under the part's member names, the part's defaults where a child leaves one, and no other child", async () => {
  const compiled = describeIr(irOf(PACKAGE), noValues);
  const strip = componentOf(compiled, 'Strip').examples.find((one) => one.title === 'At rest');
  assert.ok(strip, 'Strip has an example at rest');
  // What a draft gives: two tabs, each leaving one value to its default, and an element of its own.
  const code = [
    '<Strip>',
    '<StripTab label="One" hint="First">First body</StripTab>',
    '<span>Not a tab</span>',
    '<StripTab label="Two" disabled>Second body</StripTab>',
    '</Strip>',
  ].join('');
  const given = { ...strip, code, imports: ['Strip', 'StripTab'] };
  const copy = await drawCopy(compiled, 'Strip', given);
  const label = (text: string, more: string, title: string): string =>
    `<span class="wd-strip__label${more}" title="${title}" aria-setsize="2">${text}</span>`;
  const expected = [
    '<wd-strip class="wd-strip"><div class="wd-strip__labels">',
    label('One', '', 'First'),
    label('Two', ' wd-strip__label--off', 'none'),
    '</div></wd-strip>',
  ].join('');
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});
