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
