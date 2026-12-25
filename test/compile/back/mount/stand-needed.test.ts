// Where the run stands an example its code needs: inside each part it stands in, each given what a
// parent of the package gives it and a text in the attribute that names one of its inputs; beside
// the part its class cannot start without, held once; with the components its inputs take standing
// after it, given by a reference. A directive that takes its template stands on a template, its
// text in an element of its own that carries the mark. A part with no part of its own to stand in
// stands in the component that keeps it, or on the template of the definition of the one that
// draws it, as does one that stands in a component that takes no content. A part of two forms
// stands beside its other form. The copy of a component that cannot start without a part holds
// one, given nothing. The copy of an example the run held whole stands as the run stood it: in a
// part that holds the part it requires, beside its other form, beside the other parts in their
// slots, and once for each item where a definition draws it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import { type CompiledMount, mountOf } from '../../../../src/compile/domain/back/mount.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  noValues,
  slot,
} from '../../fixtures/ir.ts';

/** The component with more of its stand, as the front end reads it from the package's source. */
const standing = (made: IrComponent, more: Partial<IrComponent['stand']>): IrComponent => ({
  ...made,
  stand: { ...made.stand, ...more },
});

/** A component of its own tag that takes content; its stand as its tag opens it, with `more`. */
const holding = (
  name: string,
  tag: string,
  more: Partial<IrComponent['stand']> = {},
): IrComponent =>
  standing(
    component(name, {
      selector: tag,
      host: { tags: [tag], classes: [tag] },
      slots: CHILDREN,
      template: [element('div', `${tag}__body`, [slot()])],
    }),
    more,
  );

/** A directive with no tag of its own, opened by its attribute, with `more` of its stand. */
const onAttribute = (
  name: string,
  attribute: string,
  more: Partial<IrComponent['stand']>,
): IrComponent =>
  component(name, {
    selector: `[${attribute}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: [] },
    stand: { from: ENTRY, opens: [`<div ${attribute}`], gives: {}, inside: null, ...more },
  });

/** A column whose name its attribute gives, and a cell that stands in it. */
const COLUMN = component('Column', {
  selector: '[wdColumn]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: [] },
  props: [{ name: 'name', source: 'wdColumn', kind: 'string', initial: null }],
  stand: {
    from: ENTRY,
    opens: ['<div wdColumn'],
    gives: { name: [' [wdColumn]="', '"'] },
    inside: null,
  },
});
const CELL = holding('Cell', 'wd-cell', { inside: 'Column' });

/** A field that cannot start without its input, which stands in it, and a hint that does too. */
const FIELD = holding('Field', 'wd-field', { requires: 'Input' });
const INPUT = component('Input', {
  selector: 'input[wdInput]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: ['input'] },
  stand: { from: ENTRY, opens: ['<input wdInput'], gives: {}, inside: 'Field' },
});
const FIELD_HINT = holding('FieldHint', 'wd-field-hint', { inside: 'Field' });
/** An input of two forms that stands in the field beside its other form. */
const RANGE_INPUT = component('RangeInput', {
  selector: 'input[wdFrom], input[wdTo]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: ['input'] },
  stand: {
    from: ENTRY,
    opens: ['<input wdFrom'],
    gives: {},
    inside: 'Field',
    forms: ['<input wdTo'],
  },
});

/** A nav whose input takes its panel, and a link that stands in it. */
const NAV = standing(
  component('Nav', {
    selector: 'wd-nav',
    host: { tags: ['wd-nav'], classes: ['wd-nav'] },
    props: [input('panel', 'unknown')],
    slots: CHILDREN,
    template: [element('div', 'wd-nav__links', [slot()])],
  }),
  { refers: { panel: 'NavPanel' } },
);
const NAV_PANEL = holding('NavPanel', 'wd-nav-panel');
const NAV_LINK = holding('NavLink', 'wd-nav-link', { inside: 'Nav' });

/** A stepper that keeps its steps, a step, and a label that takes the template it stands on. */
const STEPPER = holding('Stepper', 'wd-stepper', {
  queried: { member: '_steps', part: 'Step', content: null, index: null },
});
const STEP = holding('Step', 'wd-step');
const STEP_LABEL = onAttribute('StepLabel', 'wdStepLabel', { inside: 'Step', template: true });

/**
 * A tree that draws a node for each of its items from a definition, which takes its template; the
 * node the definition holds, and a toggle that stands in the node.
 */
const TREE = standing(
  component('Tree', {
    selector: 'wd-tree',
    host: { tags: ['wd-tree'], classes: ['wd-tree'] },
    props: [input('levelOf', 'unknown'), input('items', 'unknown')],
    slots: [{ name: null, select: null, outlet: true }],
    template: [slot()],
  }),
  {
    defines: { definition: 'TreeNodeDef', part: 'TreeNode', data: 'items' },
    starts: { levelOf: '() => 1' },
  },
);
const TREE_NODE_DEF = onAttribute('TreeNodeDef', 'wdTreeNodeDef', {
  inside: 'Tree',
  template: true,
});
const TREE_NODE = holding('TreeNode', 'wd-tree-node', { within: 'Tree' });
const TREE_TOGGLE = component('TreeToggle', {
  selector: 'button[wdTreeToggle]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: ['button'] },
  stand: { from: ENTRY, opens: ['<button wdTreeToggle'], gives: {}, inside: 'TreeNode' },
});
/** A leaf that stands in the tree, which takes no content. */
const TREE_LEAF = holding('TreeLeaf', 'wd-tree-leaf', { inside: 'Tree' });

const ALL = new Map(
  [
    COLUMN,
    CELL,
    FIELD,
    INPUT,
    FIELD_HINT,
    RANGE_INPUT,
    NAV,
    NAV_PANEL,
    NAV_LINK,
    STEPPER,
    STEP,
    STEP_LABEL,
    TREE,
    TREE_NODE_DEF,
    TREE_NODE,
    TREE_TOGGLE,
    TREE_LEAF,
  ].map((one): [string, IrComponent] => [one.name, one]),
);

/** The mount of `one` at rest, holding `text`. */
const atRest = (one: IrComponent, text: string): CompiledMount =>
  mountOf(one, { tag: null, values: {}, text }, ALL);

const from = (...names: string[]): { name: string; from: string }[] =>
  names.map((name) => ({ name, from: ENTRY }));

/** The tree's items: its node's label, numbered, and how it reads levels. */
const FED = `[items]="['Tree node 1', 'Tree node 2', 'Tree node 3']" [levelOf]="() => 1"`;

test('a part an example stands in gives the input its attribute names a text, which sets it as the part is made', () => {
  const cell = atRest(CELL, 'Cell');
  assert.equal(
    cell.markup,
    '<div wdColumn="Column"><wd-cell data-kv-scope="Cell">Cell</wd-cell></div>',
  );
  assert.deepEqual(cell.imports, from('Cell', 'Column'));
});

test('a component that cannot start without a part holds one, given nothing, and so does the part it stands in', () => {
  assert.equal(
    atRest(FIELD, '').markup,
    '<wd-field data-kv-scope="Field"><input wdInput></wd-field>',
  );
  const hint = atRest(FIELD_HINT, 'Field hint');
  assert.equal(
    hint.markup,
    '<wd-field><input wdInput><wd-field-hint data-kv-scope="FieldHint">Field hint</wd-field-hint></wd-field>',
  );
  assert.deepEqual(hint.imports, from('FieldHint', 'Field', 'Input'));
  // The part itself stands in it once.
  assert.equal(
    atRest(INPUT, '').markup,
    '<wd-field><input wdInput data-kv-scope="Input"></wd-field>',
  );
});

test('a component whose input takes a component is given one that stands after it, by a reference', () => {
  const nav = atRest(NAV, 'Nav');
  assert.equal(
    nav.markup,
    '<wd-nav [panel]="kvNavPanel" data-kv-scope="Nav">Nav</wd-nav><wd-nav-panel #kvNavPanel></wd-nav-panel>',
  );
  assert.deepEqual(nav.imports, from('Nav', 'NavPanel'));
  // A part that stands in such a component: the panel stands after the whole.
  const link = atRest(NAV_LINK, 'Nav link');
  assert.equal(
    link.markup,
    '<wd-nav [panel]="kvNavPanel"><wd-nav-link data-kv-scope="NavLink">Nav link</wd-nav-link></wd-nav><wd-nav-panel #kvNavPanel></wd-nav-panel>',
  );
  assert.deepEqual(link.imports, from('NavLink', 'Nav', 'NavPanel'));
});

test('a directive that takes its template stands on one, in the part with no part of its own inside the component that keeps it', () => {
  const label = atRest(STEP_LABEL, 'Step label');
  assert.equal(
    label.markup,
    '<wd-stepper><wd-step><ng-template wdStepLabel><div data-kv-scope="StepLabel">Step label</div></ng-template></wd-step></wd-stepper>',
  );
  assert.deepEqual(label.imports, from('StepLabel', 'Step', 'Stepper'));
});

test('a definition stands in the component that asks for it, fed as that component is', () => {
  const definition = atRest(TREE_NODE_DEF, 'Tree node def');
  assert.equal(
    definition.markup,
    `<wd-tree ${FED}><ng-template wdTreeNodeDef><div data-kv-scope="TreeNodeDef">Tree node def</div></ng-template></wd-tree>`,
  );
  assert.deepEqual(definition.imports, from('TreeNodeDef', 'Tree'));
});

test("a part a definition draws stands on that definition's template, inside the component that draws it, fed", () => {
  const toggle = atRest(TREE_TOGGLE, 'Tree toggle');
  assert.equal(
    toggle.markup,
    `<wd-tree ${FED}><ng-template wdTreeNodeDef let-kvItem><wd-tree-node><button wdTreeToggle data-kv-scope="TreeToggle">Tree toggle</button></wd-tree-node></ng-template></wd-tree>`,
  );
  assert.deepEqual(toggle.imports, from('TreeToggle', 'TreeNode', 'TreeNodeDef', 'Tree'));
});

test("a part that stands in a component that takes no content stands on its definition's template, fed", () => {
  const leaf = atRest(TREE_LEAF, 'Tree leaf');
  assert.equal(
    leaf.markup,
    `<wd-tree ${FED}><ng-template wdTreeNodeDef let-kvItem><wd-tree-leaf data-kv-scope="TreeLeaf">Tree leaf</wd-tree-leaf></ng-template></wd-tree>`,
  );
  assert.deepEqual(leaf.imports, from('TreeLeaf', 'TreeNodeDef', 'Tree'));
});

test('a part of two forms stands beside its other form, and its part holds no part it requires', () => {
  const range = atRest(RANGE_INPUT, '');
  assert.equal(
    range.markup,
    '<wd-field><input wdFrom data-kv-scope="RangeInput"><input wdTo></wd-field>',
  );
  assert.deepEqual(range.imports, from('RangeInput', 'Field'));
});

test('the copy of a component that cannot start without a part holds one, given nothing, as the run does', () => {
  const described = componentOf(describeIr(irOf([FIELD, INPUT]), noValues), 'Field');
  const field = described.examples.find((example) => example.title === 'At rest');
  assert.ok(field, 'Field has an example at rest');
  assert.equal(field.code, '<Field><Input></Input></Field>');
  assert.deepEqual(field.imports, ['Field', 'Input']);
  assert.equal(field.mount.markup, '<wd-field data-kv-scope="Field"><input wdInput></wd-field>');
  assert.match(field.original ?? '', /^<wd-field\b[\s\S]*<input\b/);
});

/** An entry that stands on two tags, and a tally whose one slot asks for it on its second. */
const ENTRY_BOX = component('EntryBox', {
  selector: 'input[wdEntry], textarea[wdEntry]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: ['input', 'textarea'] },
  stand: {
    from: ENTRY,
    opens: ['<input wdEntry', '<textarea wdEntry'],
    gives: {},
    inside: null,
  },
});
const TALLY = standing(
  component('Tally', {
    selector: 'wd-tally',
    host: { tags: ['wd-tally'], classes: ['wd-tally'] },
    slots: [{ name: 'area', select: 'textarea[wdEntry]' }],
    template: [slot('area')],
  }),
  { requires: 'EntryBox' },
);

// Failed while the part stood on its first tag on both sides: no slot of the run's tally took the
// input, so the package drew nothing in it, and the copy drew the input in the slot.
test('a part given to a component whose slot asks for another of its tags stands on that tag, in the run and in the copy', () => {
  const described = componentOf(describeIr(irOf([TALLY, ENTRY_BOX]), noValues), 'Tally');
  const tally = described.examples.find((example) => example.title === 'At rest');
  assert.ok(tally, 'Tally has an example at rest');
  assert.equal(
    tally.mount.markup,
    '<wd-tally data-kv-scope="Tally"><textarea wdEntry></textarea></wd-tally>',
  );
  assert.equal(tally.code, '<Tally area={<><EntryBox tag="textarea"></EntryBox></>} />');
  assert.match(tally.original ?? '', /<textarea\b/);
});

/** The example at rest of `name`, which the run held whole, among `parts`. */
function heldWhole(parts: IrComponent[], name: string): CompiledExample {
  const html = `<div><div data-kv-scope="${name}"></div></div>`;
  const whole = (one: string, index: number): Drawn | undefined =>
    one === name && index === 0 ? { html, values: {}, whole: true } : undefined;
  const described = componentOf(describeIr(irOf(parts), noValues, whole), name);
  const found = described.examples.find((example) => example.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

// Failed while the copy stood in the part alone, `<Field><FieldHint>…`: the run's field held the
// input its class cannot start without, and the copy's held none.
test('the copy of a part held whole stands in a part that holds the part it requires, as the run stood it', () => {
  const hint = heldWhole([FIELD, INPUT, FIELD_HINT], 'FieldHint');
  assert.equal(hint.code, '<Field><Input /><FieldHint>Field hint</FieldHint></Field>');
  assert.deepEqual(hint.imports, ['FieldHint', 'Field', 'Input']);
  // The part itself stands in it once.
  const input = heldWhole([FIELD, INPUT, FIELD_HINT], 'Input');
  assert.equal(input.code, '<Field><Input>Input</Input></Field>');
});

// Failed while the copy stood in the part alone: the run's field held both forms, which its class
// takes together, and the copy's held one.
test('the copy of a part of two forms held whole stands beside its other form, which is given the attribute that form asks', () => {
  const range = heldWhole([FIELD, INPUT, RANGE_INPUT], 'RangeInput');
  assert.equal(
    range.code,
    '<Field><RangeInput>Range input</RangeInput><RangeInput wdto="" /></Field>',
  );
  assert.deepEqual(range.imports, ['RangeInput', 'Field']);
});

// Failed while the copy's props named no such attribute: the code of the other form did not compile.
test('the copy of a part of two forms takes the attribute that chooses its other form, as a prop of its own', () => {
  const compiled = describeIr(irOf([FIELD, INPUT, RANGE_INPUT]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/RangeInput.tsx')?.text;
  assert.match(view ?? '', /^ {2}"wdto"\?: string;$/m);
  // One of one form takes none.
  const single = compiled.files.find((file) => file.path === 'components/Input.tsx')?.text;
  assert.doesNotMatch(single ?? '', /"wdinput"\?:/);
});

// Failed while the copy stood in the tree once, `<Tree><TreeNodeDef>…`: the run's tree drew the
// definition's template once for each of its three items.
test('the copy of the definition a part draws from, held whole, stands once for each item of the list the run fed', () => {
  const tree = [TREE, TREE_NODE_DEF, TREE_NODE];
  const fed = 'items={["Tree node 1","Tree node 2","Tree node 3"]} levelOf={() => 1}';
  const definition = heldWhole(tree, 'TreeNodeDef');
  const own = '<TreeNodeDef>Tree node def</TreeNodeDef>';
  assert.equal(definition.code, `<Tree ${fed}>${own.repeat(3)}</Tree>`);
  assert.deepEqual(definition.imports, ['TreeNodeDef', 'Tree']);
});

// Failed while the copy stood in the tree once, `<Tree><TreeLeaf>…`: the run's tree drew the
// definition it stood on once for each of its three items.
test('the copy of a part a definition draws, held whole, stands once for each item of the list the run fed', () => {
  const tree = [TREE, TREE_NODE_DEF, TREE_NODE, TREE_TOGGLE, TREE_LEAF];
  const leaf = '<TreeLeaf>Tree leaf</TreeLeaf>';
  // The tree is given the list too, the texts of the nodes it holds, then what it starts with.
  const fed = 'items={["Tree node 1","Tree node 2","Tree node 3"]} levelOf={() => 1}';
  assert.equal(heldWhole(tree, 'TreeLeaf').code, `<Tree ${fed}>${leaf.repeat(3)}</Tree>`);
  // One that stands in the part the definition holds stands in each of those.
  const toggle = heldWhole(tree, 'TreeToggle');
  const node = '<TreeNode><TreeToggle>Tree toggle</TreeToggle></TreeNode>';
  assert.equal(toggle.code, `<Tree ${fed}>${node.repeat(3)}</Tree>`);
  assert.deepEqual(toggle.imports, ['TreeToggle', 'TreeNode', 'Tree']);
});

/** A head cell its selector takes by either of two inputs. */
const HEAD_CELL = component('HeadCell', {
  selector: 'th[wdChoices], th[wdPicked]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: ['th'] },
  props: [input('wdChoices', 'unknown'), input('wdPicked', 'boolean'), input('wdWide', 'boolean')],
  stand: {
    from: ENTRY,
    opens: ['<th wdChoices'],
    gives: {
      wdChoices: [' [wdChoices]="', '"'],
      wdPicked: [' [wdPicked]="', '"'],
      wdWide: [' [wdWide]="', '"'],
    },
    inside: null,
  },
});

// Failed while the opening kept the attribute of its first form beside the input of the other: the
// run's class was given the empty text of an input the example never sets, and its copy was not.
test('an example whose inputs answer another form of the selector leaves out the bare input of the first', () => {
  const mounted = (values: Record<string, boolean>): string =>
    mountOf(HEAD_CELL, { tag: null, values, text: '' }, ALL).markup;
  assert.match(mounted({ wdPicked: true }), /<th \[wdPicked\]="true" data-kv-scope="HeadCell">/);
  // At rest, and given an input no form asks for, it is the first form.
  assert.match(mounted({}), /<th wdChoices data-kv-scope="HeadCell">/);
  assert.match(
    mounted({ wdWide: true }),
    /<th wdChoices \[wdWide\]="true" data-kv-scope="HeadCell">/,
  );
});

/** A period made of its two parts, each in the slot that asks for it; it takes no other content. */
const PERIOD = component('Period', {
  selector: 'wd-period',
  host: { tags: ['wd-period'], classes: ['wd-period'] },
  slots: [
    { name: 'start', select: 'input[wdPeriodStart]' },
    { name: 'end', select: 'input[wdPeriodEnd]' },
  ],
  template: [slot('start'), slot('end')],
});
const periodPart = (name: string, attribute: string): IrComponent =>
  component(name, {
    selector: `input[${attribute}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: ['input'] },
    stand: { from: ENTRY, opens: [`<input ${attribute}`], gives: {}, inside: 'Period' },
  });
const PERIOD_START = periodPart('PeriodStart', 'wdPeriodStart');
const PERIOD_END = periodPart('PeriodEnd', 'wdPeriodEnd');

// Failed while the copy stood in its slot alone, `<Period start={…} />`: the run's period held
// its other part too, and the copy's held none there.
test('the copy of a part held whole in a part made of its parts stands in its slot beside the others in theirs, as the run stood it', () => {
  const start = heldWhole([PERIOD, PERIOD_START, PERIOD_END], 'PeriodStart');
  assert.equal(
    start.code,
    '<Period start={<PeriodStart>Period start</PeriodStart>} end={<PeriodEnd />} />',
  );
  assert.deepEqual(start.imports, ['PeriodStart', 'Period', 'PeriodEnd']);
  assert.equal(
    start.mount.markup,
    '<wd-period><input wdPeriodStart data-kv-scope="PeriodStart"><input wdPeriodEnd></wd-period>',
  );
  const end = heldWhole([PERIOD, PERIOD_START, PERIOD_END], 'PeriodEnd');
  assert.equal(
    end.code,
    '<Period start={<PeriodStart />} end={<PeriodEnd>Period end</PeriodEnd>} />',
  );
});
