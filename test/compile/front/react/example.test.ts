import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const TEXT = typeFacts({ kinds: ['string'] });
const OBJECT = typeFacts({ kinds: ['object'] });
const children = prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE });
const placeholder = prop('placeholder', {
  fromReact: true,
  declaredBy: ['InputHTMLAttributes'],
  type: TEXT,
});

function widget(name: string, props: PropFacts[] = [], partial: Partial<ExportFacts> = {}) {
  return exported(name, { doc: `The ${name}.`, signatures: [props], ...partial });
}

function describeAll(exports: ExportFacts[]) {
  return describeReact(readOf(exports), NPM_SOURCE);
}

function byName(exports: ExportFacts[], name: string) {
  const component = describeAll(exports).components.find((c) => c.name === name);
  assert.ok(component, `component ${name}`);
  return component;
}

/** A required callback prop whose first call signature returns this. */
const callback = (name: string, returns: TypeFacts['returns']) =>
  prop(name, { optional: false, type: typeFacts({ kinds: ['callable'], returns }) });

test('example: a callback returns its name in a span for a node or an element, the value of its first return kind that has one, an empty object for an object, else nothing', () => {
  const cases: [TypeFacts['returns'], string][] = [
    ['node', 'on={() => <span>on</span>}'],
    ['element', 'on={() => <span>on</span>}'],
    [['string'], 'on={() => "on"}'],
    [['number'], 'on={() => 0}'],
    [['boolean'], 'on={() => false}'],
    [['array'], 'on={() => []}'],
    [[], 'on={() => {}}'],
    [['object'], 'on={() => ({})}'],
    [['number', 'string'], 'on={() => 0}'],
    [['boolean', 'number'], 'on={() => false}'],
    [['object', 'string'], 'on={() => "on"}'],
  ];
  for (const [returns, written] of cases) {
    const component = byName([widget('Picker', [callback('on', returns)])], 'Picker');
    assert.equal(component.example?.code, `<Picker ${written} />`, String(returns));
  }
});

test('example: a tuple holds a value in each of its places, in a list too', () => {
  const pair = typeFacts({ kinds: ['array'], tuple: [typeFacts({ kinds: ['number'] }), TEXT] });
  const code = (type: TypeFacts) =>
    byName([widget('Chart', [prop('range', { optional: false, type })])], 'Chart').example?.code;
  assert.equal(code(pair), '<Chart range={[0, "range"]} />');
  const list = typeFacts({ kinds: ['array'], item: pair });
  assert.equal(code(list), '<Chart range={[[0, "range"]]} />');
});

/** Required children of this type. */
const own = (type: TypeFacts) => prop('children', { optional: false, type });

test('example: required children are written, a void element notwithstanding: words when they take a string, an element otherwise', () => {
  const toggle = byName([widget('Toggle', [placeholder, own(NODE)])], 'Toggle');
  assert.equal(toggle.example?.code, '<Toggle>Toggle</Toggle>');
  const label = byName([widget('Label', [own(TEXT)])], 'Label');
  assert.equal(label.example?.code, '<Label>Label</Label>');
  // A string or a render function: no node, but a string is a valid use.
  const either = typeFacts({ kinds: ['callable', 'string'] });
  const mark = byName([widget('Mark', [own(either)])], 'Mark');
  assert.equal(mark.example?.code, '<Mark>Mark</Mark>');
  // Elements only, one or several, joined with React's node: an object, never words.
  const roster = byName([widget('Roster', [own(typeFacts({ kinds: ['object'] }))])], 'Roster');
  assert.equal(roster.example?.code, '<Roster><span /></Roster>');
  // One element or a tuple of elements: no node, and one element is a valid use.
  const elements = typeFacts({ kinds: ['array', 'object'] });
  const picker = byName([widget('Picker', [own(elements)])], 'Picker');
  assert.equal(picker.example?.code, '<Picker><span /></Picker>');
});

test('example: required children of an array type are two elements, alone and nested in the parent', () => {
  const list = typeFacts({ kinds: ['array'] });
  const kit = describeAll([
    widget('Bar', [children], { members: [widget('Actions', [own(list)])] }),
  ]);
  const bar = kit.components.find((c) => c.name === 'Bar');
  assert.equal(bar?.example?.code, '<Bar><BarActions><span /><span /></BarActions></Bar>');
  const alone = byName([widget('Row', [own(list)])], 'Row');
  assert.equal(alone.example?.code, '<Row><span /><span /></Row>');
});

test('example: a template literal prop is a required union, not open, written by its sample', () => {
  const id = prop('id', {
    optional: false,
    type: typeFacts({ kinds: ['other'], sample: 'pane:0' }),
  });
  const divider = byName([widget('Divider', [id])], 'Divider');
  assert.deepEqual(divider.props, [{ name: 'id', type: 'union', required: true }]);
  assert.ok(!divider.open.includes('props.id'));
  assert.equal(divider.example?.code, '<Divider id="pane:0" />');
});

test('example: a prop that takes some numbers only says which, and is written by the first', () => {
  const clock = prop('clock', {
    optional: false,
    type: typeFacts({ kinds: ['number'], number: 12 }),
    takes: '12 | 24',
  });
  const dial = byName([widget('Dial', [clock])], 'Dial');
  assert.deepEqual(dial.props, [
    { name: 'clock', type: 'union', required: true, takes: '12 | 24' },
  ]);
  assert.equal(dial.example?.code, '<Dial clock={12} />');
});

test('example: every required prop is listed and written, styling names too; one whose type says nothing by its name in words', () => {
  const nothing = typeFacts({ unknown: true });
  const snippet = byName(
    [
      widget('Snippet', [
        prop('className', { optional: false, type: nothing }),
        prop('value', { optional: false, type: nothing }),
        prop('style', { type: nothing }),
        prop('kind', { type: TEXT }),
      ]),
    ],
    'Snippet',
  );
  assert.deepEqual(snippet.props, [
    { name: 'className', type: 'union', required: true },
    { name: 'value', type: 'union', required: true },
    { name: 'kind', type: 'string' },
  ]);
  assert.ok(snippet.open.includes('props.className'));
  assert.equal(snippet.example?.code, '<Snippet className="class-name" value="value" />');
});

test('a shared style prop a component requires is listed by it, required', () => {
  const tone = (optional: boolean) =>
    prop('tone', { optional, declaration: 'shared:tone', type: TEXT });
  const kit = describeAll([
    widget('Alpha', [tone(false)]),
    widget('Beta', [tone(true)]),
    widget('Gamma', [tone(true)]),
  ]);
  assert.deepEqual(kit.styleProps, ['tone']);
  const props = (name: string) => kit.components.find((c) => c.name === name)?.props;
  assert.deepEqual(props('Alpha'), [{ name: 'tone', type: 'string', required: true }]);
  assert.deepEqual(props('Beta'), []);
});

test('example: a required string src is a data URL of an image, any other string is its name in words', () => {
  const required = (name: string) => prop(name, { optional: false, type: TEXT });
  const picture = byName([widget('Picture', [required('src'), required('href')])], 'Picture');
  const code = picture.example?.code ?? '';
  const match = /^<Picture src="(data:image\/svg\+xml,[^"]+)" href="href" \/>$/.exec(code);
  assert.ok(match, code);
  assert.ok(decodeURIComponent(match[1] ?? '').includes('<svg'));
});

/** The shape of a type that says nothing and takes every other fact for itself. */
const ANY = typeFacts({ unknown: true, node: true, element: true, elementType: true });
const UNKNOWN = typeFacts({ unknown: true });
const kept = (name: string, type: TypeFacts, optional = true) =>
  byName([widget(name, [prop('children', { optional, type })])], name);

test('example: a children whose type nothing declares is a node: it nests, in either shape', () => {
  for (const [name, type] of [
    ['Panel', ANY],
    ['Fold', UNKNOWN],
  ] as const) {
    const component = kept(name, type);
    assert.deepEqual(
      component.props.filter((p) => p.name === 'children').map((p) => p.type),
      ['node'],
      name,
    );
    assert.ok(!component.open.includes('props.children'), name);
    assert.equal(component.opening, `<${name}>`, name);
    assert.equal(component.alone?.code, `<${name}>${name}</${name}>`, name);
    assert.equal(component.bare?.code, `<${name} />`, name);
  }
});

test('example: a required children whose type nothing declares is a node written as words', () => {
  const wrap = kept('Wrap', ANY, false);
  assert.equal(wrap.props.find((p) => p.name === 'children')?.type, 'node');
  assert.equal(wrap.example?.code, '<Wrap>Wrap</Wrap>');
});

test('pieces: an optional children that is only an element gives an opening, and the example leaves it out', () => {
  const chip = kept('Chip', typeFacts({ element: true }));
  assert.equal(chip.opening, '<Chip>');
  assert.equal(chip.example?.code, '<Chip />');
  assert.equal(chip.bare, null);
});

test('example: each callback of a component takes its own return value, in props order', () => {
  const component = byName(
    [
      widget('Pager', [
        callback('getLabel', ['string']),
        callback('onDone', []),
        callback('getCount', ['number']),
      ]),
    ],
    'Pager',
  );
  assert.equal(
    component.example?.code,
    '<Pager getLabel={() => "get label"} onDone={() => {}} getCount={() => 0} />',
  );
});

test('example: a parent whose children is a render function nests no part, and its parts keep their own examples', () => {
  const render = typeFacts({ kinds: ['callable'], returns: 'node' });
  for (const optional of [true, false]) {
    const kit = describeAll([
      widget('Grid', [prop('children', { optional, type: render })], {
        members: [widget('Cell', [children])],
      }),
    ]);
    const grid = kit.components.find((c) => c.name === 'Grid');
    const cell = kit.components.find((c) => c.name === 'GridCell');
    assert.deepEqual(grid?.parts, ['GridCell']);
    assert.equal(
      grid?.example?.code,
      optional ? '<Grid />' : '<Grid>{() => <span>Grid</span>}</Grid>',
    );
    assert.deepEqual(cell?.example, {
      title: 'Default',
      code: '<GridCell>Grid cell</GridCell>',
      imports: ['GridCell'],
    });
    assert.ok(!cell?.open.includes('example'));
  }
});

test('example: a parent with no children prop nests no part, and its parts keep their own examples', () => {
  const kit = describeAll([
    widget('Rack', [prop('size', { optional: false, type: TEXT })], {
      members: [widget('Slot', [prop('tone', { optional: false, type: TEXT })])],
    }),
  ]);
  assert.equal(
    kit.components.find((c) => c.name === 'Rack')?.example?.code,
    '<Rack size="size" />',
  );
  assert.equal(
    kit.components.find((c) => c.name === 'RackSlot')?.example?.code,
    '<RackSlot tone="tone" />',
  );
});

test('example: a component of a void element nests none of its parts either', () => {
  const kit = describeAll([
    widget('Field', [placeholder, children], { members: [widget('Group', [children])] }),
  ]);
  const field = kit.components.find((c) => c.name === 'Field');
  assert.equal(field?.example?.code, '<Field />');
  assert.equal(field?.example?.imports.join(), 'Field');
  const group = kit.components.find((c) => c.name === 'FieldGroup');
  assert.equal(group?.example?.code, '<FieldGroup>Field group</FieldGroup>');
});

test('the pieces: opening, alone and bare', () => {
  const sheet = byName([widget('Sheet', [children])], 'Sheet');
  assert.equal(sheet.opening, '<Sheet>');
  assert.deepEqual(sheet.alone, sheet.example);
  assert.equal(sheet.bare?.code, '<Sheet />');
  assert.deepEqual(sheet.bare?.imports, ['Sheet']);

  // The opening carries its required attributes.
  const label = prop('label', { optional: false, type: TEXT });
  const tag = byName([widget('Tag', [label, children])], 'Tag');
  assert.equal(tag.opening, '<Tag label="label">');
  assert.equal(tag.bare?.code, '<Tag label="label" />');
});

test('the pieces of a parent and its part: alone holds no part', () => {
  const kit = describeAll([
    widget('Card', [children], { members: [widget('Section', [children])] }),
  ]);
  const card = kit.components.find((c) => c.name === 'Card');
  const section = kit.components.find((c) => c.name === 'CardSection');
  assert.equal(card?.example?.code, '<Card><CardSection>Card section</CardSection></Card>');
  assert.equal(card?.alone?.code, '<Card>Card</Card>');
  assert.deepEqual(card?.alone?.imports, ['Card']);
  assert.equal(card?.opening, '<Card>');
  assert.deepEqual(section?.example, card?.example);
  assert.equal(section?.alone?.code, '<CardSection>Card section</CardSection>');
  assert.equal(section?.opening, '<CardSection>');
  assert.equal(section?.bare?.code, '<CardSection />');
});

test('a required child leaves no bare form; a void element no opening', () => {
  const wrapper = byName([widget('Wrapper', [own(NODE)])], 'Wrapper');
  assert.equal(wrapper.example?.code, '<Wrapper>Wrapper</Wrapper>');
  assert.equal(wrapper.opening, '<Wrapper>');
  assert.equal(wrapper.bare, null);

  const field = byName([widget('Field', [placeholder, children])], 'Field');
  assert.equal(field.example?.code, '<Field />');
  assert.equal(field.opening, null);
  // Its example already writes no content: no bare form beside it.
  assert.equal(field.bare, null);
});

test('no children, a render function or no example: no opening and no bare form', () => {
  const badge = byName([widget('Badge')], 'Badge');
  assert.equal(badge.opening, null);
  assert.equal(badge.bare, null);
  assert.deepEqual(badge.alone, badge.example);

  const render = prop('children', { type: typeFacts({ kinds: ['callable'] }) });
  const grid = byName([widget('Grid', [render])], 'Grid');
  assert.equal(grid.example?.code, '<Grid />');
  assert.equal(grid.opening, null);

  const data = prop('data', { optional: false, type: typeFacts({ kinds: ['object'] }) });
  const form = byName([widget('Form', [data, children])], 'Form');
  assert.equal(form.example, null);
  assert.equal(form.opening, null);
  assert.equal(form.alone, null);
  assert.equal(form.bare, null);
});

const deprecated = [{ name: 'deprecated', text: 'Use the other one.' }];

// Children that take a node beside a render function hold content as a node's do.
const EITHER = typeFacts({
  takesElement: true,
  kinds: ['boolean', 'number', 'string', 'object', 'callable'],
});

test('pieces: children that take a node or a render function hold words, and the parts', () => {
  const kit = describeAll([
    widget('Menu', [prop('children', { type: EITHER })], {
      members: [widget('Item', [children])],
    }),
  ]);
  const menu = kit.components.find((c) => c.name === 'Menu');
  const item = kit.components.find((c) => c.name === 'MenuItem');
  assert.equal(menu?.opening, '<Menu>');
  assert.equal(menu?.example?.code, '<Menu><MenuItem>Menu item</MenuItem></Menu>');
  assert.equal(menu?.alone?.code, '<Menu>Menu</Menu>');
  assert.equal(menu?.bare?.code, '<Menu />');
  assert.deepEqual(item?.example, menu?.example);

  // A second shape: required attributes go into the opening.
  const label = prop('label', { optional: false, type: TEXT });
  const toggle = byName([widget('Toggle', [label, prop('children', { type: EITHER })])], 'Toggle');
  assert.equal(toggle.opening, '<Toggle label="label">');
  assert.equal(toggle.example?.code, '<Toggle label="label">Toggle</Toggle>');

  // With no text it takes no node: an opening alone.
  const element = typeFacts({ takesElement: true, kinds: ['callable', 'object'] });
  const slot = byName([widget('Slot', [prop('children', { type: element })])], 'Slot');
  assert.equal(slot.opening, '<Slot>');
  assert.equal(slot.example?.code, '<Slot />');
});

test('pieces: children of a text or a text function or a void element give no opening, an element beside a function notwithstanding', () => {
  const words = typeFacts({ kinds: ['string', 'callable'] });
  const caption = byName([widget('Caption', [prop('children', { type: words })])], 'Caption');
  assert.equal(caption.opening, null);

  const either = prop('children', { type: EITHER });
  assert.equal(byName([widget('Entry', [placeholder, either])], 'Entry').opening, null);
});

test("a deprecated part is left out of its parent's whole and keeps its own example", () => {
  const kit = describeAll([
    widget('Card', [children], {
      members: [widget('Section', [children]), widget('Old', [children], { tags: deprecated })],
    }),
  ]);
  const card = kit.components.find((c) => c.name === 'Card');
  assert.deepEqual(card?.parts, ['CardSection', 'CardOld']);
  assert.equal(card?.example?.code, '<Card><CardSection>Card section</CardSection></Card>');
  assert.deepEqual(card?.example?.imports, ['Card', 'CardSection']);
  const old = kit.components.find((c) => c.name === 'CardOld');
  assert.equal(old?.deprecated, true);
  assert.equal(old?.example?.code, '<CardOld>Card old</CardOld>');
  assert.ok(!old?.open.includes('example'));
});

test('a parent whose children is deprecated nests no part and writes no words, and keeps its opening', () => {
  const stale = prop('children', { type: NODE, tags: deprecated });
  const kit = describeAll([
    widget('Deck', [stale], {
      members: [widget('Card', [children], { tags: deprecated })],
    }),
  ]);
  const deck = kit.components.find((c) => c.name === 'Deck');
  assert.equal(deck?.example?.code, '<Deck />');
  assert.deepEqual(deck?.example?.imports, ['Deck']);
  assert.equal(deck?.opening, '<Deck>');
  assert.equal(deck?.bare, null);
  // Its part is shown in no whole: a deprecated component keeps its own example.
  const card = kit.components.find((c) => c.name === 'DeckCard');
  assert.equal(card?.example?.code, '<DeckCard>Deck card</DeckCard>');
});

test('a deprecated component keeps its own example', () => {
  const old = byName([widget('Old', [children], { tags: deprecated })], 'Old');
  assert.equal(old.deprecated, true);
  assert.equal(old.example?.code, '<Old>Old</Old>');
});

test('example: a required object that takes the empty object is written as one', () => {
  const empty = typeFacts({ kinds: ['object'], takesEmpty: true });
  const rows = byName([widget('Rows', [prop('data', { optional: false, type: empty })])], 'Rows');
  assert.equal(rows.example?.code, '<Rows data={{}} />');
  // A family a maker returns: the empty object still comes first, with no call.
  const config = typeFacts({
    kinds: ['object'],
    takesEmpty: true,
    named: 'type:9',
    family: 'f:9',
  });
  const plot = byName(
    [
      widget('Plot', [prop('config', { optional: false, type: config })]),
      maker('makeConfig', 'f:9', []),
    ],
    'Plot',
  );
  assert.equal(plot.example?.code, '<Plot config={{}} />');
  assert.deepEqual(plot.example?.imports, ['Plot']);
});

/** A function export of the same module that makes values of `makes` from its first parameter. */
function maker(
  name: string,
  makes: string,
  params: PropFacts[],
  partial: Partial<ExportFacts> = {},
) {
  return exported(name, { component: false, makes, params, ...partial });
}

const BAG = 'family:Bag';
const HANDLE = 'family:Handle';
/** A required prop of a named object type of this family, which takes no empty object. */
const made = (name: string, family: string, optional = false) =>
  prop(name, {
    optional,
    type: typeFacts({ kinds: ['object'], named: `type:${name}`, family }),
  });
const ITEMS = prop('items', { optional: false, type: typeFacts({ kinds: ['array', 'object'] }) });
const SIZE = prop('size', { type: typeFacts({ kinds: ['number'] }) });
/** Its optional `size` is left out of the call. */
const makeBag = maker('makeBag', BAG, [ITEMS, SIZE]);

test("example: a required prop no rule fills is made by its module's function that returns its family", () => {
  const box = byName([widget('Box', [made('bag', BAG)]), makeBag], 'Box');
  assert.equal(box.example?.code, '<Box bag={makeBag({ items: [] })} />');
  assert.deepEqual(box.example?.imports, ['Box', 'makeBag']);
  assert.ok(!box.open.includes('example'));

  const makeHandle = maker('makeHandle', HANDLE, [prop('name', { optional: false, type: TEXT })]);
  const panel = byName([makeHandle, widget('Panel', [made('handle', HANDLE)])], 'Panel');
  assert.equal(panel.example?.code, '<Panel handle={makeHandle({ name: "name" })} />');
  assert.deepEqual(panel.example?.imports, ['Panel', 'makeHandle']);
});

test('example: a maker with no required param is called with nothing', () => {
  const makeStore = maker('makeStore', 'family:Store', [prop('size', { type: TEXT })]);
  const shelf = byName([widget('Shelf', [made('store', 'family:Store')]), makeStore], 'Shelf');
  assert.equal(shelf.example?.code, '<Shelf store={makeStore()} />');
});

test('example: a maker whose first parameter is no plain object is passed its value by its kind', () => {
  const paths = prop('paths', { optional: false, type: typeFacts({ kinds: ['array'] }) });
  const makePaths = maker('makePaths', 'family:Grove', [], { argument: paths });
  const orchard = byName(
    [widget('Orchard', [made('grove', 'family:Grove')]), makePaths],
    'Orchard',
  );
  assert.equal(orchard.example?.code, '<Orchard grove={makePaths([])} />');
  assert.deepEqual(orchard.example?.imports, ['Orchard', 'makePaths']);

  const text = prop('text', { optional: false, type: TEXT });
  const makeLabel = maker('makeLabel', 'family:Label', [], { argument: text });
  const tag = byName([widget('Tag', [made('label', 'family:Label')]), makeLabel], 'Tag');
  assert.equal(tag.example?.code, '<Tag label={makeLabel("text")} />');

  // An optional argument, a rest among them, is left out.
  const parts = prop('parts', { optional: true, type: typeFacts({ kinds: ['array'] }) });
  const makeScheme = maker('makeScheme', 'family:Scheme', [], { argument: parts });
  const theme = byName([widget('Theme', [made('scheme', 'family:Scheme')]), makeScheme], 'Theme');
  assert.equal(theme.example?.code, '<Theme scheme={makeScheme()} />');

  // An argument no kind gives a value: no call.
  const odd = prop('shape', { optional: false, type: typeFacts({ kinds: ['other'] }) });
  const makeOdd = maker('makeOdd', 'family:Label', [], { argument: odd });
  assert.equal(
    byName([widget('Tag', [made('label', 'family:Label')]), makeOdd], 'Tag').example,
    null,
  );
});

test("example: a part's maker goes into its parent's whole with the part", () => {
  const kit = describeAll([
    widget('Card', [children], { members: [widget('Section', [made('bag', BAG)])] }),
    makeBag,
  ]);
  const card = kit.components.find((c) => c.name === 'Card');
  assert.equal(card?.example?.code, '<Card><CardSection bag={makeBag({ items: [] })} /></Card>');
  assert.deepEqual(card?.example?.imports, ['Card', 'CardSection', 'makeBag']);
});

test('pieces: the opening, alone and bare all call the maker; alone holds its import', () => {
  const bin = byName([widget('Bin', [children, made('bag', BAG)]), makeBag], 'Bin');
  assert.equal(bin.opening, '<Bin bag={makeBag({ items: [] })}>');
  assert.equal(bin.alone?.code, '<Bin bag={makeBag({ items: [] })}>Bin</Bin>');
  assert.deepEqual(bin.alone?.imports, ['Bin', 'makeBag']);
  assert.equal(bin.bare?.code, '<Bin bag={makeBag({ items: [] })} />');
  assert.deepEqual(bin.bare?.imports, ['Bin', 'makeBag']);
});

test('example: no maker is used for a param with no value, an optional prop or another module', () => {
  const stuck = maker('makeBag', BAG, [prop('source', { optional: false, type: OBJECT })]);
  const box = byName([widget('Box', [made('bag', BAG)]), stuck], 'Box');
  assert.equal(box.example, null);
  assert.ok(box.open.includes('example'));

  const loose = byName([widget('Box', [made('bag', BAG, true)]), makeBag], 'Box');
  assert.equal(loose.example?.code, '<Box />');
  assert.deepEqual(loose.example?.imports, ['Box']);

  const elsewhere = maker('makeBag', BAG, [ITEMS], { module: 'fixture-ui/extra' });
  assert.equal(byName([widget('Box', [made('bag', BAG)]), elsewhere], 'Box').example, null);

  // A family no maker returns: no call.
  assert.equal(byName([widget('Box', [made('bag', HANDLE)]), makeBag], 'Box').example, null);
});
