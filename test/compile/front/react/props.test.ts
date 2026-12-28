import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import { propType } from '../../../../src/compile/domain/front/react/props.ts';
import type { PropFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });
const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });

/** The one component of a kit made from these signatures. */
function describeOne(...signatures: PropFacts[][]) {
  const kit = describeReact(
    readOf([exported('Widget', { doc: 'A widget.', signatures })]),
    NPM_SOURCE,
  );
  const [component] = kit.components;
  assert.ok(component);
  return component;
}

test('propType: each row, in its order', () => {
  assert.deepEqual(propType(typeFacts({ elementType: true, kinds: ['callable'] })), {
    type: 'component',
  });
  assert.deepEqual(propType(NODE), { type: 'node' });
  assert.deepEqual(propType(typeFacts({ element: true, kinds: ['object'] })), {
    type: 'element',
  });
  assert.deepEqual(propType(typeFacts({ kinds: ['callable'] })), { type: 'callback' });
  assert.deepEqual(propType(typeFacts({ literals: ['sm', 'lg'] })), {
    type: 'enum',
    values: ['sm', 'lg'],
  });
  assert.deepEqual(propType(typeFacts({ kinds: ['boolean'] })), { type: 'boolean' });
  assert.deepEqual(propType(typeFacts({ kinds: ['number'] })), { type: 'number' });
  assert.deepEqual(propType(TEXT), { type: 'string' });
  assert.deepEqual(propType(typeFacts({ kinds: ['array'] })), { type: 'array' });
  assert.deepEqual(propType(typeFacts({ kinds: ['object'] })), { type: 'object' });
});

test('propType: literals beside only string and number kinds are an open enum', () => {
  assert.deepEqual(propType(typeFacts({ literals: ['sm', 'lg'], kinds: ['string'] })), {
    type: 'enum',
    values: ['sm', 'lg'],
    open: true,
  });
  assert.deepEqual(propType(typeFacts({ literals: ['sm', 'lg'], kinds: ['number', 'string'] })), {
    type: 'enum',
    values: ['sm', 'lg'],
    open: true,
  });
});

test('propType: literals beside a boolean, an array, an object or a callable are a union', () => {
  assert.deepEqual(propType(typeFacts({ literals: ['a'], kinds: ['boolean'] })), {
    type: 'union',
  });
  assert.deepEqual(propType(typeFacts({ literals: ['a'], kinds: ['array'] })), { type: 'union' });
  assert.deepEqual(propType(typeFacts({ literals: ['a'], kinds: ['object'] })), {
    type: 'union',
  });
  assert.deepEqual(propType(typeFacts({ literals: ['a'], kinds: ['callable'] })), {
    type: 'union',
  });
});

test('propType: no literals and one kind is that kind; several kinds are a union', () => {
  assert.deepEqual(propType(typeFacts({ kinds: ['other'] })), { type: 'union' });
  assert.deepEqual(propType(typeFacts({ kinds: ['array', 'number'] })), { type: 'union' });
  assert.deepEqual(propType(typeFacts({ kinds: ['boolean', 'number'] })), { type: 'union' });
  assert.deepEqual(propType(typeFacts({ kinds: ['number', 'string'] })), { type: 'union' });
  assert.deepEqual(propType(typeFacts({ generic: true })), { type: 'union' });
  assert.deepEqual(propType(typeFacts()), { type: 'union' });
});

test('propType: a node or a function that returns one is a union, never a node', () => {
  assert.deepEqual(
    propType(typeFacts({ kinds: ['boolean', 'callable', 'number', 'string'], node: false })),
    { type: 'union' },
  );
});

test('propType: a component type beside literals is a component', () => {
  assert.deepEqual(
    propType(typeFacts({ literals: ['div', 'span'], kinds: ['callable'], elementType: true })),
    { type: 'component' },
  );
});

test('propType: literals beside a number kind alone are an open enum', () => {
  assert.deepEqual(propType(typeFacts({ literals: ['sm'], kinds: ['number'] })), {
    type: 'enum',
    values: ['sm'],
    open: true,
  });
});

test('props come from the last signature; the fields read from the facts', () => {
  const component = describeOne(
    [prop('legacy', { type: TEXT })],
    [
      prop('tone', {
        optional: false,
        type: typeFacts({ literals: ['calm', 'loud'] }),
        doc: 'Sets   the\ntone. Not this.',
        tags: [{ name: 'default', text: "'calm'" }],
      }),
      prop('old', { type: TEXT, tags: [{ name: 'deprecated', text: 'Use tone.' }] }),
    ],
  );
  assert.deepEqual(component.props, [
    {
      name: 'tone',
      type: 'enum',
      values: ['calm', 'loud'],
      required: true,
      default: 'calm',
      description: 'Sets the tone.',
    },
    { name: 'old', type: 'string', deprecated: true },
  ]);
});

test('a prop whose kind does not say what it takes tells it as its types do', () => {
  const told = (type: PropFacts['type']) =>
    describeOne([prop('x', { type, takes: 'the type' })]).props[0]?.takes;
  assert.equal(told(typeFacts({ kinds: ['callable'] })), 'the type');
  assert.equal(told(typeFacts({ kinds: ['number', 'string'] })), 'the type');
  assert.equal(told(typeFacts({ literals: ['sm'], kinds: ['number'] })), 'the type');
  assert.equal(told(typeFacts({ literals: ['sm', 'lg'] })), undefined);
  assert.equal(told(TEXT), undefined);
  assert.equal(told(typeFacts({ kinds: ['object'], unknown: true })), 'the type');
});

test('@description says a prop whose doc comment holds no other text', () => {
  const tags = [{ name: 'description', text: 'Size of  the\nbutton. Not this.' }];
  const said = (doc: string) =>
    describeOne([prop('size', { type: TEXT, doc, tags })]).props[0]?.description;
  assert.equal(said(''), 'Size of the button.');
  assert.equal(said('How large it is.'), 'How large it is.');
});

test('@default: a quoted text, true and false, a number; anything else is none', () => {
  const defaults = (text: string, type = TEXT) =>
    describeOne([prop('x', { type, tags: [{ name: 'default', text }] })]).props[0]?.default;
  assert.equal(defaults('"quiet"'), 'quiet');
  assert.equal(defaults("'quiet'"), 'quiet');
  assert.equal(defaults('true', typeFacts({ kinds: ['boolean'] })), true);
  assert.equal(defaults('false', typeFacts({ kinds: ['boolean'] })), false);
  assert.equal(defaults('3', typeFacts({ kinds: ['number'] })), 3);
  assert.equal(defaults('0.5', typeFacts({ kinds: ['number'] })), 0.5);
  assert.equal(defaults('someName'), undefined);
  assert.equal(defaults(''), undefined);
});

test('@default: one a closed enum does not take is dropped; an open enum keeps it', () => {
  const shape = typeFacts({ literals: ['rounded', 'circular'] });
  const defaults = (text: string, type = shape) =>
    describeOne([prop('x', { type, tags: [{ name: 'default', text }] })]).props[0]?.default;
  assert.equal(defaults('round'), undefined);
  assert.equal(defaults("'rounded'"), 'rounded');
  assert.equal(defaults("'round'"), undefined);
  const open = typeFacts({ literals: ['rounded', 'circular'], kinds: ['string'] });
  assert.equal(defaults("'round'", open), 'round');
});

test('@default: false beside literals is the off state, no default', () => {
  const defaults = (text: string, type: PropFacts['type']) =>
    describeOne([prop('x', { type, tags: [{ name: 'default', text }] })]).props[0]?.default;
  assert.equal(defaults('false', typeFacts({ literals: ['start', 'end'] })), undefined);
  assert.equal(
    defaults('false', typeFacts({ literals: ['start', 'end'], kinds: ['string'] })),
    undefined,
  );
  assert.equal(defaults('false', typeFacts({ kinds: ['boolean'] })), false);
});

test('inherited, a button shape: only children and the button keep-list stay; className and style go to styling', () => {
  const component = describeOne([
    prop('tone', { type: TEXT }),
    prop('className', { fromReact: true, declaredBy: ['HTMLAttributes'], type: TEXT }),
    prop('style', {
      fromReact: true,
      declaredBy: ['HTMLAttributes'],
      type: typeFacts({ kinds: ['object'] }),
    }),
    prop('id', { fromReact: true, declaredBy: ['HTMLAttributes'], type: TEXT }),
    prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE }),
    prop('onClick', {
      fromReact: true,
      declaredBy: ['DOMAttributes'],
      type: typeFacts({ kinds: ['callable'] }),
    }),
    prop('onFocus', {
      fromReact: true,
      declaredBy: ['DOMAttributes'],
      type: typeFacts({ kinds: ['callable'] }),
    }),
    prop('disabled', {
      fromReact: true,
      declaredBy: ['ButtonHTMLAttributes'],
      type: typeFacts({ kinds: ['boolean'] }),
    }),
    prop('type', {
      fromReact: true,
      declaredBy: ['ButtonHTMLAttributes'],
      type: typeFacts({ literals: ['button', 'submit'] }),
    }),
    prop('form', { fromReact: true, declaredBy: ['ButtonHTMLAttributes'], type: TEXT }),
  ]);
  assert.deepEqual(
    component.props.map((p) => p.name),
    ['tone', 'children', 'onClick', 'disabled', 'type'],
  );
  assert.deepEqual(component.styling, ['className', 'style']);
  assert.deepEqual(component.host, { tags: ['button'], role: null });
  assert.deepEqual(component.controls, []);
});

test('inherited, a field shape: the field keep-list stays, the rest of the attributes go', () => {
  const field = (name: string, type = TEXT) =>
    prop(name, { fromReact: true, declaredBy: ['InputHTMLAttributes'], type });
  const component = describeOne([
    field('name'),
    field('autoComplete'),
    field('inputMode'),
    field('required', typeFacts({ kinds: ['boolean'] })),
    field('placeholder'),
    field('disabled', typeFacts({ kinds: ['boolean'] })),
    field('maxLength', typeFacts({ kinds: ['number'] })),
    field('onClick', typeFacts({ kinds: ['callable'] })),
    prop('onFocus', {
      fromReact: true,
      declaredBy: ['DOMAttributes'],
      type: typeFacts({ kinds: ['callable'] }),
    }),
    prop('className', { fromReact: true, declaredBy: ['HTMLAttributes'], type: TEXT }),
  ]);
  assert.deepEqual(
    component.props.map((p) => p.name),
    ['name', 'autoComplete', 'inputMode', 'required', 'placeholder', 'disabled'],
  );
  assert.deepEqual(component.styling, ['className']);
  assert.deepEqual(component.host, { tags: [], role: null });
  assert.deepEqual(component.controls, ['input']);
});

test('inherited, a shape with no button or field attributes keeps only children', () => {
  const component = describeOne([
    prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE }),
    prop('onClick', {
      fromReact: true,
      declaredBy: ['DOMAttributes'],
      type: typeFacts({ kinds: ['callable'] }),
    }),
    prop('disabled', {
      fromReact: true,
      declaredBy: ['HTMLAttributes'],
      type: typeFacts({ kinds: ['boolean'] }),
    }),
  ]);
  assert.deepEqual(
    component.props.map((p) => p.name),
    ['children'],
  );
});

test('an optional own className or style is styling too, never a prop', () => {
  const component = describeOne([
    prop('className', { type: TEXT }),
    prop('style', { type: typeFacts({ kinds: ['object'] }) }),
  ]);
  assert.deepEqual(component.props, []);
  assert.deepEqual(component.styling, ['className', 'style']);
});

test('host: each attribute type gives its tag or control; with none, category is open', () => {
  const hostOf = (declaredBy: string) =>
    describeOne([prop('x', { fromReact: true, declaredBy: [declaredBy], type: TEXT })]);
  assert.deepEqual(hostOf('AnchorHTMLAttributes').host, { tags: ['a'], role: null });
  assert.deepEqual(hostOf('ProgressHTMLAttributes').host, { tags: ['progress'], role: null });
  assert.deepEqual(hostOf('SelectHTMLAttributes').controls, ['select']);
  assert.deepEqual(hostOf('TextareaHTMLAttributes').controls, ['textarea']);
  assert.deepEqual(hostOf('InputHTMLAttributes').controls, ['input']);
  assert.ok(!hostOf('ButtonHTMLAttributes').open.includes('category'));
  assert.ok(hostOf('HTMLAttributes').open.includes('category'));
  assert.ok(describeOne([prop('tone', { type: TEXT })]).open.includes('category'));
});

test('state pair: value, defaultValue and a change handler, kept even when React declares them', () => {
  const component = describeOne([
    prop('value', { fromReact: true, declaredBy: ['InputHTMLAttributes'], type: TEXT }),
    prop('defaultValue', { fromReact: true, declaredBy: ['InputHTMLAttributes'], type: TEXT }),
    prop('onChange', {
      fromReact: true,
      declaredBy: ['DOMAttributes'],
      type: typeFacts({ kinds: ['callable'] }),
    }),
  ]);
  assert.deepEqual(component.pairs, [
    { value: 'value', default: 'defaultValue', onChange: 'onChange' },
  ]);
  assert.deepEqual(
    component.props.map((p) => p.name),
    ['value', 'defaultValue', 'onChange'],
  );
});

test('state pair: checked takes onChange; another prop takes onXChange; defaultX may be absent', () => {
  const flag = typeFacts({ kinds: ['boolean'] });
  const call = typeFacts({ kinds: ['callable'] });
  const checked = describeOne([
    prop('checked', { type: flag }),
    prop('defaultChecked', { type: flag }),
    prop('onChange', { type: call }),
  ]);
  assert.deepEqual(checked.pairs, [
    { value: 'checked', default: 'defaultChecked', onChange: 'onChange' },
  ]);

  const open = describeOne([prop('open', { type: flag }), prop('onOpenChange', { type: call })]);
  assert.deepEqual(open.pairs, [{ value: 'open', onChange: 'onOpenChange' }]);
});

test('state pair: a prop with the event that updates it, before a plain onChange', () => {
  const flag = typeFacts({ kinds: ['boolean'] });
  const call = typeFacts({ kinds: ['callable'] });
  const sheet = describeOne([
    prop('modelValue', { type: flag }),
    prop('onUpdateModelValue', { type: call }),
  ]);
  assert.deepEqual(sheet.pairs, [{ value: 'modelValue', onChange: 'onUpdateModelValue' }]);

  const field = describeOne([
    prop('value', { type: TEXT }),
    prop('onChange', { type: call }),
    prop('onUpdateValue', { type: call }),
  ]);
  assert.deepEqual(field.pairs, [{ value: 'value', onChange: 'onUpdateValue' }]);
});

test('state pair: a defaultX with no change handler is no pair, and a plain onChange pairs with no other prop', () => {
  const count = typeFacts({ kinds: ['number'] });
  const none = describeOne([
    prop('count', { type: count }),
    prop('defaultCount', { type: count }),
    prop('onChange', { type: typeFacts({ kinds: ['callable'] }) }),
  ]);
  assert.deepEqual(none.pairs, []);
  assert.deepEqual(
    none.props.map((p) => p.name),
    ['count', 'defaultCount', 'onChange'],
  );
});

test('polymorphic.prop: a generic element-type prop of a signature that is not the last joins props as optional', () => {
  const component = describeOne(
    [
      prop('as', { optional: false, type: typeFacts({ elementType: true, generic: true }) }),
      prop('tone', { type: TEXT }),
    ],
    [prop('tone', { type: TEXT })],
  );
  assert.deepEqual(component.polymorphic, { prop: 'as' });
  assert.deepEqual(
    component.props.find((p) => p.name === 'as'),
    { name: 'as', type: 'component' },
  );
  assert.deepEqual(component.props.filter((p) => p.name === 'tone').length, 1);
});

test('polymorphic: an element-type prop that is not generic is no polymorphic prop', () => {
  const component = describeOne([prop('icon', { type: typeFacts({ elementType: true }) })]);
  assert.equal(component.polymorphic, undefined);
});

test('polymorphic.child: the first boolean prop in name order, when children take an element and no node', () => {
  const flag = typeFacts({ kinds: ['boolean'] });
  const component = describeOne([
    prop('dense', { type: flag }),
    prop('asChild', { type: flag }),
    prop('children', { type: typeFacts({ element: true }) }),
  ]);
  assert.deepEqual(component.polymorphic, { child: 'asChild' });
});

test('polymorphic: both together, and none when children take any node', () => {
  const flag = typeFacts({ kinds: ['boolean'] });
  const both = describeOne([
    prop('as', { type: typeFacts({ elementType: true, generic: true }) }),
    prop('asChild', { type: flag }),
    prop('children', { type: typeFacts({ element: true }) }),
  ]);
  assert.deepEqual(both.polymorphic, { prop: 'as', child: 'asChild' });

  const none = describeOne([prop('asChild', { type: flag }), prop('children', { type: NODE })]);
  assert.equal(none.polymorphic, undefined);
});
