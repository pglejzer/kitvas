// What a run of the package's own code is handed for each example: the example in the source's own
// markup with the scope mark on its own element, the parts it stands in, what a page puts around a
// table part, and what to read on the mounted component.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  CompiledExample,
  CompiledMount,
  CompiledRead,
} from '../../../src/compile/domain/back/describe.ts';
import { readsOf } from '../../../src/compile/domain/back/reads.ts';
import type { IrComponent, IrExpr } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  BUTTON,
  CHILDREN,
  classOn,
  component,
  componentOf,
  DIVIDER,
  ENTRY,
  input,
  irOf,
  literal,
  member,
  NOTICE,
  noValues,
  open,
  prop,
  slot,
  TOGGLE,
} from '../fixtures/ir.ts';
import { GRID_ROW } from '../fixtures/ir-in-place.ts';
import { FLOAT, FORWARD, HEADER, SIZES, STATUS, UNWRAP } from '../fixtures/ir-values.ts';

/** The examples of `name` the back end writes from a package of `components`. */
const examplesIn = (components: IrComponent[], name: string): CompiledExample[] =>
  componentOf(describeIr(irOf(components), noValues), name).examples;

/** The mount of the example of `name` titled `title`. */
const mountIn = (
  components: IrComponent[],
  name: string,
  title: string,
): CompiledMount | undefined =>
  examplesIn(components, name).find((example) => example.title === title)?.mount;

/** A value with both quotes, one with a backslash and one with an entity's text, as the template compares them. */
const QUOTED = `it's "fine"`;
const SLASHED = 'one\\two';
const ENTITY = 'salt &amp; pepper';
const markIs = (value: string): IrExpr => ({
  kind: 'binary',
  op: '===',
  left: prop('mark'),
  right: literal(value),
});

/** A prop compared with values a script literal holds only with escapes. */
const SAYING = component('Saying', {
  host: {
    tags: ['span'],
    classes: ['wd-saying'],
    bound: [classOn('wd-quoted', markIs(QUOTED)), classOn('wd-slashed', markIs(SLASHED))],
  },
  props: [input('mark', 'string', "'plain'")],
  slots: CHILDREN,
  template: [slot()],
});
/** The same, compared with a value that holds an entity's text. */
const SEASONED: IrComponent = {
  ...SAYING,
  host: { ...SAYING.host, bound: [classOn('wd-entity', markIs(ENTITY))] },
};

/** The entry point the tabs are offered by. */
const TABS = `${ENTRY}/tabs`;

/** A part of its own tag, offered by `from`, that stands in `inside`; `takes`: it takes content. */
const part = (
  name: string,
  tag: string,
  inside: string | null,
  { takes = false, from = ENTRY } = {},
): IrComponent =>
  component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    ...(takes ? { slots: CHILDREN, template: [slot()] } : {}),
    stand: { from, opens: [`<${tag}`], gives: {}, inside },
  });

/** `object.name`: a field of a value. */
const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/** A field of a field of an open member. */
const DEPTH = component('Depth', {
  host: {
    classes: ['wd-depth'],
    bound: [classOn('wd-depth-wide', field(field(open('_box'), 'size'), 'wide'))],
  },
  open: [member('_box', 'class', true, { sets: 'wd-depth-wide', where: 'host' })],
  styles: ['.wd-depth-wide { width: 100%; }'],
});

/** A read of the value itself, under the name it is read by. */
const whole = (member: string): CompiledRead => ({ member, fields: [], args: null, as: member });

test('an example at rest is the opening, the mark and the text', () => {
  assert.deepEqual(mountIn([BUTTON], 'Button', 'At rest'), {
    markup: '<button wdButton data-kv-scope="Button">Button</button>',
    imports: [{ name: 'Button', from: ENTRY }],
    frame: ['', ''],
    // The one prop it leaves: the package says what it holds at rest.
    reads: [whole('raised')],
  });
  assert.equal(
    mountIn([BUTTON], 'Button', 'tag: a')?.markup,
    '<a wdButton data-kv-scope="Button">Button</a>',
  );
});

test('a compared value is given as a script literal, and a quote in it stays the value', () => {
  assert.equal(
    mountIn([SAYING], 'Saying', `mark: ${QUOTED}`)?.markup,
    String.raw`<span wdSaying [mark]="'it\'s \u0022fine\u0022'" data-kv-scope="Saying">Saying</span>`,
  );
  assert.equal(
    mountIn([SAYING], 'Saying', `mark: ${SLASHED}`)?.markup,
    String.raw`<span wdSaying [mark]="'one\\two'" data-kv-scope="Saying">Saying</span>`,
  );
});

test('an ampersand in a compared value starts no entity, so the value stays as written', () => {
  assert.equal(
    mountIn([SEASONED], 'Saying', `mark: ${ENTITY}`)?.markup,
    String.raw`<span wdSaying [mark]="'salt \u0026amp; pepper'" data-kv-scope="Saying">Saying</span>`,
  );
});

test('a boolean prop is given as true', () => {
  assert.equal(
    mountIn([BUTTON], 'Button', 'raised')?.markup,
    '<button wdButton [raised]="true" data-kv-scope="Button">Button</button>',
  );
});

/** A component whose selector names its own input, compared with one value. */
const LOUD: IrExpr = { kind: 'binary', op: '===', left: prop('wdHinted'), right: literal('loud') };
const HINTED = component('Hinted', {
  host: { tags: ['span'], classes: ['wd-hinted'], bound: [classOn('wd-hinted-loud', LOUD)] },
  props: [input('wdHinted', 'string', "'quiet'")],
  slots: CHILDREN,
  template: [slot()],
});

test("a static attribute a binding on the same element names is left out: the framework would give the input that attribute's text first", () => {
  const [rest, loud] = examplesIn([HINTED], 'Hinted');
  // Nothing bound: the selector's attribute stands.
  assert.equal(rest?.mount.markup, '<span wdHinted data-kv-scope="Hinted">Hinted</span>');
  // Bound: the binding alone stands for it.
  assert.equal(
    loud?.mount.markup,
    `<span [wdHinted]="'loud'" data-kv-scope="Hinted">Hinted</span>`,
  );
});

test('a void element has no closing tag', () => {
  assert.equal(
    mountIn([DIVIDER], 'Divider', 'At rest')?.markup,
    '<hr wdDivider data-kv-scope="Divider">',
  );
});

test("an example that stands in a part is wrapped in that part's element, and both are imported", () => {
  const tab = part('Tab', 'wd-tab', 'TabGroup', { takes: true, from: TABS });
  const group = part('TabGroup', 'wd-tab-group', null, { takes: true, from: TABS });
  const imports = [
    { name: 'Tab', from: TABS },
    { name: 'TabGroup', from: TABS },
  ];
  assert.deepEqual(mountIn([tab, group], 'Tab', 'At rest'), {
    markup: '<wd-tab-group><wd-tab data-kv-scope="Tab">Tab</wd-tab></wd-tab-group>',
    imports,
    frame: ['', ''],
    reads: [],
    // The group takes text: the run stands it behind its name where it draws no area.
    held: {
      markup: '<wd-tab-group>Tab group<wd-tab data-kv-scope="Tab">Tab</wd-tab></wd-tab-group>',
      imports,
    },
  });
});

test('a chain of parts is followed three deep and no further', () => {
  const chain = [
    part('Twig', 'wd-twig', 'Branch'),
    part('Branch', 'wd-branch', 'Bough'),
    part('Bough', 'wd-bough', 'Trunk'),
    part('Trunk', 'wd-trunk', 'Ground'),
    part('Ground', 'wd-ground', null),
  ];
  const mount = mountIn(chain, 'Twig', 'At rest');
  assert.equal(
    mount?.markup,
    '<wd-trunk><wd-bough><wd-branch><wd-twig data-kv-scope="Twig"></wd-twig></wd-branch></wd-bough></wd-trunk>',
  );
  assert.deepEqual(
    mount?.imports.map((one) => one.name),
    ['Twig', 'Branch', 'Bough', 'Trunk'],
  );
});

test('a table part has the frame its original has', () => {
  const row = examplesIn([GRID_ROW], 'GridRow').find((example) => example.title === 'tag: tr');
  assert.deepEqual(row?.mount, {
    markup: '<tr wdRow data-kv-scope="GridRow"><td>Grid row</td></tr>',
    imports: [{ name: 'GridRow', from: ENTRY }],
    frame: ['<table><tbody>', '</tbody></table>'],
    reads: [],
  });
  const original = row?.original ?? '';
  assert.ok(
    original.startsWith('<table><tbody><tr ') && original.endsWith('</tr></tbody></table>'),
    original,
  );
});

test('each open member the look reads is asked once, with the fields the view reads on it', () => {
  assert.deepEqual(readsOf(STATUS), [
    { member: '_tracker', fields: [['errorState']], args: null, as: '_tracker' },
    { member: '_labels', fields: [['title']], args: null, as: '_labels' },
  ]);
  // Read as a list and by its length: asked once, with the field each item is read by.
  assert.deepEqual(readsOf(SIZES), [
    { member: '_options', fields: [['length'], ['[]', 'label']], args: null, as: '_options' },
  ]);
  // A method called on the value is no field of it.
  assert.deepEqual(readsOf(HEADER), [
    { member: 'panel', fields: [['expanded'], ['disabled']], args: null, as: 'panel' },
  ]);
  assert.deepEqual(readsOf(DEPTH), [
    { member: '_box', fields: [['size', 'wide']], args: null, as: '_box' },
  ]);
  // A component with no prop: every example's mount asks the same.
  assert.deepEqual(
    examplesIn([STATUS], 'Status').map((example) => example.mount.reads),
    [readsOf(STATUS)],
  );
});

test('a member the view calls at rest is asked with its arguments, once for each set', () => {
  // One set: its answer stands under the member's name.
  assert.deepEqual(readsOf(FLOAT), [
    { member: '_floats', fields: [], args: ['label'], as: '_floats' },
    { member: '_ready', fields: [], args: [], as: '_ready' },
  ]);
  // Two sets of literal arguments, one of them called twice: asked once for each set, in the
  // order the view reads them, each answer under its call with its arguments as JSON.
  assert.deepEqual(readsOf(FORWARD), [
    { member: '_forwards', fields: [], args: ['touched'], as: '_forwards("touched")' },
    { member: '_forwards', fields: [], args: ['dirty'], as: '_forwards("dirty")' },
  ]);
  // Called with an argument that is no literal: no call can ask it, so the run keeps the calls
  // the package's own render makes of it.
  assert.deepEqual(readsOf(UNWRAP), [
    { member: '_unwrap', fields: [], args: null, as: '_unwrap(...)', calls: true },
  ]);
  // Every example's mount asks each set.
  assert.deepEqual(
    examplesIn([FORWARD], 'Forward').map((example) => example.mount.reads),
    [readsOf(FORWARD)],
  );
});

test('a member only a listener reads is not asked', () => {
  assert.deepEqual(readsOf(NOTICE), [whole('_lit'), whole('_icon')]);
  // A state with a value at rest is asked as well: the package says what it holds.
  assert.deepEqual(readsOf(TOGGLE), [whole('_on'), whole('_picked')]);
});

test('an example asks each prop it does not set, under its own name, after the open members', () => {
  const readsIn = (title: string): CompiledRead[] | undefined =>
    mountIn([NOTICE], 'Notice', title)?.reads;
  assert.deepEqual(
    examplesIn([NOTICE], 'Notice').map((example) => example.title),
    ['At rest', 'raised', 'tone: alert'],
  );
  // Its value at rest may be what the package sets at run time, whatever the source starts it at.
  assert.deepEqual(readsIn('At rest'), [
    whole('_lit'),
    whole('_icon'),
    whole('raised'),
    whole('tone'),
  ]);
  // A prop the example sets is not asked: the example gives its value.
  assert.deepEqual(readsIn('raised'), [whole('_lit'), whole('_icon'), whole('tone')]);
  assert.deepEqual(readsIn('tone: alert'), [whole('_lit'), whole('_icon'), whole('raised')]);
});
