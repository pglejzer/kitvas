import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts, TypeKind } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const TEXT = typeFacts({ kinds: ['string'] });
const children = prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE });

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

/** A required callback prop whose first call signature returns these kinds. */
const callback = (name: string, returns: TypeKind[]) =>
  prop(name, { optional: false, type: typeFacts({ kinds: ['callable'], returns }) });

test('example: a callback returns the value its return kind gets as a prop, else nothing', () => {
  const cases: [TypeKind[], string][] = [
    [['string'], 'on={() => "on"}'],
    [['number'], 'on={() => 0}'],
    [['boolean'], 'on={() => false}'],
    [['array'], 'on={() => []}'],
    [[], 'on={() => {}}'],
    [['object'], 'on={() => {}}'],
    [['number', 'string'], 'on={() => {}}'],
  ];
  for (const [returns, written] of cases) {
    const component = byName([widget('Picker', [callback('on', returns)])], 'Picker');
    assert.equal(component.example?.code, `<Picker ${written} />`, returns.join());
  }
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
    widget(
      'Field',
      [
        prop('placeholder', { fromReact: true, declaredBy: ['InputHTMLAttributes'], type: TEXT }),
        children,
      ],
      { members: [widget('Group', [children])] },
    ),
  ]);
  const field = kit.components.find((c) => c.name === 'Field');
  assert.equal(field?.example?.code, '<Field />');
  assert.equal(field?.example?.imports.join(), 'Field');
  const group = kit.components.find((c) => c.name === 'FieldGroup');
  assert.equal(group?.example?.code, '<FieldGroup>Field group</FieldGroup>');
});
