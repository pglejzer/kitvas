import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const LEAF = prop('children', { optional: false, fromReact: true, type: NODE });

/** Required children that are not a node: `kinds` say a list, `elements` what the type names. */
function needs(elements: string[][], kinds: TypeFacts['kinds'] = ['array']): PropFacts {
  return prop('children', {
    optional: false,
    type: typeFacts({ kinds, takesElement: true, elements }),
  });
}

function widget(name: string, children: PropFacts, family: string[] = []): ExportFacts {
  return exported(name, {
    doc: `The ${name}.`,
    signatures: [[children]],
    propsFamilies: family,
  });
}

function exampleOf(exports: ExportFacts[], name: string) {
  const found = describeReact(readOf(exports), NPM_SOURCE).components.find((c) => c.name === name);
  assert.ok(found, `component ${name}`);
  assert.ok(found.example, `example of ${name}`);
  return found.example;
}

test('a list that takes the elements of a kit component is written with two of them', () => {
  const example = exampleOf(
    [widget('Bar', needs([['fam:Chip']])), widget('Chip', LEAF, ['fam:Chip'])],
    'Bar',
  );
  assert.equal(example.code, '<Bar><Chip>Chip</Chip><Chip>Chip</Chip></Bar>');
  assert.deepEqual([...example.imports].sort(), ['Bar', 'Chip']);
});

test('a tuple over two levels, one part a derived props type, holds one of each, filled', () => {
  const exports = [
    widget('Grid', needs([['fam:Head', 'fam:Body']])),
    widget('Head', needs([['fam:Col']]), ['fam:Head']),
    widget('Body', needs([['fam:Cell']]), ['fam:Body']),
    // Its props type extends the one the element names.
    widget('Col', LEAF, ['fam:ColWide', 'fam:Col']),
    widget('Cell', LEAF, ['fam:Cell']),
  ];
  const grid = exampleOf(exports, 'Grid');
  assert.equal(
    grid.code,
    '<Grid><Head><Col>Col</Col><Col>Col</Col></Head><Body><Cell>Cell</Cell><Cell>Cell</Cell></Body></Grid>',
  );
  assert.deepEqual([...grid.imports].sort(), ['Body', 'Cell', 'Col', 'Grid', 'Head']);
  // The part's own example is the filled one, not `<span />`.
  assert.equal(exampleOf(exports, 'Head').code, '<Head><Col>Col</Col><Col>Col</Col></Head>');
});

test('of several alternatives, the component that needs no element wins', () => {
  const exports = [
    widget('Menu', needs([['fam:Group'], ['fam:Chip']])),
    widget('Group', needs([['fam:Chip']]), ['fam:Group']),
    widget('Chip', LEAF, ['fam:Chip']),
  ];
  assert.equal(exampleOf(exports, 'Menu').code, '<Menu><Chip>Chip</Chip><Chip>Chip</Chip></Menu>');
});

test('an element that names nothing stays one span, a list two', () => {
  const exports = [
    widget(
      'Plain',
      prop('children', {
        optional: false,
        type: typeFacts({ element: true, takesElement: true }),
      }),
    ),
    widget('Listed', needs([])),
  ];
  assert.equal(exampleOf(exports, 'Plain').code, '<Plain><span /></Plain>');
  assert.equal(exampleOf(exports, 'Listed').code, '<Listed><span /><span /></Listed>');
});

test('a family no component has leaves the span', () => {
  const exports = [widget('Bar', needs([['fam:Gone']])), widget('Chip', LEAF, ['fam:Chip'])];
  assert.equal(exampleOf(exports, 'Bar').code, '<Bar><span /><span /></Bar>');
});

test('children that are a node keep their words, whatever the type also names', () => {
  const exports = [
    widget(
      'Column',
      prop('children', {
        optional: false,
        type: typeFacts({ ...NODE, elements: [['fam:Chip']] }),
      }),
    ),
    widget('Chip', LEAF, ['fam:Chip']),
  ];
  assert.equal(exampleOf(exports, 'Column').code, '<Column>Column</Column>');
});

test('components that need each other end in a span, with no loop', () => {
  const exports = [
    widget('Left', needs([['fam:Right']]), ['fam:Left']),
    widget('Right', needs([['fam:Left']]), ['fam:Right']),
  ];
  assert.match(exampleOf(exports, 'Left').code, /<span \/>/);
  assert.match(exampleOf(exports, 'Right').code, /<span \/>/);
});
