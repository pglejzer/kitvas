import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeSource } from '../../../../src/compile/app/describe-source.ts';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import { inWords } from '../../../../src/compile/domain/front/react/words.ts';
import type { ExportFacts, PropFacts, TypeRequest } from '../../../../src/compile/ports/types.ts';
import {
  exported,
  fakeSource,
  NPM_SOURCE,
  prop,
  REPO_SOURCE,
  readOf,
  typeFacts,
} from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });
const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const OBJECT = typeFacts({ kinds: ['object'] });
const children = prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE });

/** A documented component, so only the facts under test show in its description. */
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

test('inWords: capitals start words; digits stay; an all-capital word stays', () => {
  assert.equal(inWords('ListItem'), 'List item');
  assert.equal(inWords('IconButton'), 'Icon button');
  assert.equal(inWords('HTMLView'), 'HTML view');
  assert.equal(inWords('ButtonHTML'), 'Button HTML');
  assert.equal(inWords('Tab2'), 'Tab2');
  assert.equal(inWords('Tab2Panel'), 'Tab2 panel');
  assert.equal(inWords('Button'), 'Button');
  assert.equal(inWords('firstName'), 'first name');
});

test('export kinds: components, a context, hooks, others, and a value exported twice', () => {
  const kit = describeAll([
    widget('Button'),
    exported('ThemeContext', { context: true }),
    exported('useThing', { component: false, doc: 'Reads the thing. More text.' }),
    exported('useOther', { component: false }),
    exported('formatDate', { component: false }),
    exported('lowerThing'),
    exported('Action', { key: 'key:Button' }),
    widget('Badge'),
  ]);
  assert.deepEqual(
    kit.components.map((c) => c.name),
    ['Button', 'Badge'],
  );
  assert.deepEqual(kit.helpers, [
    {
      name: 'useThing',
      import: { from: 'fixture-ui', name: 'useThing' },
      kind: 'hook',
      description: 'Reads the thing.',
    },
    {
      name: 'useOther',
      import: { from: 'fixture-ui', name: 'useOther' },
      kind: 'hook',
      description: 'use other',
    },
  ]);
  assert.deepEqual(kit.skipped, [
    { name: 'ThemeContext', why: 'context' },
    { name: 'formatDate', why: 'not a component' },
    { name: 'lowerThing', why: 'not a component' },
    { name: 'Action', why: 'same as Button' },
  ]);
});

test('helpers: a name is held once, by the first module of the request, for a hook and for a maker', () => {
  const bag = prop('bag', {
    optional: false,
    type: typeFacts({ kinds: ['object'], named: 'type:Bag', family: 'family:Bag' }),
  });
  const twin = 'fixture-ui/twin';
  const kit = describeAll([
    exported('useThing', { component: false, key: 'key:first-use' }),
    exported('makeBag', { component: false, makes: 'family:Bag', key: 'key:first-make' }),
    widget('Box', [bag]),
    exported('useThing', { component: false, key: 'key:twin-use', module: twin }),
    exported('makeBag', {
      component: false,
      makes: 'family:Bag',
      key: 'key:twin-make',
      module: twin,
    }),
  ]);
  assert.deepEqual(
    kit.helpers.map((helper) => [helper.name, helper.import.from]),
    [
      ['useThing', 'fixture-ui'],
      ['makeBag', 'fixture-ui'],
    ],
  );
});

test('helpers: a maker an example uses is a function helper after the hooks; one no example uses is none', () => {
  const bag = prop('bag', {
    optional: false,
    type: typeFacts({ kinds: ['object'], named: 'type:Bag', family: 'family:Bag' }),
  });
  const kit = describeAll([
    exported('makeBag', { component: false, makes: 'family:Bag', doc: 'Makes a bag. Of items.' }),
    exported('makeTray', { component: false, makes: 'family:Tray' }),
    exported('useThing', { component: false }),
    widget('Box', [bag]),
  ]);
  assert.deepEqual(kit.helpers, [
    {
      name: 'useThing',
      import: { from: 'fixture-ui', name: 'useThing' },
      kind: 'hook',
      description: 'use thing',
    },
    {
      name: 'makeBag',
      import: { from: 'fixture-ui', name: 'makeBag' },
      kind: 'function',
      description: 'Makes a bag.',
    },
  ]);
  // The maker it calls is no longer dropped; the one nothing calls still is.
  assert.deepEqual(kit.skipped, [{ name: 'makeTray', why: 'not a component' }]);

  // A repo maker is imported by its project path, as a component is.
  const handle = prop('handle', {
    optional: false,
    type: typeFacts({ kinds: ['object'], named: 'type:Handle', family: 'family:Handle' }),
  });
  const module = 'src/ui/panel.tsx';
  const repo = describeReact(
    readOf([
      widget('Panel', [handle], { module }),
      exported('makeHandle', { component: false, makes: 'family:Handle', module }),
    ]),
    REPO_SOURCE,
  );
  assert.deepEqual(repo.helpers, [
    {
      name: 'makeHandle',
      import: { from: 'src/ui/panel', name: 'makeHandle' },
      kind: 'function',
      description: 'make handle',
    },
  ]);
  assert.deepEqual(repo.components[0]?.example?.imports, ['Panel', 'makeHandle']);
});

/** An optional prop of a named object type of this family: only the full example fills it. */
const optionalMade = (name: string, family: string) =>
  prop(name, { type: typeFacts({ kinds: ['object'], named: `type:${name}`, family }) });

test('helpers: a maker only the full example calls is a function helper and no skip', () => {
  const kit = describeAll([
    exported('makeSkin', { component: false, makes: 'family:Skin' }),
    exported('paletteOf', { component: false, makes: 'family:Palette' }),
    widget('Surface', [optionalMade('theme', 'family:Skin')]),
    widget('Chip', [optionalMade('look', 'family:Palette')]),
  ]);
  // Only `full` calls it: the example and alone do not.
  const surface = kit.components.find((c) => c.name === 'Surface');
  assert.deepEqual(surface?.example?.imports, ['Surface']);
  assert.deepEqual(surface?.full?.imports, ['Surface', 'makeSkin']);
  assert.deepEqual(
    kit.helpers.map((helper) => [helper.name, helper.kind]),
    [
      ['makeSkin', 'function'],
      ['paletteOf', 'function'],
    ],
  );
  assert.deepEqual(kit.skipped, []);
});

test('helpers: a maker two components call in their full examples is one helper', () => {
  const kit = describeAll([
    exported('makeSkin', { component: false, makes: 'family:Skin' }),
    widget('Surface', [optionalMade('theme', 'family:Skin')]),
    widget('Panel', [optionalMade('skin', 'family:Skin')]),
  ]);
  assert.deepEqual(
    kit.components.map((c) => c.full?.imports),
    [
      ['Surface', 'makeSkin'],
      ['Panel', 'makeSkin'],
    ],
  );
  assert.deepEqual(
    kit.helpers.map((helper) => [helper.name, helper.kind]),
    [['makeSkin', 'function']],
  );
  assert.deepEqual(kit.skipped, []);
});

test('helpers: a function that adds an item is a helper once, from its own package when the kit holds none', () => {
  const own = { of: '', path: ['notices', 'show'], argument: ['title'] };
  const other = { of: '', path: ['addToast'], argument: 'words' as const, from: 'other-ui' };
  // A call on a prop's value names no export.
  const onProp = { of: 'store', path: ['add'], argument: 'words' as const };
  const kit = describeAll([
    widget('Notices', [], { pushes: [own, onProp] }),
    widget('NoticeList', [], { pushes: [own] }),
    widget('Toaster', [], { pushes: [other] }),
    widget('ToastArea', [], { pushes: [other], base: true }),
    widget('Badge'),
    exported('notices', { component: false, callable: false }),
  ]);
  assert.deepEqual(kit.helpers, [
    {
      name: 'notices',
      import: { from: 'fixture-ui', name: 'notices' },
      kind: 'function',
      description: 'notices',
    },
    {
      name: 'addToast',
      import: { from: 'other-ui', name: 'addToast' },
      kind: 'function',
      description: 'add toast',
    },
  ]);
  assert.deepEqual(kit.skipped, []);
  assert.deepEqual(
    kit.components.map((c) => c.pushes),
    [[own, onProp], [own], [other], [other], undefined],
  );
  assert.deepEqual(
    kit.components.map((c) => c.base),
    [undefined, undefined, undefined, true, undefined],
  );
  const badge = kit.components.find((c) => c.name === 'Badge');
  assert.ok(badge && !('pushes' in badge) && !('base' in badge));
});

test('import: an npm export keeps its module; a repo export is its project path without the extension', () => {
  const npm = describeReact(
    readOf([widget('Button', [], { module: 'fixture-ui/forms' })]),
    NPM_SOURCE,
  );
  assert.deepEqual(npm.source, NPM_SOURCE);
  assert.deepEqual(npm.components[0]?.import, { from: 'fixture-ui/forms', name: 'Button' });

  const repo = describeReact(
    readOf([widget('Button', [], { module: 'src/ui/Button.tsx' })]),
    REPO_SOURCE,
  );
  assert.deepEqual(repo.source, REPO_SOURCE);
  assert.deepEqual(repo.components[0]?.import, { from: 'src/ui/Button', name: 'Button' });
});

test('description: the first sentence, spaces collapsed; without a doc, the name in words and open', () => {
  const documented = byName(
    [exported('ListItem', { doc: 'Draws   one\nrow. Second sentence.' })],
    'ListItem',
  );
  assert.equal(documented.description, 'Draws one row.');
  assert.ok(!documented.open.includes('description'));
  assert.equal(documented.deprecated, false);

  const bare = byName([exported('ListItem')], 'ListItem');
  assert.equal(bare.description, 'List item');
  assert.ok(bare.open.includes('description'));
});

test('deprecated: a tag on the export', () => {
  const component = byName(
    [widget('Old', [], { tags: [{ name: 'deprecated', text: 'Use New.' }] })],
    'Old',
  );
  assert.equal(component.deprecated, true);
});

test('open lists what was not read, in order', () => {
  const component = byName(
    [
      exported('Form', {
        signatures: [[prop('data', { optional: false, type: OBJECT })]],
      }),
    ],
    'Form',
  );
  assert.deepEqual(component.open, ['description', 'category', 'example']);
  assert.equal(component.example, null);
});

test('parts, by static members: a member pointing at a flat component is that component; another is Parent+Member', () => {
  const kit = describeAll([
    widget('Card', [children], {
      members: [
        widget('Section', [], { key: 'key:CardSection' }),
        widget('Footer', [prop('tone', { type: TEXT })], { doc: 'The card footer.' }),
      ],
    }),
    widget('CardSection', [], { key: 'key:CardSection' }),
    widget('Badge'),
  ]);
  assert.deepEqual(
    kit.components.map((c) => c.name),
    ['Card', 'CardFooter', 'CardSection', 'Badge'],
  );
  const card = kit.components[0];
  assert.deepEqual(card?.parts, ['CardSection', 'CardFooter']);
  const footer = kit.components[1];
  assert.deepEqual(footer?.import, { from: 'fixture-ui', name: 'Card', member: 'Footer' });
  assert.equal(footer?.description, 'The card footer.');
  assert.deepEqual(footer?.props, [{ name: 'tone', type: 'string' }]);
  assert.deepEqual(kit.components[2]?.import, { from: 'fixture-ui', name: 'CardSection' });
  assert.deepEqual(kit.skipped, []);
});

test('parts: the flat component may come before its parent', () => {
  const kit = describeAll([
    widget('ListItem', [], { key: 'key:ListItem' }),
    widget('List', [], { members: [widget('Item', [], { key: 'key:ListItem' })] }),
  ]);
  assert.deepEqual(
    kit.components.map((c) => c.name),
    ['ListItem', 'List'],
  );
  assert.deepEqual(kit.components[1]?.parts, ['ListItem']);
});

test('parts, by flat exports only: a component named for another is no part', () => {
  const kit = describeAll([widget('Tabs'), widget('TabsList'), widget('TabsTrigger')]);
  assert.deepEqual(
    kit.components.map((c) => [c.name, c.parts]),
    [
      ['Tabs', []],
      ['TabsList', []],
      ['TabsTrigger', []],
    ],
  );
});

test('parts: a member whose kit name another export holds is skipped with its reason, never a second name', () => {
  const kit = describeAll([
    widget('Menu', [], { members: [widget('Item', [], { key: 'key:MenuItemMember' })] }),
    widget('MenuItem', [], { key: 'key:MenuItemFlat' }),
  ]);
  const names = kit.components.map((c) => c.name);
  assert.deepEqual(names, ['Menu', 'MenuItem']);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(kit.components[0]?.parts, []);
  assert.deepEqual(kit.skipped, [{ name: 'MenuItem', why: 'name taken' }]);
});

test('styleProps: a declaration more than half of the components take; each one that takes any drops them and lists styleProps', () => {
  const size = prop('size', { declaration: 'shared:size', type: TEXT });
  const tone = prop('tone', { declaration: 'shared:tone', type: TEXT });
  const reactId = prop('id', {
    fromReact: true,
    declaredBy: ['HTMLAttributes'],
    declaration: 'react:id',
    type: TEXT,
  });
  const kit = describeAll([
    widget('Alpha', [size, tone, reactId]),
    widget('Beta', [size, reactId, prop('extra', { type: TEXT })]),
    widget('Gamma', [tone, reactId]),
  ]);
  assert.deepEqual(kit.styleProps, ['size', 'tone']);
  const [alpha, beta, gamma] = kit.components;
  assert.deepEqual(alpha?.styling, ['styleProps']);
  assert.deepEqual(alpha?.props, []);
  assert.deepEqual(beta?.styling, ['styleProps']);
  assert.deepEqual(
    beta?.props.map((p) => p.name),
    ['extra'],
  );
  assert.deepEqual(gamma?.styling, ['styleProps']);
  assert.deepEqual(gamma?.props, []);
});

test('styleProps: a component that takes 3 of 4 shared props drops those 3 and lists styleProps', () => {
  const shared = (name: string) => prop(name, { declaration: `shared:${name}`, type: TEXT });
  const [size, tone, space, shape] = ['size', 'tone', 'space', 'shape'].map(shared);
  assert.ok(size && tone && space && shape);
  const kit = describeAll([
    widget('Alpha', [size, tone, space, shape]),
    widget('Beta', [size, tone, space, prop('extra', { type: TEXT })]),
    widget('Gamma', [size, tone, space, shape]),
  ]);
  assert.deepEqual(kit.styleProps, ['shape', 'size', 'space', 'tone']);
  const beta = kit.components.find((c) => c.name === 'Beta');
  assert.deepEqual(
    beta?.props.map((p) => p.name),
    ['extra'],
  );
  assert.deepEqual(beta?.styling, ['styleProps']);
});

test('styleProps: never children, ref, key, className, style or the polymorphic prop', () => {
  const own = (name: string, type = TEXT) => prop(name, { declaration: `shared:${name}`, type });
  const as = own('as', typeFacts({ elementType: true, generic: true, kinds: ['callable'] }));
  const props = [
    own('size'),
    own('children', NODE),
    own('ref'),
    own('key'),
    own('className'),
    own('style', OBJECT),
    as,
  ];
  const kit = describeAll([widget('Alpha', props), widget('Beta', props), widget('Gamma', props)]);
  assert.deepEqual(kit.styleProps, ['size']);
  for (const component of kit.components) {
    assert.deepEqual(
      component.props.map((p) => p.name),
      ['children', 'ref', 'key', 'as'],
    );
    assert.deepEqual(component.styling, ['className', 'style', 'styleProps']);
  }
});

test('styleProps: a name with one declaration but other facts in each component is no shared prop', () => {
  const variant = (type: typeof TEXT) => prop('variant', { declaration: 'shared:variant', type });
  const size = prop('size', { declaration: 'shared:size', type: TEXT });
  const kit = describeAll([
    widget('Alpha', [size, variant(typeFacts({ literals: ['solid', 'outline'] }))]),
    widget('Beta', [size, variant(typeFacts({ literals: ['filled'] }))]),
    widget('Gamma', [size, variant(TEXT)]),
  ]);
  assert.deepEqual(kit.styleProps, ['size']);
  const [alpha, beta, gamma] = kit.components;
  assert.deepEqual(alpha?.props, [{ name: 'variant', type: 'enum', values: ['solid', 'outline'] }]);
  assert.deepEqual(beta?.props, [{ name: 'variant', type: 'enum', values: ['filled'] }]);
  assert.deepEqual(gamma?.props, [{ name: 'variant', type: 'string' }]);
});

test('styleProps: one declaration and the same facts are shared whatever key each reading gave the type', () => {
  const tone = (named: string) =>
    prop('tone', { declaration: 'shared:tone', type: typeFacts({ kinds: ['string'], named }) });
  const kit = describeAll([
    widget('Alpha', [tone('reading-one:Tone')]),
    widget('Beta', [tone('reading-two:Tone')]),
    widget('Gamma'),
  ]);
  assert.deepEqual(kit.styleProps, ['tone']);
  const [alpha, beta] = kit.components;
  assert.deepEqual(alpha?.props, []);
  assert.deepEqual(alpha?.styling, ['styleProps']);
  assert.deepEqual(beta?.props, []);
  assert.deepEqual(beta?.styling, ['styleProps']);
});

test('names: a member the kit cannot name is skipped, and so is a flat name an earlier module took', () => {
  const kit = describeAll([
    widget('Result', [], {
      members: [widget('IMAGE_404', [], { key: 'key:image' }), widget('Footer')],
    }),
    widget('Chip', [], { module: 'fixture-ui' }),
    widget('Chip', [], { module: 'fixture-ui/extra', key: 'key:ChipExtra' }),
  ]);
  assert.deepEqual(
    kit.components.map((c) => [c.name, c.import.from]),
    [
      ['Result', 'fixture-ui'],
      ['ResultFooter', 'fixture-ui'],
      ['Chip', 'fixture-ui'],
    ],
  );
  assert.deepEqual(kit.components[0]?.parts, ['ResultFooter']);
  assert.deepEqual(kit.skipped, [
    { name: 'Chip', why: 'name taken' },
    { name: 'ResultIMAGE_404', why: 'not a kit name' },
  ]);
});

test('styleProps: none in a kit of one component, none when too few take it', () => {
  const size = prop('size', { declaration: 'shared:size', type: TEXT });
  const single = describeAll([widget('Alpha', [size])]);
  assert.deepEqual(single.styleProps, []);
  assert.deepEqual(
    single.components[0]?.props.map((p) => p.name),
    ['size'],
  );

  const few = describeAll([widget('Alpha', [size]), widget('Beta'), widget('Gamma')]);
  assert.deepEqual(few.styleProps, []);
});

test('example: required props in props order, each by its kind', () => {
  const component = byName(
    [
      widget('IconButton', [
        prop('variant', { optional: false, type: typeFacts({ literals: ['solid', 'outline'] }) }),
        prop('size', {
          optional: false,
          type: typeFacts({ literals: ['sm', 'lg'] }),
          tags: [{ name: 'default', text: "'lg'" }],
        }),
        prop('firstName', { optional: false, type: TEXT }),
        prop('heading', { optional: false, type: NODE }),
        prop('open', { optional: false, type: typeFacts({ kinds: ['boolean'] }) }),
        prop('count', { optional: false, type: typeFacts({ kinds: ['number'] }) }),
        prop('rows', { optional: false, type: typeFacts({ kinds: ['array'] }) }),
        prop('onSave', { optional: false, type: typeFacts({ kinds: ['callable'] }) }),
        prop('hint', { type: TEXT }),
        children,
      ]),
    ],
    'IconButton',
  );
  assert.deepEqual(component.example, {
    title: 'Default',
    code: '<IconButton variant="solid" size="lg" firstName="first name" heading="heading" open={false} count={0} rows={[]} onSave={() => {}}>Icon button</IconButton>',
    imports: ['IconButton'],
  });
  assert.deepEqual(component.open, ['category']);
});

test('example: no children, self-closing; no required props, no attributes', () => {
  const bare = byName([widget('Badge')], 'Badge');
  assert.equal(bare.example?.code, '<Badge />');
  const labelled = byName([widget('Tag', [prop('label', { optional: false, type: TEXT })])], 'Tag');
  assert.equal(labelled.example?.code, '<Tag label="label" />');
});

test('example: a required prop of another kind gives null and open example', () => {
  for (const type of [OBJECT, typeFacts({ kinds: ['object', 'other'] })]) {
    const component = byName([widget('Form', [prop('data', { optional: false, type })])], 'Form');
    assert.equal(component.example, null);
    assert.deepEqual(component.open, ['category', 'example']);
  }
});

test('example: a required prop of several kinds takes the value of the first kind that has one', () => {
  const type = typeFacts({ kinds: ['number', 'string'] });
  const component = byName([widget('Form', [prop('data', { optional: false, type })])], 'Form');
  assert.equal(component.example?.code, '<Form data={0} />');
});

test('example: a parent with parts takes each part example as children, in parts order, and leaves out a null one', () => {
  const kit = describeAll([
    widget('Card', [children], {
      members: [
        widget('Footer', [prop('data', { optional: false, type: OBJECT })]),
        widget('Section', [children], { key: 'key:CardSection' }),
      ],
    }),
    widget('CardSection', [children], { key: 'key:CardSection' }),
  ]);
  const card = kit.components.find((c) => c.name === 'Card');
  assert.deepEqual(card?.parts, ['CardFooter', 'CardSection']);
  assert.equal(card?.example?.title, 'Default');
  assert.ok(card?.example?.code.startsWith('<Card>'));
  assert.ok(card?.example?.code.endsWith('</Card>'));
  assert.ok(card?.example?.code.includes('<CardSection>Card section</CardSection>'));
  assert.ok(!card?.example?.code.includes('CardFooter'));
  assert.deepEqual(card?.example?.imports, ['Card', 'CardSection']);
});

test('example: a part is never shown alone; its example is its parent whole example, with the parent imports', () => {
  const kit = describeAll([
    widget('Card', [children], {
      members: [
        widget('Footer', [prop('data', { optional: false, type: OBJECT })]),
        widget('Section', [children], { key: 'key:CardSection' }),
      ],
    }),
    widget('CardSection', [children], { key: 'key:CardSection' }),
  ]);
  const card = kit.components.find((c) => c.name === 'Card');
  assert.ok(card?.example);
  assert.deepEqual(card.example.imports, ['Card', 'CardSection']);
  for (const name of ['CardFooter', 'CardSection']) {
    const part = kit.components.find((c) => c.name === name);
    assert.deepEqual(part?.example, card.example, name);
    assert.ok(!part?.open.includes('example'), name);
  }
});

test('example: a part of a parent with no example has none either', () => {
  const kit = describeAll([
    widget('Card', [children, prop('data', { optional: false, type: OBJECT })], {
      members: [widget('Section', [children])],
    }),
  ]);
  for (const component of kit.components) {
    assert.equal(component.example, null, component.name);
    assert.ok(component.open.includes('example'), component.name);
  }
});

test('example: a required prop React declares and the description does not keep is still filled by its kind', () => {
  const value = prop('value', {
    optional: false,
    fromReact: true,
    declaredBy: ['HTMLAttributes'],
    type: TEXT,
  });
  const gauge = byName([widget('Gauge', [value])], 'Gauge');
  // A required prop is a kit prop whoever declares it; React's optional ones are left out.
  assert.deepEqual(gauge.props, [{ name: 'value', type: 'string', required: true }]);
  assert.equal(gauge.example?.code, '<Gauge value="value" />');

  const unfilled = byName(
    [widget('Meter', [{ ...value, type: OBJECT }, prop('label', { type: TEXT })])],
    'Meter',
  );
  assert.equal(unfilled.example, null);
  assert.ok(unfilled.open.includes('example'));
});

test('example: children are words for a node; required ones an element for an element, a function for a render function', () => {
  const needs = (type: typeof NODE, optional: boolean) =>
    byName([widget('Wrapper', [prop('children', { optional, type })])], 'Wrapper');
  const one = typeFacts({ element: true, kinds: ['object'] });
  const render = typeFacts({ kinds: ['callable'], returns: 'element' });

  assert.equal(needs(NODE, false).example?.code, '<Wrapper>Wrapper</Wrapper>');
  assert.equal(needs(one, false).example?.code, '<Wrapper><span /></Wrapper>');
  const required = needs(render, false);
  assert.equal(required.example?.code, '<Wrapper>{() => <span>Wrapper</span>}</Wrapper>');
  assert.ok(!required.open.includes('example'));
  for (const type of [one, render]) {
    assert.equal(needs(type, true).example?.code, '<Wrapper />');
  }
});

test('example: a component whose props take the attributes of a void element gets no children', () => {
  for (const declaredBy of ['InputHTMLAttributes', 'ImgHTMLAttributes']) {
    const component = byName(
      [
        widget('Picture', [
          prop('placeholder', { fromReact: true, declaredBy: [declaredBy], type: TEXT }),
          children,
        ]),
      ],
      'Picture',
    );
    assert.equal(component.example?.code, '<Picture />', declaredBy);
  }
});

test('two runs on the same facts are deep-equal and leave the facts as they were', () => {
  const exports = [
    widget('Card', [children, prop('size', { declaration: 'shared:size', type: TEXT })], {
      members: [widget('Footer'), widget('Section', [], { key: 'key:CardSection' })],
    }),
    widget('CardSection', [prop('size', { declaration: 'shared:size', type: TEXT })], {
      key: 'key:CardSection',
    }),
  ];
  const before = structuredClone(exports);
  assert.deepEqual(describeAll(exports), describeAll(exports));
  assert.deepEqual(exports, before);
});

test('describeSource, npm: reads the types of the modules and joins the styles and the missing', async () => {
  const source = fakeSource('fixture-ui', '2.1.0', {
    'package.json': JSON.stringify({
      dependencies: { react: '^19.0.0' },
      exports: {
        '.': { types: './index.d.ts' },
        './forms': { types: './forms.d.ts' },
        './styles.css': './styles.css',
      },
    }),
  });
  const requests: TypeRequest[] = [];
  const described = await describeSource({
    source,
    kind: 'npm',
    neighbours: [],
    read: async (request) => {
      requests.push(request);
      return readOf([widget('Button')], ['fixture-ui/forms']);
    },
  });
  assert.deepEqual(requests, [{ kind: 'npm', modules: ['fixture-ui', 'fixture-ui/forms'] }]);
  assert.deepEqual(described?.source, { type: 'npm', package: 'fixture-ui', version: '2.1.0' });
  assert.deepEqual(
    described?.components.map((c) => c.name),
    ['Button'],
  );
  assert.deepEqual(described?.styles, ['fixture-ui/styles.css']);
  assert.deepEqual(described?.missing, ['fixture-ui/forms']);
});

test('describeSource, repo: the folder is the path, the version is ignored, no styles', async () => {
  const source = fakeSource('src/ui', 'ignored', { 'Button.tsx': '', 'Button.test.tsx': '' });
  const requests: TypeRequest[] = [];
  const described = await describeSource({
    source,
    kind: 'repo',
    neighbours: [],
    read: async (request) => {
      requests.push(request);
      return readOf([widget('Button', [], { module: 'src/ui/Button.tsx' })]);
    },
  });
  assert.deepEqual(requests, [{ kind: 'repo', modules: ['src/ui/Button.tsx'] }]);
  assert.deepEqual(described?.source, { type: 'repo', path: 'src/ui' });
  assert.deepEqual(described?.styles, []);
  assert.deepEqual(described?.missing, []);
});

test('a prop whose type nothing declares is a union that says so, and is named open', () => {
  const component = byName(
    [
      widget('Count', [
        // As the reader gives them: `any` fits a string, and `unknown` with no null is an object.
        prop('value', { optional: false, type: typeFacts({ unknown: true, kinds: ['object'] }) }),
        prop('step', { type: typeFacts({ unknown: true, kinds: ['string'] }), takes: 'any' }),
        prop('label', { type: TEXT }),
      ]),
    ],
    'Count',
  );
  assert.deepEqual(component.props, [
    { name: 'value', type: 'union', required: true },
    { name: 'step', type: 'union', takes: 'any' },
    { name: 'label', type: 'string' },
  ]);
  assert.deepEqual(
    component.open.filter((name) => name.startsWith('props.')),
    ['props.value', 'props.step'],
  );
});

test('a required unknown prop React declares is kept as a union and named open', () => {
  const label = prop('aria-labelledby', {
    optional: false,
    fromReact: true,
    declaredBy: ['AriaAttributes'],
    type: typeFacts({ unknown: true }),
  });
  const component = byName([widget('Region', [label])], 'Region');
  assert.deepEqual(component.props, [{ name: 'aria-labelledby', type: 'union', required: true }]);
  assert.ok(component.open.includes('props.aria-labelledby'));
});

test('context: a component whose value React declares as a provider prop is skipped, whatever its type', () => {
  for (const type of [typeFacts({ unknown: true }), TEXT]) {
    const value = prop('value', {
      optional: false,
      fromReact: true,
      declaredBy: ['ProviderProps'],
      type,
    });
    const kit = describeAll([widget('Scope', [value, children]), widget('Badge')]);
    assert.deepEqual(
      kit.components.map((c) => c.name),
      ['Badge'],
    );
    assert.deepEqual(kit.skipped, [{ name: 'Scope', why: 'context' }]);
  }
});

test('context: a value declared in the package is no provider; a context member is skipped with its parent kept', () => {
  const own = prop('value', { optional: false, type: TEXT });
  const kit = describeAll([
    widget('Config', [], {
      members: [exported('SizeContext', { context: true }), widget('Footer')],
    }),
    widget('Field', [own]),
  ]);
  assert.deepEqual(
    kit.components.map((c) => c.name),
    ['Config', 'ConfigFooter', 'Field'],
  );
  assert.deepEqual(kit.components[0]?.parts, ['ConfigFooter']);
  assert.deepEqual(kit.skipped, [{ name: 'ConfigSizeContext', why: 'context' }]);
});

test('describeSource gives undefined for a non-React manifest and for a folder with no module, and reads no types', async () => {
  let reads = 0;
  const read = async () => {
    reads += 1;
    return readOf([]);
  };
  const manifest = fakeSource('fixture-ui', '1.0.0', {
    'package.json': JSON.stringify({ dependencies: { other: '1.0.0' }, types: './index.d.ts' }),
  });
  assert.equal(
    await describeSource({ source: manifest, kind: 'npm', read, neighbours: [] }),
    undefined,
  );
  const folder = fakeSource('src/lib', '', { 'README.md': '' });
  assert.equal(
    await describeSource({ source: folder, kind: 'repo', read, neighbours: [] }),
    undefined,
  );
  assert.equal(reads, 0);
});
