import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const TEXT = typeFacts({ kinds: ['string'] });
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

test('example: a callback returns null for a node, an element for an element, the value of its first return kind that has one, else nothing', () => {
  const cases: [TypeFacts['returns'], string][] = [
    ['node', 'on={() => null}'],
    ['element', 'on={() => <span />}'],
    [['string'], 'on={() => "on"}'],
    [['number'], 'on={() => 0}'],
    [['boolean'], 'on={() => false}'],
    [['array'], 'on={() => []}'],
    [[], 'on={() => {}}'],
    [['object'], 'on={() => {}}'],
    [['number', 'string'], 'on={() => 0}'],
    [['boolean', 'number'], 'on={() => false}'],
    [['object', 'string'], 'on={() => "on"}'],
  ];
  for (const [returns, written] of cases) {
    const component = byName([widget('Picker', [callback('on', returns)])], 'Picker');
    assert.equal(component.example?.code, `<Picker ${written} />`, String(returns));
  }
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

test('example: every required prop is listed and written, styling names too; one whose type says nothing as undefined', () => {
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
  assert.equal(snippet.example?.code, '<Snippet className={undefined} value={undefined} />');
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

test('example: a children that is only an element still holds no element of its own', () => {
  const chip = kept('Chip', typeFacts({ element: true }));
  assert.equal(chip.opening, null);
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
  const render = typeFacts({ kinds: ['callable'] });
  for (const optional of [true, false]) {
    const kit = describeAll([
      widget('Grid', [prop('children', { optional, type: render })], {
        members: [widget('Cell', [children])],
      }),
    ]);
    const grid = kit.components.find((c) => c.name === 'Grid');
    const cell = kit.components.find((c) => c.name === 'GridCell');
    assert.deepEqual(grid?.parts, ['GridCell']);
    assert.equal(grid?.example?.code ?? null, optional ? '<Grid />' : null);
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

test('a parent whose children is deprecated nests no part and writes no words', () => {
  const stale = prop('children', { type: NODE, tags: deprecated });
  const kit = describeAll([
    widget('Deck', [stale], {
      members: [widget('Card', [children], { tags: deprecated })],
    }),
  ]);
  const deck = kit.components.find((c) => c.name === 'Deck');
  assert.equal(deck?.example?.code, '<Deck />');
  assert.deepEqual(deck?.example?.imports, ['Deck']);
  assert.equal(deck?.opening, null);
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
