import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientInverse, joinSteps } from '../../../../../client/studio/edit/history/steps.ts';
import type { Gesture } from '../../../../../client/studio/edit/store.ts';
import {
  type EditOp,
  type SimpleOp,
  inverseAll as serverAll,
} from '../../../../../src/edit/index.ts';

const id = 'sections/Pricing:section/Stack/Card.2';
const CARD = 'sections/Pricing:section/Stack/Card';
const move: EditOp = { op: 'moveElement', id, anchor: CARD, place: 'before' };
const hunk = (find: string, replace: string): EditOp => ({
  op: 'patch',
  file: 'src/tsx/sections/Pricing.tsx',
  hunks: [{ find, replace }],
});
const text = (value: string, before: string): SimpleOp => ({ op: 'setText', id, value, before });

const samples: SimpleOp[] = [
  {
    op: 'setProp',
    id,
    name: 'variant',
    value: { kind: 'string', value: 'outline' },
    before: { kind: 'string', value: 'solid' },
    after: null,
  },
  {
    op: 'setProp',
    id,
    name: 'size',
    value: { kind: 'string', value: 'sm' },
    before: null,
    after: 'variant',
  },
  {
    op: 'removeProp',
    id,
    name: 'disabled',
    before: { kind: 'boolean', value: true },
    after: 'size',
  },
  text('Start free', "Don't wait"),
  {
    op: 'setStyle',
    id,
    className: 'card',
    property: 'gap',
    value: { token: '--kit-space-md' },
    before: { raw: '13px' },
    newRule: false,
  },
  {
    op: 'setStyle',
    id,
    className: 'card',
    property: 'padding',
    value: { raw: '13px' },
    before: null,
    newRule: true,
  },
  {
    op: 'removeStyle',
    id,
    className: 'card',
    property: 'color',
    before: { token: '--kit-color-ink' },
    dropRule: false,
  },
  { op: 'addClass', id, className: 'pricing-card' },
  { op: 'removeClass', id, className: 'pricing-card' },
];

test('the client makes no inverse for a gesture with a structural op', () => {
  assert.deepEqual(clientInverse(samples), serverAll(samples));
  assert.equal(clientInverse([samples[0] ?? move, move]), null);
});

test('a joined step keeps each request as a part and undoes the later one first', () => {
  const first: Gesture = { ops: [move], label: 'Move', undoOps: [hunk('b', 'a')] };
  const second: Gesture = { ops: [text('B', 'A')], label: 'Lay out', undoOps: [hunk('B', 'A')] };
  const joined = joinSteps(first, second);
  assert.deepEqual(joined, {
    ops: [move, text('B', 'A')],
    label: 'Lay out',
    parts: [[move], [text('B', 'A')]],
    undoOps: [hunk('B', 'A'), hunk('b', 'a')],
  });
  // One more request: three parts, undone from the last.
  const third = joinSteps(joined, { ops: [text('C', 'B')], label: 'Lay out' });
  assert.deepEqual(third.parts, [[move], [text('B', 'A')], [text('C', 'B')]]);
  assert.deepEqual(third.undoOps, [text('B', 'C'), hunk('B', 'A'), hunk('b', 'a')]);
});

test('a joined step has no inverse when one of its requests has none', () => {
  const moved: Gesture = { ops: [move], label: 'Move' };
  const joined = joinSteps(moved, { ops: [text('B', 'A')], label: 'Set' });
  assert.equal(joined.undoOps, undefined);
  assert.equal(clientInverse(joined.ops), null);
});

test('a joined step renames from the ids before the first request to those after the second', () => {
  const step = (renames: Record<string, string>): Gesture => ({
    ops: [move],
    label: 'Move',
    undoOps: [hunk('b', 'a')],
    renames,
  });
  // `b` in the second is the element the first named `b`, which was `a` before.
  const joined = joinSteps(step({ a: 'b' }), step({ b: 'c', d: 'e' }));
  assert.deepEqual(joined.renames, { a: 'c', d: 'e' });
  assert.equal(joinSteps(step({}), step({})).renames, undefined);
});
