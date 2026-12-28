// What a run of the package's own code is handed for a component the package's code opens. An open
// example its own method opens stands after the trigger that registers it, the component marked
// with the method to call, and nothing marked for pressing; a trigger that is a component stands
// with the parts it holds. A part only another component's code draws stands as that component's
// open example, without the mark of a root: the run finds the part in what opening drew. The open
// example of a component a service draws stands nowhere: the run hands the service the example's
// text, and it has no example that stands alone. And a list the view
// loops over is asked by the fields each of its items is read by, so a list of objects that hold
// more than data keeps what the view reads.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample, CompiledMount } from '../../../src/compile/domain/back/describe.ts';
import { readsOf } from '../../../src/compile/domain/back/reads.ts';
import type { IrComponent, IrExpr, IrNode } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  attribute,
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

type Stand = IrComponent['stand'];

/** A stand with what the front end gains for a component the package's code opens. */
const standWith = (stand: Stand, more: Record<string, unknown>): Stand =>
  Object.assign({}, stand, more);

/** A stand of its own tag, with no input and no part to stand in. */
const alone = (tag: string): Stand => ({
  from: ENTRY,
  opens: [`<${tag}`],
  gives: {},
  inside: null,
});

/** A field read on a value: `choice.label`. */
const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/** The package's component `name` drawn by a node of its own tag, and nothing else. */
const drawsPart = (name: string, tag: string): IrNode => ({
  kind: 'component',
  name,
  tag,
  attributes: {},
  bound: [],
  listeners: [],
  children: [],
});

/** A directive on `tag` whose one input, `given`, is bound by the attribute `attr`. */
function directive(name: string, attr: string, tag: string, given: string): IrComponent {
  return component(name, {
    selector: `${tag}[${attr}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: [tag] },
    props: [input(given, 'unknown')],
    stand: {
      from: ENTRY,
      opens: [`<${tag} ${attr}`],
      gives: { [given]: [` [${attr}]="`, '"'] },
      inside: null,
    },
  });
}

/**
 * A component of its own tag whose template draws nothing: its open state draws `part`, as its
 * class's code does, and the run calls `open` once the trigger that registers it stands.
 */
function calledOpen(
  name: string,
  tag: string,
  part: IrNode,
  trigger: NonNullable<Stand['trigger']>,
): IrComponent {
  return component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    props: [input('open', 'boolean', 'false')],
    template: [when(prop('open'), [part])],
    stand: standWith({ ...alone(tag), trigger }, { call: 'open' }),
  });
}

const PICKER_FIELD = directive('PickerField', 'wdPickerFor', 'input', 'picker');
const PICKER = calledOpen('Picker', 'wd-picker', drawsPart('PickerPanel', 'wd-picker-panel'), {
  name: 'PickerField',
  input: 'picker',
});

/** The panel the picker's code draws, in a pane of its own: it reads the picker's label. */
const PICKER_PANEL = component('PickerPanel', {
  selector: 'wd-picker-panel',
  host: { tags: ['wd-picker-panel'], classes: ['wd-picker-panel'] },
  template: [
    element('div', 'wd-picker-panel__grid', [
      { kind: 'value', expr: field(open('picker'), 'label') },
    ]),
  ],
  open: [member('picker', 'text', true, { source: 'picker = null' })],
  stand: standWith(alone('wd-picker-panel'), { within: 'Picker' }),
});

/** An input that must stand inside the range field, in the slot that asks for it. */
const rangePart = (name: string, attr: string): IrComponent =>
  component(name, {
    selector: `input[${attr}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: ['input'] },
    stand: { from: ENTRY, opens: [`<input ${attr}`], gives: {}, inside: 'RangeField' },
  });

/** A field that is a component: it registers the range picker and holds its two inputs. */
const RANGE_FIELD = component('RangeField', {
  selector: 'wd-range-field',
  host: { tags: ['wd-range-field'], classes: ['wd-range-field'] },
  props: [input('rangePicker', 'unknown')],
  slots: [
    { name: 'start', select: 'input[wdStart]' },
    { name: 'end', select: 'input[wdEnd]' },
  ],
  template: [slot('start'), slot('end')],
  stand: {
    from: ENTRY,
    opens: ['<wd-range-field'],
    gives: { rangePicker: [' [rangePicker]="', '"'] },
    inside: null,
  },
});
const RANGE_PICKER = calledOpen(
  'RangePicker',
  'wd-range-picker',
  drawsPart('PickerPanel', 'wd-picker-panel'),
  { name: 'RangeField', input: 'rangePicker' },
);

/** How the run reaches the toaster, a service of the package, and what it hands it. */
const showFrom = { name: 'Toaster', from: ENTRY, method: 'showFrom', gives: 'content' };
const show = { name: 'Toaster', from: ENTRY, method: 'show', gives: 'text' };

/**
 * A shell the toaster draws around a component it is given: what it holds is built by code. A
 * component a service draws has an open state, as the service draws it, its only example.
 */
const TOAST_SHELL = component('ToastShell', {
  selector: 'wd-toast-shell',
  host: { tags: ['wd-toast-shell'], classes: ['wd-toast-shell'] },
  props: [input('open', 'boolean', 'false')],
  slots: [{ name: null, select: null, outlet: true }],
  template: [element('div', 'wd-toast-shell__surface', [slot()])],
  stand: standWith(alone('wd-toast-shell'), { service: showFrom }),
});

/** A text the toaster draws a message in. */
const TOAST_TEXT = component('ToastText', {
  selector: 'wd-toast-text',
  host: { tags: ['wd-toast-text'], classes: ['wd-toast-text'] },
  props: [input('open', 'boolean', 'false')],
  template: [element('span', 'wd-toast-text__label', [{ kind: 'value', expr: open('message') }])],
  open: [member('message', 'text', true, { source: "message = ''" })],
  stand: standWith(alone('wd-toast-text'), { service: show }),
});

const PACKAGE = [
  PICKER,
  PICKER_FIELD,
  PICKER_PANEL,
  RANGE_PICKER,
  RANGE_FIELD,
  rangePart('RangeStart', 'wdStart'),
  rangePart('RangeEnd', 'wdEnd'),
  TOAST_SHELL,
  TOAST_TEXT,
];

/** The examples of `name` the back end writes from the package. */
const examplesIn = (name: string): CompiledExample[] =>
  componentOf(describeIr(irOf(PACKAGE), noValues), name).examples;

/** The mount of the example of `name` titled `title`. */
const mountIn = (name: string, title: string): CompiledMount | undefined =>
  examplesIn(name).find((example) => example.title === title)?.mount;

const imported = (...names: string[]): CompiledMount['imports'] =>
  names.map((name) => ({ name, from: ENTRY }));

/** What a picker's open example asks of the panel it draws: the field its view reads of its picker. */
const PANEL_READS: CompiledMount['reads'] = [
  {
    member: 'picker',
    fields: [['label']],
    args: null,
    as: 'PickerPanel.picker',
    on: { name: 'PickerPanel', from: ENTRY },
  },
];

test('an example its own method opens stands after the trigger that registers it, marked with the method, and nothing is pressed', () => {
  // Failed while the closed one came first: it draws nothing, so it was never compared.
  assert.deepEqual(
    examplesIn('Picker').map((example) => example.title),
    ['open'],
  );
  assert.deepEqual(mountIn('Picker', 'open'), {
    // The trigger's selector names the input it binds: the binding alone stands for it.
    markup:
      '<input [wdPickerFor]="kvOpened"><wd-picker #kvOpened data-kv-open="open" data-kv-scope="Picker"></wd-picker>',
    // The component first, then the trigger that registers it.
    imports: imported('Picker', 'PickerField'),
    frame: ['', ''],
    // The panel its open state draws is read on its own instance.
    reads: PANEL_READS,
  });
});

test('a trigger that is a component stands with the parts it holds, as the package asks of it', () => {
  assert.deepEqual(mountIn('RangePicker', 'open'), {
    markup:
      '<wd-range-field [rangePicker]="kvOpened"><input wdStart><input wdEnd></wd-range-field><wd-range-picker #kvOpened data-kv-open="open" data-kv-scope="RangePicker"></wd-range-picker>',
    imports: imported('RangePicker', 'RangeField', 'RangeStart', 'RangeEnd'),
    frame: ['', ''],
    reads: PANEL_READS,
  });
});

test("a part only another component's code draws stands as that component's open example, with no root marked", () => {
  assert.deepEqual(mountIn('PickerPanel', 'At rest'), {
    // The run finds the part's own element in what opening the picker drew, and reads it there.
    markup: '<input [wdPickerFor]="kvOpened"><wd-picker #kvOpened data-kv-open="open"></wd-picker>',
    // The part first, then what opens it.
    imports: imported('PickerPanel', 'Picker', 'PickerField'),
    frame: ['', ''],
    reads: [{ member: 'picker', fields: [['label']], args: null, as: 'picker' }],
  });
});

/** The service an example's mount hands the run; undefined for none. */
const serviceOf = (mount: CompiledMount | undefined): unknown =>
  mount === undefined ? undefined : Reflect.get(mount, 'service');

test("a component a service draws, opened, stands nowhere: its mount names the service's method and holds the text it is given", () => {
  const shell = mountIn('ToastShell', 'open');
  assert.deepEqual(serviceOf(shell), showFrom);
  // What the parent builds is drawn where the outlet stands: the run builds it from the text.
  assert.deepEqual(shell, {
    markup: 'Toast shell',
    imports: imported('ToastShell'),
    frame: ['', ''],
    reads: [],
    service: showFrom,
  });
  // The copy holds the same text.
  const code = examplesIn('ToastShell').find((example) => example.title === 'open')?.code;
  assert.match(code ?? '', />Toast shell</);
  // The service draws it only opened: it has no example standing alone, at rest or otherwise.
  assert.deepEqual(
    examplesIn('ToastShell').map((example) => example.title),
    ['open'],
  );

  const text = mountIn('ToastText', 'open');
  assert.deepEqual(text, {
    markup: 'Toast text',
    imports: imported('ToastText'),
    frame: ['', ''],
    reads: [{ member: 'message', fields: [], args: null, as: 'message' }],
    service: show,
  });
});

/**
 * A bubble a person's event opens: it draws nothing until its state is set, which its method `show`
 * sets once given the event; its open state is set in each example.
 */
const BUBBLE = component('Bubble', {
  selector: 'wd-bubble',
  host: { tags: ['wd-bubble'], classes: ['wd-bubble'] },
  props: [input('open', 'boolean', 'false')],
  template: [when(open('shown'), [element('div', 'wd-bubble__panel', [])])],
  open: [member('shown', 'condition', true, { source: 'shown = false' })],
  stand: standWith(alone('wd-bubble'), { call: 'show', shows: 'open' }),
});

test('an example a method opens with an event stands marked with the method and the event, nothing before it', () => {
  // Failed while only a trigger's example was marked: the bubble stood at rest and drew nothing.
  const examples = componentOf(describeIr(irOf([BUBBLE]), noValues), 'Bubble').examples;
  assert.equal(examples.length > 0, true);
  for (const example of examples)
    assert.match(
      example.mount?.markup ?? '',
      /^<wd-bubble data-kv-open="show" data-kv-event data-kv-scope="Bubble"><\/wd-bubble>$/,
    );
});

/**
 * A bubble that keeps the request a service's stream hands it: it draws nothing until then. The
 * service's method that feeds the stream takes an object of a text and the element it is anchored by.
 */
const ASK = component('Ask', {
  selector: 'wd-ask',
  host: { tags: ['wd-ask'], classes: ['wd-ask'] },
  template: [when(open('request'), [element('p', 'wd-ask__question', [])])],
  open: [member('request', 'condition', true, { source: 'request = null' })],
  stand: standWith(alone('wd-ask'), {
    fed: {
      name: 'TinyAsks',
      from: '@tiny/asks',
      method: 'ask',
      given: { question: 'text', anchor: 'element' },
    },
  }),
});

test("each example of one a service's stream feeds stands marked with the service, its method, what it is given and the example's text", () => {
  // Failed while nothing marked it: the run never called the service, and the original drew nothing.
  const examples = componentOf(describeIr(irOf([ASK]), noValues), 'Ask').examples;
  assert.equal(examples.length > 0, true);
  const fed =
    '{"name":"TinyAsks","from":"@tiny/asks","method":"ask","given":{"question":"text","anchor":"element"},"text":"Ask"}';
  for (const example of examples)
    assert.equal(
      example.mount?.markup,
      `<wd-ask data-kv-feed='${fed}' data-kv-scope="Ask"></wd-ask>`,
    );
});

/** The segment of a field's path that stands for each item of a list. */
const EACH = '[]';

/** A loop over `list`, each item drawn by its label, its value kept in an attribute. */
const loopOver = (list: IrExpr, item: string, children?: IrNode[]): IrNode => ({
  kind: 'for',
  item,
  of: list,
  named: {},
  children: children ?? [
    element('span', 'wd-choice', [{ kind: 'value', expr: field(local(item), 'label') }], {
      bound: [attribute('data-at', field(local(item), 'value'))],
    }),
  ],
  empty: [],
});

test('a list the view loops over is asked by the fields each of its items is read by', () => {
  const choices = component('Choices', {
    host: { tags: ['wd-choices'], classes: ['wd-choices'] },
    template: [loopOver(open('_choices'), 'choice')],
    open: [member('_choices', 'list', true, { source: '_choices = []' })],
  });
  assert.deepEqual(readsOf(choices), [
    {
      member: '_choices',
      fields: [
        [EACH, 'value'],
        [EACH, 'label'],
      ],
      args: null,
      as: '_choices',
    },
  ]);

  // A list inside each item: its own items' fields, below the field that holds it.
  const groups = component('Groups', {
    host: { tags: ['wd-groups'], classes: ['wd-groups'] },
    template: [
      loopOver(open('_groups'), 'group', [
        element('h3', 'wd-group', [{ kind: 'value', expr: field(local('group'), 'title') }]),
        loopOver(field(local('group'), 'items'), 'one'),
      ]),
    ],
    open: [member('_groups', 'list', true, { source: '_groups = []' })],
  });
  assert.deepEqual(readsOf(groups)[0]?.fields, [
    [EACH, 'title'],
    [EACH, 'items', EACH, 'value'],
    [EACH, 'items', EACH, 'label'],
  ]);
});

test('a prop the view loops over is asked by the fields of its items too', () => {
  const rows = component('Rows', {
    host: { tags: ['wd-rows'], classes: ['wd-rows'] },
    // A first value of its own: a list that holds nothing at rest is given items instead (`itemsOf`).
    props: [input('rows', 'unknown', '[]')],
    template: [loopOver(prop('rows'), 'row')],
    stand: { ...alone('wd-rows'), gives: { rows: [' [rows]="', '"'] } },
  });
  const mount = componentOf(describeIr(irOf([rows]), noValues), 'Rows').examples[0]?.mount;
  assert.deepEqual(mount?.reads, [
    {
      member: 'rows',
      fields: [
        [EACH, 'value'],
        [EACH, 'label'],
      ],
      args: null,
      as: 'rows',
    },
  ]);
});
