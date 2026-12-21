// The value an example writes for each type: words, one item, a literal, a value or class of the
// module, a lib class, a render function's content, a hook's call, and what `full` adds. Every name
// is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import { SRC_SAMPLE } from '../../../../src/compile/domain/front/react/example.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });
const COUNT = typeFacts({ kinds: ['number'] });
const FLAG = typeFacts({ kinds: ['boolean'] });
const LIST = typeFacts({ kinds: ['array'] });
const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const children = prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE });

const required = (name: string, type: TypeFacts, partial: Partial<PropFacts> = {}) =>
  prop(name, { optional: false, type, ...partial });
const optional = (name: string, type: TypeFacts, partial: Partial<PropFacts> = {}) =>
  prop(name, { type, ...partial });
/** An object type with these members, which takes no empty object. */
const objectOf = (members: PropFacts[], partial: Partial<TypeFacts> = {}) =>
  typeFacts({ kinds: ['object'], members, ...partial });
const listOf = (item: TypeFacts) => typeFacts({ kinds: ['array'], item });
/** An object type of this name, with one member of its own: a literal could fill it. */
const named = (family: string) =>
  objectOf([required('size', COUNT)], { named: `type:${family}`, family: `family:${family}` });

function widget(name: string, props: PropFacts[] = [], partial: Partial<ExportFacts> = {}) {
  return exported(name, { doc: `The ${name}.`, signatures: [props], ...partial });
}

/** A function of the module that returns this family. */
const maker = (name: string, family: string, partial: Partial<ExportFacts> = {}) =>
  exported(name, { component: false, makes: `family:${family}`, ...partial });

const describeAll = (exports: ExportFacts[]) => describeReact(readOf(exports), NPM_SOURCE);

function byName(exports: ExportFacts[], name: string) {
  const component = describeAll(exports).components.find((c) => c.name === name);
  assert.ok(component, `component ${name}`);
  return component;
}

/** The example of a component `Box` with these props, beside these exports. */
const boxCode = (props: PropFacts[], beside: ExportFacts[] = []) =>
  byName([widget('Box', props), ...beside], 'Box').example?.code;

// Unknown is words

test('unknown: a required prop whose type says nothing is its name in words, a type parameter alike', () => {
  assert.equal(
    boxCode([required('itemValue', typeFacts({ unknown: true }))]),
    '<Box itemValue="item value" />',
  );
  assert.equal(
    boxCode([required('entry', typeFacts({ unknown: true, generic: true })), children]),
    '<Box entry="entry">Box</Box>',
  );
});

// One item, object literals

test('one item: a required array holds one item written by its type', () => {
  assert.equal(boxCode([required('names', listOf(TEXT))]), '<Box names={["names"]} />');
  const row = objectOf([required('id', TEXT), required('label', TEXT), required('count', COUNT)]);
  assert.equal(
    boxCode([required('rows', listOf(row))]),
    '<Box rows={[{ id: "id", label: "label", count: 0 }]} />',
  );
  // An array whose item is not read (a tuple) stays empty.
  assert.equal(boxCode([required('range', LIST)]), '<Box range={[]} />');
});

test('literal: an object with required members holds each of them and no optional one', () => {
  const config = objectOf([
    required('title', TEXT),
    optional('hint', TEXT),
    required('aria-label', TEXT),
    required('kind', typeFacts({ literals: ['line', 'bar'] })),
  ]);
  assert.equal(
    boxCode([required('config', config)]),
    '<Box config={{ title: "title", "aria-label": "aria-label", kind: "line" }} />',
  );
});

test('literal: two objects deep; deeper an object is empty and an array has no item', () => {
  const deep = objectOf([
    required('spot', typeFacts({ kinds: ['object'] })),
    required('all', LIST),
  ]);
  assert.equal(
    boxCode([required('plan', objectOf([required('area', deep)]))]),
    '<Box plan={{ area: { spot: {}, all: [] } }} />',
  );
  const group = objectOf([required('cells', listOf(deep))]);
  assert.equal(
    boxCode([required('groups', listOf(group))]),
    '<Box groups={[{ cells: [{ spot: {}, all: [] }] }]} />',
  );
});

test('literal: a member that holds null is null, in a ref object and in an item', () => {
  const ref = objectOf([required('current', typeFacts({ kinds: ['object'] }), { nullable: true })]);
  assert.equal(boxCode([required('boxRef', ref)]), '<Box boxRef={{ current: null }} />');
  const item = objectOf([required('name', TEXT), required('note', TEXT, { nullable: true })]);
  assert.equal(
    boxCode([required('items', listOf(item))]),
    '<Box items={[{ name: "name", note: null }]} />',
  );
});

test('literal: a string named id, or ending Id, is "id" wherever it stands', () => {
  const link = objectOf([required('parentId', TEXT), required('id', TEXT)]);
  assert.equal(
    boxCode([required('itemId', TEXT), required('link', link), required('valid', TEXT)]),
    '<Box itemId="id" link={{ parentId: "id", id: "id" }} valid="valid" />',
  );
});

test("one item: a module function's array argument and an array in its object hold one", () => {
  const row = objectOf([required('id', TEXT)]);
  const whole = maker('makeTree', 'Tree', { argument: required('paths', listOf(TEXT)) });
  assert.equal(
    boxCode([required('tree', typeFacts({ kinds: ['object'], family: 'family:Tree' }))], [whole]),
    '<Box tree={makeTree(["paths"])} />',
  );
  const inside = maker('makeGrid', 'Grid', { params: [required('rows', listOf(row))] });
  assert.equal(
    boxCode([required('grid', typeFacts({ kinds: ['object'], family: 'family:Grid' }))], [inside]),
    '<Box grid={makeGrid({ rows: [{ id: "id" }] })} />',
  );
});

// Class, lib, module and element values

test("class: a type of TypeScript's lib is made by its class, each required parameter by its kind", () => {
  const day = typeFacts({ kinds: ['object'], constructs: { name: 'Date', params: [] } });
  assert.equal(boxCode([required('day', day)]), '<Box day={new Date()} />');
  const file = objectOf([required('size', COUNT)], {
    constructs: { name: 'File', params: [required('bits', LIST), required('fileName', TEXT)] },
  });
  assert.equal(boxCode([required('file', file)]), '<Box file={new File([], "file name")} />');
});

test('fits: a value the module exports comes before a maker and before a literal, and is imported', () => {
  const plain = exported('plainSkin', { component: false, callable: false });
  const RowLayout = exported('RowLayout', { component: false, callable: false, constructs: true });
  const makeSkin = maker('makeSkin', 'Skin');
  const box = byName(
    [widget('Box', [required('skin', named('Skin'), { fits: ['plainSkin'] })]), makeSkin, plain],
    'Box',
  );
  assert.equal(box.example?.code, '<Box skin={plainSkin} />');
  assert.deepEqual(box.example?.imports, ['Box', 'plainSkin']);
  // A class given as the class itself, in a union of a class and an instance.
  const either = typeFacts({ kinds: ['callable', 'object'] });
  const scroller = byName(
    [widget('Scroller', [required('layout', either, { fits: ['RowLayout'] })]), RowLayout],
    'Scroller',
  );
  assert.equal(scroller.example?.code, '<Scroller layout={RowLayout} />');
  assert.deepEqual(scroller.example?.imports, ['Scroller', 'RowLayout']);
});

test('fits: a prop a kind fills keeps that value, and one with neither fit nor maker its literal', () => {
  const either = typeFacts({ kinds: ['object', 'string'] });
  assert.equal(boxCode([required('skin', either, { fits: ['plainSkin'] })]), '<Box skin="skin" />');
  assert.equal(boxCode([required('skin', named('Skin'))]), '<Box skin={{ size: 0 }} />');
});

test('instances: a class of the module whose instance fits is made with new, its required arguments by kind', () => {
  const Ledger = exported('Ledger', { component: false, callable: false, constructs: true });
  const box = byName(
    [widget('Box', [required('book', named('Book'), { instances: ['Ledger'] })]), Ledger],
    'Box',
  );
  assert.equal(box.example?.code, '<Box book={new Ledger()} />');
  assert.deepEqual(box.example?.imports, ['Box', 'Ledger']);
  const Queue = exported('Queue', {
    component: false,
    callable: false,
    constructs: true,
    params: [required('limit', COUNT), optional('label', TEXT)],
    rest: [required('name', TEXT)],
  });
  assert.equal(
    boxCode([required('queue', named('Line'), { instances: ['Queue'] })], [Queue]),
    '<Box queue={new Queue({ limit: 0 }, "name")} />',
  );
});

test("maker: the module's function comes before a literal", () => {
  const box = byName(
    [widget('Box', [required('skin', named('Skin'))]), maker('makeSkin', 'Skin')],
    'Box',
  );
  assert.equal(box.example?.code, '<Box skin={makeSkin()} />');
  assert.deepEqual(box.example?.imports, ['Box', 'makeSkin']);
});

test('helpers: a value or a class an example gives a prop is a helper of kind value, and no skip', () => {
  const kit = describeAll([
    widget('Box', [required('skin', named('Skin'), { fits: ['plainSkin'] })]),
    widget('Desk', [required('book', named('Book'), { instances: ['Ledger'] })]),
    exported('plainSkin', { component: false, callable: false }),
    exported('Ledger', { component: false, callable: false, constructs: true }),
    exported('loudSkin', { component: false, callable: false }),
  ]);
  assert.deepEqual(
    kit.helpers.map((helper) => [helper.name, helper.kind]),
    [
      ['plainSkin', 'value'],
      ['Ledger', 'value'],
    ],
  );
  assert.deepEqual(kit.skipped, [{ name: 'loudSkin', why: 'not a component' }]);
});

test('element: a required prop that takes an element and has no kind with a value is a span of its name', () => {
  const one = typeFacts({ element: true, takesElement: true, kinds: ['object'] });
  assert.equal(
    boxCode([required('openTrigger', one)]),
    '<Box openTrigger={<span>open trigger</span>} />',
  );
  const either = typeFacts({ takesElement: true, kinds: ['callable', 'object'] });
  assert.equal(boxCode([required('icon', either)]), '<Box icon={<span>icon</span>} />');
});

// Render functions

const DAY = typeFacts({ kinds: ['object'], named: 'type:Day', family: 'family:Day' });
const renders = (
  returns: 'node' | 'element',
  handed: { named: string; fits: string[] } = { named: '', fits: [] },
) => typeFacts({ kinds: ['callable'], returns, handed });
const GIVES_DAY = renders('element', { named: 'type:Day', fits: [] });

test('render function: a named value goes to the component that requires it, of several the one named most like the owner', () => {
  const kit = [
    // It takes the value too, but does not require it.
    widget('Hint', [optional('day', DAY)]),
    widget('Cell', [required('day', DAY)]),
    widget('RangeCell', [required('label', TEXT), required('day', DAY)]),
    widget('GridBody', [required('children', GIVES_DAY)]),
    widget('RangeGridBody', [required('children', GIVES_DAY)]),
  ];
  const body = byName(kit, 'GridBody');
  assert.equal(body.example?.code, '<GridBody>{(value) => <Cell day={value} />}</GridBody>');
  assert.deepEqual(body.example?.imports, ['GridBody', 'Cell']);
  const range = byName(kit, 'RangeGridBody');
  assert.equal(
    range.example?.code,
    '<RangeGridBody>{(value) => <RangeCell day={value} label="label" />}</RangeGridBody>',
  );
  assert.deepEqual(range.example?.imports, ['RangeGridBody', 'RangeCell']);
});

test('render function: a prop hands its value on as children do, before the component that takes it spread', () => {
  const kit = [
    widget('Board', [
      required('renderDay', renders('node', { named: 'type:Day', fits: ['Spread'] })),
    ]),
    widget('Spread'),
    widget('Tile', [required('date', DAY)]),
  ];
  const board = byName(kit, 'Board');
  assert.equal(board.example?.code, '<Board renderDay={(value) => <Tile date={value} />} />');
  assert.deepEqual(board.example?.imports, ['Board', 'Tile']);
});

test('render function: an object goes spread into the first component that declares its every member', () => {
  const params = renders('node', { named: 'type:InputParams', fits: ['Field', 'WideField'] });
  const kit = [
    widget('Plain', [optional('id', TEXT)]),
    widget('Field', [optional('id', TEXT), optional('slots', typeFacts({ kinds: ['object'] }))]),
    widget('WideField'),
    widget('Picker', [required('renderInput', params)]),
    widget('Former', [required('children', params)]),
  ];
  const picker = byName(kit, 'Picker');
  assert.equal(picker.example?.code, '<Picker renderInput={(props) => <Field {...props} />} />');
  assert.deepEqual(picker.example?.imports, ['Picker', 'Field']);
  assert.equal(
    byName(kit, 'Former').example?.code,
    '<Former>{(props) => <Field {...props} />}</Former>',
  );
});

test('render function: a value no component takes gives a span in words, a string handed to a component that requires one among them', () => {
  const kit = [
    widget('Label', [required('text', TEXT)]),
    widget('List', [required('renderItem', renders('node'))]),
    widget('Stack', [required('children', renders('element'))]),
  ];
  const list = byName(kit, 'List');
  assert.equal(list.example?.code, '<List renderItem={() => <span>render item</span>} />');
  assert.deepEqual(list.example?.imports, ['List']);
  const stack = byName(kit, 'Stack');
  assert.equal(stack.example?.code, '<Stack>{() => <span>Stack</span>}</Stack>');
  assert.ok(!stack.open.includes('example'));
  assert.equal(stack.opening, '<Stack>');
  assert.equal(stack.bare, null);
});

// Hooks

test('hook: a required prop a hook of the module makes with no required argument is its call', () => {
  const root = byName(
    [
      widget('ThingProvider', [required('value', named('Thing')), children]),
      maker('useThing', 'Thing'),
    ],
    'ThingProvider',
  );
  assert.equal(
    root.example?.code,
    '<ThingProvider value={useThing()}>Thing provider</ThingProvider>',
  );
  assert.deepEqual(root.example?.imports, ['ThingProvider', 'useThing']);
  const options = optional('options', objectOf([optional('defaultOpened', FLAG)]));
  assert.equal(
    boxCode(
      [required('store', named('Store'))],
      [maker('useStore', 'Store', { argument: options })],
    ),
    '<Box store={useStore()} />',
  );
});

test('hook: one with a required argument is not called', () => {
  const store = typeFacts({ kinds: ['object'], family: 'family:Store' });
  const useStore = maker('useStore', 'Store', { params: [required('name', TEXT)] });
  assert.equal(boxCode([required('store', store)], [useStore]), undefined);
  assert.equal(byName([widget('Box', [optional('store', store)]), useStore], 'Box').full, null);
  const useLater = maker('useStore', 'Store', { rest: [required('name', TEXT)] });
  assert.equal(boxCode([required('store', store)], [useLater]), undefined);
});

// `full`

test('full: a prop a hook makes is written with its default booleans on, and its opening with it', () => {
  const useStore = maker('useStore', 'Store', {
    argument: optional(
      'options',
      objectOf([optional('defaultOpened', FLAG), optional('disabled', FLAG)], { takesEmpty: true }),
    ),
  });
  const box = byName(
    [widget('Box', [optional('store', named('Store')), children]), useStore],
    'Box',
  );
  assert.equal(box.alone?.code, '<Box>Box</Box>');
  assert.equal(box.full?.code, '<Box store={useStore({ defaultOpened: true })}>Box</Box>');
  assert.deepEqual(box.full?.imports, ['Box', 'useStore']);
  assert.equal(box.opening, '<Box>');
  assert.equal(box.fullOpening, '<Box store={useStore({ defaultOpened: true })}>');
});

test("full: a required prop's maker is opened in full only", () => {
  const createList = maker('createList', 'List', {
    params: [required('items', listOf(TEXT)), optional('defaultOpen', FLAG)],
  });
  const menu = byName([widget('Menu', [required('list', named('List'))]), createList], 'Menu');
  assert.equal(menu.alone?.code, '<Menu list={createList({ items: ["items"] })} />');
  assert.equal(
    menu.full?.code,
    '<Menu list={createList({ items: ["items"], defaultOpen: true })} />',
  );
  // It holds no element: no opening, so none of `full` either.
  assert.equal(menu.fullOpening, null);
});

test('full: an optional array holds one item and an optional object its literal; the example leaves them out', () => {
  const step = objectOf([required('title', NODE)]);
  const tour = byName([widget('Tour', [optional('steps', listOf(step))])], 'Tour');
  assert.equal(tour.example?.code, '<Tour />');
  assert.equal(tour.full?.code, '<Tour steps={[{ title: "title" }]} />');
  const panel = byName([widget('Panel', [optional('config', named('Config'))])], 'Panel');
  assert.equal(panel.example?.code, '<Panel />');
  assert.equal(panel.full?.code, '<Panel config={{ size: 0 }} />');
});

test('full: an optional array of unread items, an object with no required member and a React prop add nothing', () => {
  const loose = typeFacts({ kinds: ['object'], takesEmpty: true });
  const box = byName(
    [
      widget('Box', [
        optional('range', LIST),
        optional('extra', loose),
        optional('style', named('Style'), { fromReact: true }),
        children,
      ]),
    ],
    'Box',
  );
  assert.equal(box.full, null);
  assert.equal(box.fullOpening, null);
});

test('full: an optional prop that takes an element of the page gets its body, a ref to one a ref to it; alone neither', () => {
  const beacon = byName(
    [
      widget('Beacon', [
        optional('target', typeFacts({ kinds: ['object', 'string'], global: 'ref' })),
      ]),
    ],
    'Beacon',
  );
  assert.equal(beacon.alone?.code, '<Beacon />');
  assert.equal(beacon.full?.code, '<Beacon target={{ current: document.body }} />');
  const float = byName(
    [widget('Float', [optional('anchor', typeFacts({ kinds: ['object'], global: 'element' }))])],
    'Float',
  );
  assert.equal(float.alone?.code, '<Float />');
  assert.equal(float.full?.code, '<Float anchor={document.body} />');
  // A required one has no value: no literal of its members makes an element.
  const element = objectOf([required('title', TEXT)], { global: 'element' });
  assert.equal(boxCode([required('anchor', element)]), undefined);
});

// Style values and an image

test('style: a prop that takes a style is the colour sample; a record of them is one entry', () => {
  const style = typeFacts({ kinds: ['object'], takesEmpty: true, takesStyle: true });
  assert.equal(boxCode([required('rules', style)]), '<Box rules={{ color: "#ccc" }} />');
  const record = (item: TypeFacts) => typeFacts({ kinds: ['object'], takesEmpty: true, item });
  assert.equal(
    boxCode([required('styles', record(style))]),
    '<Box styles={{ id: { color: "#ccc" } }} />',
  );
  // An object of its own members that takes a style too, in a union with a function.
  const series = typeFacts({ kinds: ['callable', 'object'], takesEmpty: true, takesStyle: true });
  assert.equal(
    boxCode([required('config', record(series))]),
    '<Box config={{ id: { color: "#ccc" } }} />',
  );
});

test('image: src and alt stay kit props of a component with the attributes of an image, and of no other', () => {
  const attribute = (name: string, declaredBy: string) =>
    optional(name, TEXT, { fromReact: true, declaredBy: [declaredBy] });
  const propsOf = (declaredBy: string) =>
    byName(
      [
        widget(
          'Photo',
          ['alt', 'src', 'width'].map((name) => attribute(name, declaredBy)),
        ),
      ],
      'Photo',
    ).props.map((p) => p.name);
  assert.deepEqual(propsOf('ImgHTMLAttributes'), ['alt', 'src']);
  assert.deepEqual(propsOf('ScriptHTMLAttributes'), []);
  // A required one keeps the sample.
  const src = { ...attribute('src', 'ImgHTMLAttributes'), optional: false };
  assert.equal(boxCode([src]), `<Box src="${SRC_SAMPLE}" />`);
});
