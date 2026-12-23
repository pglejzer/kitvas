// `insideEach`: a piece of code as the last child of each element of a name, and what closes a
// wrapper. Names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  insideEach,
  wrappersOf,
} from '../../../../../src/compile/domain/front/react/trial/chains.ts';
import { unit } from '../../../fixtures/react-trial.ts';

const LEAF = '<Leaf />';

test('insideEach: one result for each element of the names, in the order they stand, the code its last child', () => {
  assert.deepEqual(
    insideEach('<Tray><Lid>Lid</Lid><Box>Box</Box></Tray>', new Set(['Tray', 'Box']), LEAF),
    [
      '<Tray><Lid>Lid</Lid><Box>Box</Box><Leaf /></Tray>',
      '<Tray><Lid>Lid</Lid><Box>Box<Leaf /></Box></Tray>',
    ],
  );
  assert.deepEqual(insideEach('<Tray><Lid>Lid</Lid></Tray>', new Set(['Box']), LEAF), []);
});

test('insideEach: an element inside one of its own name closes first', () => {
  assert.deepEqual(insideEach('<Fold>a<Fold>b</Fold>c</Fold>', new Set(['Fold']), LEAF), [
    '<Fold>a<Fold>b</Fold>c<Leaf /></Fold>',
    '<Fold>a<Fold>b<Leaf /></Fold>c</Fold>',
  ]);
});

test('insideEach: an element with no closing tag gives none, whatever its attributes hold', () => {
  assert.deepEqual(
    insideEach(
      '<Row><Cell onPick={() => {}} label="a > b" /><Cell>x</Cell></Row>',
      new Set(['Cell']),
      LEAF,
    ),
    ['<Row><Cell onPick={() => {}} label="a > b" /><Cell>x<Leaf /></Cell></Row>'],
  );
  assert.deepEqual(insideEach('<Cell icon={<Cell>x</Cell>} />', new Set(['Cell']), LEAF), [
    '<Cell icon={<Cell>x<Leaf /></Cell>} />',
  ]);
});

test('insideEach: a longer name that starts with one of the names is another element', () => {
  assert.deepEqual(insideEach('<Tabs><Tab>x</Tab></Tabs>', new Set(['Tab']), LEAF), [
    '<Tabs><Tab>x<Leaf /></Tab></Tabs>',
  ]);
});

test('insideEach: in an element whose child is a function, the code goes into what the function returns', () => {
  assert.deepEqual(
    insideEach('<Feed>{() => <><Post>x</Post></>}</Feed>', new Set(['Feed']), LEAF),
    ['<Feed>{() => <><Post>x</Post><Leaf /></>}</Feed>'],
  );
});

test('wrappersOf: a wrapper of nodes opens and closes as an element, one of a render function around the function too', () => {
  const pane = unit('Pane', { props: [{ name: 'children', type: 'node' }] });
  const feed = unit('Feed', {
    props: [{ name: 'children', type: 'callback', required: true }],
    opening: '<Feed items={[]}>',
  });
  assert.deepEqual(wrappersOf([pane, feed]), [
    { name: 'Pane', opening: '<Pane>', closing: '</Pane>', imports: ['Pane'] },
    {
      name: 'Feed',
      opening: '<Feed items={[]}>{() => <>',
      closing: '</>}</Feed>',
      imports: ['Feed'],
    },
  ]);
});
