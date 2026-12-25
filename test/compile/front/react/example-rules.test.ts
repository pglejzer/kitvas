// The writer's rules for enum props, a maker's later parameters, a `color` string, a form of names and the
// described component's `full` example. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });

function widget(name: string, props: PropFacts[] = [], partial: Partial<ExportFacts> = {}) {
  return exported(name, { doc: `The ${name}.`, signatures: [props], ...partial });
}

function byName(exports: ExportFacts[], name: string) {
  const component = describeReact(readOf(exports), NPM_SOURCE).components.find(
    (c) => c.name === name,
  );
  assert.ok(component, `component ${name}`);
  return component;
}

function maker(
  name: string,
  makes: string,
  params: PropFacts[],
  partial: Partial<ExportFacts> = {},
) {
  return exported(name, { component: false, makes, params, ...partial });
}

const required = (name: string, type: TypeFacts) => prop(name, { optional: false, type });
/** A prop of a named object type of this family. */
const made = (name: string, family: string, optional = false) =>
  prop(name, { optional, type: typeFacts({ kinds: ['object'], named: `type:${name}`, family }) });
const callback = (name: string, returns: TypeFacts['returns'], optional = true) =>
  prop(name, { optional, type: typeFacts({ kinds: ['callable'], returns }) });

// C1

test('example: a required prop typed by an enum is written as never, a numeric enum and a string enum alike', () => {
  const numeric = typeFacts({ unknown: true, enumeration: true });
  const gauge = byName([widget('Gauge', [required('level', numeric)])], 'Gauge');
  assert.equal(gauge.example?.code, '<Gauge level={undefined as never} />');

  const named = typeFacts({ unknown: true, enumeration: true, literals: ['info', 'warn'] });
  const badge = byName([widget('Badge', [required('kind', named)])], 'Badge');
  assert.equal(badge.example?.code, '<Badge kind={undefined as never} />');
});

// C3

const flag = required('on', typeFacts({ kinds: ['boolean'] }));
const size = required('size', typeFacts({ kinds: ['number'] }));
const items = required('items', typeFacts({ kinds: ['array', 'object'] }));

test("example: a maker's later required parameters are written after the first, each by its kind", () => {
  const text = required('text', TEXT);
  const makeSwitch = maker('makeSwitch', 'family:Sw', [], { argument: text, rest: [flag] });
  const wall = byName([widget('Wall', [made('sw', 'family:Sw')]), makeSwitch], 'Wall');
  assert.equal(wall.example?.code, '<Wall sw={makeSwitch("text", false)} />');

  const makeTable = maker('makeTable', 'family:Tb', [items], { rest: [size] });
  const desk = byName([widget('Desk', [made('table', 'family:Tb')]), makeTable], 'Desk');
  assert.equal(desk.example?.code, '<Desk table={makeTable({ items: [] }, 0)} />');
});

test('example: a maker with a later parameter no kind fills makes no call', () => {
  const odd = required('shape', typeFacts({ kinds: ['other'] }));
  const makeTable = maker('makeTable', 'family:Tb', [items], { rest: [odd] });
  const desk = byName([widget('Desk', [made('table', 'family:Tb')]), makeTable], 'Desk');
  assert.equal(desk.example, null);
});

// A hook's required values, and a maker's required object with no required member

const makeList = maker('makeList', 'family:List', [items]);
const alone = (exports: ExportFacts[], name: string) => byName(exports, name).alone?.code;

test('hook: one whose every required value the module makes is called with them, in an object, whole or later', () => {
  const provider = widget('PickProvider', [made('value', 'family:Pick')]);
  const inObject = maker('usePick', 'family:Pick', [
    made('list', 'family:List'),
    prop('note', { type: TEXT }),
  ]);
  const root = byName([provider, inObject, makeList], 'PickProvider');
  assert.equal(
    root.alone?.code,
    '<PickProvider value={usePick({ list: makeList({ items: [] }) })} />',
  );
  assert.deepEqual(root.alone?.imports, ['PickProvider', 'usePick', 'makeList']);

  const whole = maker('usePick', 'family:Pick', [], {
    argument: made('list', 'family:List'),
    rest: [made('spare', 'family:List')],
  });
  assert.equal(
    alone([provider, whole, makeList], 'PickProvider'),
    '<PickProvider value={usePick(makeList({ items: [] }), makeList({ items: [] }))} />',
  );
});

test('hook: one that also needs words or a number is not called', () => {
  const provider = widget('PickProvider', [made('value', 'family:Pick')]);
  const list = made('list', 'family:List');
  const words = maker('usePick', 'family:Pick', [list, required('id', TEXT)]);
  assert.equal(alone([provider, words, makeList], 'PickProvider'), undefined);
  const later = maker('usePick', 'family:Pick', [list], { rest: [size] });
  assert.equal(alone([provider, later, makeList], 'PickProvider'), undefined);
});

test('hook: one whose required value the module makes is not called in a callback', () => {
  const gives = typeFacts({
    kinds: ['callable'],
    returns: ['object'],
    result: typeFacts({ kinds: ['object'], family: 'family:Pick' }),
  });
  const usePick = maker('usePick', 'family:Pick', [made('list', 'family:List')]);
  assert.equal(
    alone([widget('Desk', [required('onPick', gives)]), usePick, makeList], 'Desk'),
    '<Desk onPick={() => ({})} />',
  );
});

test('maker: a required object with no required member is empty, a generic maker given it not asserted; an optional one is left out', () => {
  const shelf = widget('Shelf', [made('store', 'family:Store')]);
  const max = prop('max', { type: size.type });
  const makeStore = maker('makeStore', 'family:Store', [max], { takesObject: true });
  assert.equal(alone([shelf, makeStore], 'Shelf'), '<Shelf store={makeStore({})} />');
  assert.equal(
    alone([shelf, { ...makeStore, generic: true }], 'Shelf'),
    '<Shelf store={makeStore({})} />',
  );
  const options = typeFacts({ kinds: ['object'], takesEmpty: true, members: [max] });
  const free = maker('makeStore', 'family:Store', [], {
    argument: prop('options', { type: options }),
  });
  assert.equal(alone([shelf, free], 'Shelf'), '<Shelf store={makeStore()} />');
});

test('full: a hook is given each optional member the module makes, that one with its required values alone', () => {
  const useBoard = maker(
    'useBoard',
    'family:Board',
    [made('list', 'family:List', true), prop('note', { type: TEXT })],
    { takesObject: true },
  );
  const makeOpenList = maker('makeOpenList', 'family:List', [
    items,
    prop('defaultOpen', { type: flag.type }),
  ]);
  const board = byName(
    [widget('Board', [made('value', 'family:Board')]), useBoard, makeOpenList],
    'Board',
  );
  assert.equal(board.alone?.code, '<Board value={useBoard({})} />');
  assert.equal(
    board.full?.code,
    '<Board value={useBoard({ list: makeOpenList({ items: [] }) })} />',
  );
  assert.deepEqual(board.full?.imports, ['Board', 'useBoard', 'makeOpenList']);
});

test('full: the optional members a generic hook is given are asserted never, a required one and those of a hook that is not generic are plain', () => {
  const useBoard = maker(
    'useBoard',
    'family:Board',
    [
      made('base', 'family:Base'),
      made('list', 'family:List', true),
      made('spare', 'family:Spare', true),
      prop('defaultDense', { type: flag.type }),
    ],
    { takesObject: true },
  );
  const makeBase = maker('makeBase', 'family:Base', [items]);
  const makeSpare = maker('makeSpare', 'family:Spare', [items]);
  const board = (hook: ExportFacts) =>
    byName(
      [widget('Board', [made('value', 'family:Board')]), hook, makeBase, makeList, makeSpare],
      'Board',
    ).full?.code;
  assert.equal(
    board({ ...useBoard, generic: true }),
    '<Board value={useBoard({ base: makeBase({ items: [] }), list: makeList({ items: [] }) as never, spare: makeSpare({ items: [] }) as never, defaultDense: true })} />',
  );
  assert.equal(
    board(useBoard),
    '<Board value={useBoard({ base: makeBase({ items: [] }), list: makeList({ items: [] }), spare: makeSpare({ items: [] }), defaultDense: true })} />',
  );
});

// C4

test('example: a required string named color is a neutral CSS colour, any other string its name in words', () => {
  const swatch = byName([widget('Swatch', [required('color', TEXT)])], 'Swatch');
  assert.equal(swatch.example?.code, '<Swatch color="#ccc" />');

  const dial = byName([widget('Dial', [required('src', TEXT), required('color', TEXT)])], 'Dial');
  assert.match(
    dial.example?.code ?? '',
    /^<Dial src="data:image\/svg\+xml,[^"]+" color="#ccc" \/>$/,
  );
});

test('example: an optional color and a color of named values keep their own rule', () => {
  const hue = byName([widget('Hue', [prop('color', { type: TEXT })])], 'Hue');
  assert.equal(hue.example?.code, '<Hue />');
  const named = typeFacts({ literals: ['primary', 'plain'] });
  const tone = byName([widget('Tone', [required('color', named)])], 'Tone');
  assert.ok(!(tone.example?.code ?? '').includes('#ccc'));
});

// `full`

test('full: an optional render prop is written as a function that returns its node or its element, an event handler and a React attribute are not', () => {
  const click = prop('onClick', {
    fromReact: true,
    declaredBy: ['DOMAttributes'],
    type: typeFacts({ kinds: ['callable'], returns: 'node' }),
  });
  const pane = byName(
    [widget('Pane', [callback('onRenderBody', 'node'), callback('onClose', []), click])],
    'Pane',
  );
  assert.equal(
    pane.full?.code,
    '<Pane onRenderBody={() => <span key="on render body">on render body</span>} />',
  );
  assert.deepEqual(pane.full?.imports, ['Pane']);

  const sheet = byName([widget('Sheet', [callback('renderRow', 'element')])], 'Sheet');
  assert.equal(
    sheet.full?.code,
    '<Sheet renderRow={() => <span key="render row">render row</span>} />',
  );
});

test('full: an optional prop that takes an element is given one of its name, before a literal of another branch; one an empty object fits too, and React’s own, are not', () => {
  const element = typeFacts({ element: true, takesElement: true, kinds: ['object'] });
  const node = typeFacts({ node: true, takesElement: true, kinds: ['number', 'object', 'string'] });
  const either = typeFacts({
    takesElement: true,
    kinds: ['object'],
    members: [required('label', TEXT)],
  });
  const loose = typeFacts({ takesElement: true, takesEmpty: true, kinds: ['object'] });
  const card = byName(
    [
      widget('Card', [
        prop('header', { type: element }),
        prop('subTitle', { type: node }),
        prop('action', { type: either }),
        prop('options', { type: loose }),
        prop('content', { type: node, fromReact: true }),
      ]),
    ],
    'Card',
  );
  assert.equal(card.alone?.code, '<Card />');
  assert.equal(
    card.full?.code,
    '<Card header={<span key="header">header</span>} subTitle={<span key="sub title">sub title</span>} action={<span key="action">action</span>} />',
  );
});

test('content: the attributes of what a component may show alone: its elements, render props and lists of objects or words, no value and no class', () => {
  const list = (item: TypeFacts, beside: TypeFacts['kinds'] = []) =>
    typeFacts({ kinds: ['array', ...beside], item });
  const row = typeFacts({ kinds: ['object'], members: [required('title', TEXT)] });
  const props = [
    required('size', typeFacts({ kinds: ['number'] })),
    prop('header', { type: typeFacts({ takesElement: true, kinds: ['object'] }) }),
    callback('foot', 'node'),
    prop('entries', { type: list(row) }),
    prop('steps', { type: list(TEXT) }),
    prop('marks', { type: list(typeFacts({ kinds: ['number'] })) }),
    prop('openKeys', { type: list(typeFacts({ kinds: ['number', 'string'] })) }),
    prop('innerClass', { type: list(TEXT, ['string']) }),
    prop('caption', { type: TEXT }),
    prop('max', { type: typeFacts({ kinds: ['number'] }) }),
    prop('look', { type: row }),
  ];
  const card = byName([widget('Card', props)], 'Card');
  assert.equal(
    card.content?.attrs,
    ' header={<span key="header">header</span>} foot={() => <span key="foot">foot</span>} entries={[{ title: "title" }]} steps={["steps"]}',
  );
  const plain = byName([widget('Bar', [prop('caption', { type: TEXT })])], 'Bar');
  assert.equal(plain.content, undefined);
});

test('full: an item of a list is given the string of an optional member that takes a string or a function', () => {
  const item = typeFacts({
    kinds: ['object'],
    members: [
      prop('label', { type: typeFacts({ kinds: ['callable', 'string'] }) }),
      prop('url', { type: TEXT }),
    ],
  });
  const bar = byName(
    [widget('Bar', [prop('entries', { type: typeFacts({ kinds: ['array'], item }) })])],
    'Bar',
  );
  assert.equal(bar.full?.code, '<Bar entries={[{ label: "label", url: "url" }]} />');
});

test('full: an optional prop that a function of the module with no required argument makes is written as that call, with its import', () => {
  const makeSkin = maker('makeSkin', 'family:Skin', []);
  const surface = byName(
    [widget('Surface', [made('theme', 'family:Skin', true)]), makeSkin],
    'Surface',
  );
  assert.equal(surface.full?.code, '<Surface theme={makeSkin()} />');
  assert.deepEqual(surface.full?.imports, ['Surface', 'makeSkin']);

  const paletteOf = maker('paletteOf', 'family:Palette', []);
  const chip = byName([widget('Chip', [made('look', 'family:Palette', true)]), paletteOf], 'Chip');
  assert.equal(chip.full?.code, '<Chip look={paletteOf()} />');
  assert.deepEqual(chip.full?.imports, ['Chip', 'paletteOf']);
});

test('full: it adds to the alone example, children and required props included', () => {
  const label = required('label', TEXT);
  const children = prop('children', {
    fromReact: true,
    declaredBy: ['DOMAttributes'],
    type: typeFacts({ node: true, element: true, kinds: ['string'] }),
  });
  const card = byName([widget('Card', [label, children, callback('renderFoot', 'node')])], 'Card');
  assert.equal(
    card.full?.code,
    '<Card label="label" renderFoot={() => <span key="render foot">render foot</span>}>Card</Card>',
  );
});

test('full: an optional prop that a function of the module makes from required arguments is written as that call', () => {
  const needs = maker('makeSkin', 'family:Skin', [required('name', TEXT)]);
  const surface = byName(
    [widget('Surface', [made('theme', 'family:Skin', true)]), needs],
    'Surface',
  );
  assert.equal(surface.full?.code, '<Surface theme={makeSkin({ name: "name" })} />');
  assert.deepEqual(surface.full?.imports, ['Surface', 'makeSkin']);
});

test('full: a prop of no family and a component with nothing to add give null', () => {
  const free = maker('makeSkin', 'family:Skin', []);
  const nameless = byName([widget('Panel', [made('theme', '', true)]), free], 'Panel');
  assert.equal(nameless.full, null);

  assert.equal(byName([widget('Badge')], 'Badge').full, null);
  const plain = byName(
    [widget('Tag', [prop('open', { type: flag.type }), callback('onPick', [])])],
    'Tag',
  );
  assert.equal(plain.full, null);
});

test('full: a prop that stands for every name of a form is never written', () => {
  const node = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
  const props = ['cell-*', 'foot'].map((name) => prop(name, { type: node }));
  const grid = byName([widget('Grid', props)], 'Grid');
  assert.match(grid.full?.code ?? '', /foot=/);
  assert.doesNotMatch(grid.full?.code ?? '', /cell/);
  assert.deepEqual(grid.slots, ['foot']);
});

// Failed while such names were never written: an accordion that draws its parts from `title-1`,
// `title-2` had no example that shows one.
test('content: of the names that count up, a component shows the first', () => {
  const node = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
  const title = { ...prop('title-*', { type: node }), first: 'title-1' };
  const steps = byName([widget('Steps', [title])], 'Steps');
  assert.match(steps.content?.attrs ?? '', /^ title-1=\{<span/);
  assert.equal(steps.full, null);
});
