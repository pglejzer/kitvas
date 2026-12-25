// The value an example writes for each type: words, one item, a literal, a value or class of the
// module, a lib class, a render function's content, a hook's call, and what `full` adds. Every name
// is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import { SRC_SAMPLE } from '../../../../src/compile/domain/front/react/values.ts';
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
  // An array whose item is not read stays empty.
  assert.equal(boxCode([required('range', LIST)]), '<Box range={[]} />');
});

// Failed as a list of one, which a component that takes several only on demand refuses.
test('one item: what takes one value or a list of such values gets the one', () => {
  const oneOrMore = (item: TypeFacts, kinds = item.kinds) =>
    typeFacts({ kinds: [...kinds, 'array'], item });
  assert.equal(boxCode([required('day', oneOrMore(TEXT))]), '<Box day="day" />');
  assert.equal(boxCode([required('count', oneOrMore(COUNT))]), '<Box count={0} />');
  // A list of something else says more than the value beside it.
  assert.equal(
    boxCode([required('names', oneOrMore(TEXT, ['boolean']))]),
    '<Box names={["names"]} />',
  );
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
    '<Box plan={{ area: { spot: {} as never, all: [] } }} />',
  );
  const group = objectOf([required('cells', listOf(deep))]);
  assert.equal(
    boxCode([required('groups', listOf(group))]),
    '<Box groups={[{ cells: [{ spot: {} as never, all: [] }] }]} />',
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
  const blob = objectOf([required('size', COUNT)], {
    constructs: { name: 'Blob', params: [required('bits', LIST), required('fileName', TEXT)] },
  });
  assert.equal(boxCode([required('blob', blob)]), '<Box blob={new Blob([], "file name")} />');
});

test('class: the sample of a File is a small image with its type, the angle brackets escaped; no other class gets one', () => {
  const file = objectOf([required('size', COUNT)], {
    constructs: { name: 'File', params: [required('bits', LIST), required('fileName', TEXT)] },
  });
  const code = boxCode([required('file', file)]);
  assert.ok(code?.includes('{ type: "image/svg+xml" }'));
  assert.ok(code?.includes('\\u003csvg'));
  assert.equal(code?.includes('<svg'), false);
  const other = objectOf([required('size', COUNT)], {
    constructs: { name: 'Stamp', params: [required('bits', LIST)] },
  });
  assert.equal(boxCode([required('stamp', other)]), '<Box stamp={new Stamp([])} />');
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

test('fits: a member of an exported object is written through it, and the object is imported', () => {
  const Kinds = exported('Kinds', { component: false, callable: false });
  const box = byName(
    [widget('Box', [required('kind', named('Kind'), { fits: ['Kinds.round'] })]), Kinds],
    'Box',
  );
  assert.equal(box.example?.code, '<Box kind={Kinds.round} />');
  assert.deepEqual(box.example?.imports, ['Box', 'Kinds']);
});

/** A class of the module that makes this family. */
const classOf = (name: string, family: string, partial: Partial<ExportFacts> = {}) =>
  maker(name, family, { callable: false, constructs: true, ...partial });

test("maker: a class of the prop's family is made with new, after a function that returns it", () => {
  const Rack = classOf('Rack', 'Rack');
  const box = byName([widget('Box', [required('rack', named('Rack'))]), Rack], 'Box');
  assert.equal(box.example?.code, '<Box rack={new Rack()} />');
  assert.deepEqual(box.example?.imports, ['Box', 'Rack']);
  assert.equal(
    boxCode([required('rack', named('Rack'))], [Rack, maker('makeRack', 'Rack')]),
    '<Box rack={makeRack()} />',
  );
});

test('maker: a generic class or function called with no argument is asserted, one given an argument and a plain class are not', () => {
  const need = [required('rack', named('Rack'))];
  assert.equal(
    boxCode(need, [classOf('Rack', 'Rack', { generic: true })]),
    '<Box rack={new Rack() as never} />',
  );
  assert.equal(
    boxCode(need, [maker('makeRack', 'Rack', { generic: true })]),
    '<Box rack={makeRack() as never} />',
  );
  assert.equal(
    boxCode(need, [maker('makeRack', 'Rack', { generic: true, argument: required('seed', TEXT) })]),
    '<Box rack={makeRack("seed")} />',
  );
  assert.equal(boxCode(need, [classOf('Rack', 'Rack')]), '<Box rack={new Rack()} />');
});

test('maker: a member typed by a class of the module is made too, and imported; a class that takes itself ends', () => {
  const rack = typeFacts({ kinds: ['object'], named: 'type:Rack', family: 'family:Rack' });
  const options = objectOf([required('rack', rack), required('label', TEXT)]);
  const box = byName(
    [widget('Box', [required('options', options)]), classOf('Rack', 'Rack')],
    'Box',
  );
  assert.equal(box.example?.code, '<Box options={{ rack: new Rack(), label: "label" }} />');
  assert.deepEqual(box.example?.imports, ['Box', 'Rack']);
  const Nested = classOf('Rack', 'Rack', { argument: required('parent', rack) });
  assert.equal(boxCode([required('rack', rack)], [Nested]), undefined);
});

test('callback: one that returns an object gives it, a class it makes imported; a hook makes none there', () => {
  const answer = objectOf([
    required('key', TEXT),
    required('dispose', typeFacts({ kinds: ['callable'] })),
    required('rack', typeFacts({ kinds: ['object'], family: 'family:Rack' })),
  ]);
  const gives = typeFacts({ kinds: ['callable'], returns: ['object'], result: answer });
  const helper = objectOf([required('subscribe', gives)]);
  const box = byName(
    [
      widget('Box', [required('onJoin', gives), required('helper', helper)]),
      maker('useRack', 'Rack'),
      classOf('Rack', 'Rack'),
    ],
    'Box',
  );
  const written = '() => ({ key: "key", dispose: () => {}, rack: new Rack() })';
  assert.equal(box.example?.code, `<Box onJoin={${written}} helper={{ subscribe: ${written} }} />`);
  assert.deepEqual(box.example?.imports, ['Box', 'Rack']);
});

test('component: a prop that takes only a component React made is given one as never', () => {
  const exotic = typeFacts({ kinds: ['other'], takesExotic: true });
  assert.equal(boxCode([required('slot', exotic)]), '<Box slot={(() => <svg />) as never} />');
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

test('element: a required union that may be a function returning a node, and takes no element, is that function', () => {
  const either = typeFacts({ kinds: ['callable', 'object'], returns: 'node' });
  assert.equal(boxCode([required('icon', either)]), '<Box icon={() => <span>icon</span>} />');
  const taking = typeFacts({ takesElement: true, kinds: ['callable', 'object'], returns: 'node' });
  assert.equal(boxCode([required('icon', taking)]), '<Box icon={<span>icon</span>} />');
  const words = typeFacts({ kinds: ['callable', 'string'], returns: 'node' });
  assert.equal(boxCode([required('icon', words)]), '<Box icon="icon" />');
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
  assert.equal(body.example?.code, '<GridBody>{(value) => <Cell day={value!} />}</GridBody>');
  assert.deepEqual(body.example?.imports, ['GridBody', 'Cell']);
  const range = byName(kit, 'RangeGridBody');
  assert.equal(
    range.example?.code,
    '<RangeGridBody>{(value) => <RangeCell day={value!} label="label" />}</RangeGridBody>',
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
  assert.equal(board.example?.code, '<Board renderDay={(value) => <Tile date={value!} />} />');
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
  assert.equal(beacon.full?.code, '<Beacon target={{ current: document.body as never }} />');
  const float = byName(
    [widget('Float', [optional('anchor', typeFacts({ kinds: ['object'], global: 'element' }))])],
    'Float',
  );
  assert.equal(float.alone?.code, '<Float />');
  assert.equal(float.full?.code, '<Float anchor={document.body as never} />');
});

test("page: a required element of the page, a ref to one and its window are the page's own", () => {
  const page = (global: 'element' | 'ref' | 'window') => typeFacts({ kinds: ['object'], global });
  assert.equal(
    boxCode([
      required('host', page('element')),
      required('root', page('ref')),
      required('view', page('window')),
    ]),
    '<Box host={document.body as never} root={{ current: document.body as never }} view={window} />',
  );
});

test('full: an optional string or number no other rule fills is written by its kind; an enum and an unknown one are not', () => {
  const amount = byName(
    [
      widget('Amount', [
        optional('value', typeFacts({ kinds: ['number', 'string'] })),
        optional('unit', TEXT),
        optional('tone', typeFacts({ literals: ['calm', 'loud'] })),
        optional('extra', typeFacts({ unknown: true, kinds: ['string'] })),
        optional('title', TEXT, { fromReact: true }),
      ]),
    ],
    'Amount',
  );
  assert.equal(amount.alone?.code, '<Amount />');
  assert.equal(amount.full?.code, '<Amount value={0} unit="unit" />');
});

test('full: an optional prop the description leaves out (a shared style prop) is not written; an own one is', () => {
  const box = byName(
    [
      widget('Box', [optional('gap', TEXT), optional('unit', TEXT)]),
      widget('Crate', [optional('gap', TEXT)]),
    ],
    'Box',
  );
  assert.equal(
    box.props.some((p) => p.name === 'gap'),
    false,
  );
  assert.equal(box.full?.code, '<Box unit="unit" />');
});

test('full: required children that may be a render function are one; alone keeps the element', () => {
  const either = typeFacts({
    kinds: ['callable', 'object'],
    returns: 'element',
    takesElement: true,
  });
  const target = byName([widget('Target', [required('children', either)])], 'Target');
  assert.equal(target.alone?.code, '<Target><span /></Target>');
  assert.equal(target.full?.code, '<Target>{() => <span key="Target">Target</span>}</Target>');
});

test('full: the span a required render function returns has a key; alone and bare keep it without one', () => {
  const list = byName(
    [widget('List', [required('renderItem', renders('node')), children])],
    'List',
  );
  assert.equal(list.alone?.code, '<List renderItem={() => <span>render item</span>}>List</List>');
  assert.equal(list.bare?.code, '<List renderItem={() => <span>render item</span>} />');
  assert.equal(
    list.full?.code,
    '<List renderItem={() => <span key="render item">render item</span>}>List</List>',
  );
});

test('full: a list has an item for each value of the first choice of its item, each with an id of its own', () => {
  const step = objectOf([
    required('id', TEXT),
    required('title', TEXT),
    optional('status', typeFacts({ literals: ['error', 'disabled', 'done'] })),
    optional('errorMessage', TEXT),
    optional('tone', typeFacts({ literals: ['calm', 'loud'] })),
  ]);
  const steps = byName(
    [widget('Steps', [required('stepId', TEXT), required('steps', listOf(step))])],
    'Steps',
  );
  assert.equal(steps.alone?.code, '<Steps stepId="id" steps={[{ id: "id", title: "title" }]} />');
  const items = [
    '{ id: "id", title: "title", status: "error", errorMessage: "error message" }',
    '{ id: "id-2", title: "title", status: "disabled", errorMessage: "error message" }',
    '{ id: "id-3", title: "title", status: "done", errorMessage: "error message" }',
  ];
  assert.equal(steps.full?.code, `<Steps stepId="id" steps={[${items.join(', ')}]} />`);
});

test('full: a required object and an item of a list hold their optional lists and strings too; alone does not', () => {
  const data = typeFacts({
    kinds: ['object'],
    takesEmpty: true,
    members: [optional('caption', TEXT), optional('head', listOf(TEXT))],
  });
  const column = objectOf([required('header', TEXT), optional('id', TEXT)]);
  const sheet = byName(
    [widget('Sheet', [required('data', data), required('columns', listOf(column))])],
    'Sheet',
  );
  assert.equal(sheet.alone?.code, '<Sheet data={{}} columns={[{ header: "header" }]} />');
  assert.equal(
    sheet.full?.code,
    '<Sheet data={{ caption: "caption", head: ["head"] }} columns={[{ header: "header", id: "id" }]} />',
  );
});

test('full: a list of the type that holds it is left out; a list of another type stays', () => {
  const group = (items: () => TypeFacts) =>
    objectOf([required('key', TEXT), optional('groups', listOf(items()))], {
      family: 'family:Group',
    });
  const nested: TypeFacts = group(() => typeFacts({ kinds: ['object'], family: 'family:Group' }));
  const own = byName([widget('Tree', [required('root', nested)])], 'Tree');
  assert.equal(own.full, null);
  const leaf = objectOf([required('key', TEXT)], { family: 'family:Leaf' });
  const other = byName(
    [
      widget('Tree', [
        required(
          'root',
          group(() => leaf),
        ),
      ]),
    ],
    'Tree',
  );
  assert.equal(other.full?.code, '<Tree root={{ key: "key", groups: [{ key: "key" }] }} />');
});

test('last: the component written from its types alone, with its required props, then with the optional ones too', () => {
  const box = byName([widget('Box', [required('size', COUNT), optional('note', TEXT)])], 'Box');
  assert.deepEqual(
    box.last.map((one) => one.code),
    ['<Box size={0} />', '<Box size={0} note="note" />'],
  );
  // With no optional prop, the second is the first again and is left out.
  const plainBox = byName([widget('Plain', [required('size', COUNT)])], 'Plain');
  assert.equal(plainBox.last.length, 1);
  // A required prop with no value to write leaves it empty.
  const bare = byName(
    [widget('Bare', [required('thing', typeFacts({ kinds: ['object'] }))])],
    'Bare',
  );
  assert.deepEqual(bare.last, []);
});

test('last: a render function hands on nothing, though a component takes its value', () => {
  const kit = [
    widget('Board', [
      required('renderDay', renders('node', { named: 'type:Day', fits: ['Spread'] })),
    ]),
    widget('Spread'),
    widget('Tile', [required('date', DAY)]),
  ];
  const board = byName(kit, 'Board');
  assert.equal(board.example?.code, '<Board renderDay={(value) => <Tile date={value!} />} />');
  assert.deepEqual(
    board.last.map((one) => one.code),
    ['<Board renderDay={() => <span key="render day">render day</span>} />'],
  );
});

test("last: a list's item is a literal of its members, never what a function of the module makes; a value only the module makes leaves it out", () => {
  const makeItem = maker('makeItem', 'Item', { argument: required('title', TEXT) });
  const picker = byName(
    [widget('Picker', [required('suggestions', listOf(named('Item')))]), makeItem],
    'Picker',
  );
  assert.equal(picker.alone?.code, '<Picker suggestions={[makeItem("title")]} />');
  assert.deepEqual(
    picker.last.map((one) => one.code),
    ['<Picker suggestions={[{ size: 0 }]} />'],
  );
  // A value no literal can write (an object that has no required member) is made by the module only.
  const sealed = typeFacts({ kinds: ['object'], family: 'family:Seal' });
  const stamper = byName(
    [widget('Stamper', [required('seal', sealed)]), maker('makeSeal', 'Seal')],
    'Stamper',
  );
  assert.equal(stamper.alone?.code, '<Stamper seal={makeSeal()} />');
  assert.deepEqual(stamper.last, []);
});

test('called: each required prop that takes a function beside another kind is that function; none where nothing changes', () => {
  const either = typeFacts({ kinds: ['callable', 'number'], returns: ['number'] });
  const rows = byName(
    [widget('Rows', [required('height', COUNT), required('size', either)])],
    'Rows',
  );
  assert.equal(rows.alone?.code, '<Rows height={0} size={0} />');
  assert.equal(rows.called?.code, '<Rows height={0} size={() => 0} />');
  const answers = typeFacts({ kinds: ['callable'], returns: ['number'] });
  const plain = byName(
    [widget('Plain', [required('onAsk', answers), optional('size', either)])],
    'Plain',
  );
  assert.equal(plain.called, undefined);
});

test('slots: the props but children that take an element, never one an empty object fits; clicked: the prop a click is named in', () => {
  const content = typeFacts({ kinds: ['callable', 'string'], takesElement: true, returns: 'node' });
  const record = typeFacts({ kinds: ['object'], takesElement: true, takesEmpty: true });
  const on = typeFacts({ literals: ['hover', 'click'], kinds: ['array'] });
  const flyout = byName(
    [
      widget('Flyout', [
        optional('panel', content),
        optional('icon', NODE),
        optional('options', record),
        optional('on', on),
        children,
      ]),
    ],
    'Flyout',
  );
  assert.deepEqual(flyout.slots, ['panel', 'icon']);
  assert.equal(flyout.clicked, 'on');
  const plain = byName([widget('Plain', [optional('note', TEXT), children])], 'Plain');
  assert.equal(plain.slots, undefined);
  assert.equal(plain.clicked, undefined);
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

test('a string named `tag` is the name of an element the page knows', () => {
  assert.equal(boxCode([required('tag', TEXT)]), '<Box tag="div" />');
});

test('image: a string whose name ends in Src is the sample too, in an item of a list', () => {
  const person = objectOf([required('name', TEXT), required('photoSrc', TEXT)]);
  assert.equal(
    boxCode([required('people', listOf(person))]),
    `<Box people={[{ name: "name", photoSrc: "${SRC_SAMPLE}" }]} />`,
  );
});
