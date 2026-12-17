import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_FILE, MAX_SOURCE } from '../../../src/edit/domain/op-limits.ts';
import {
  EditOpSchema,
  fileOfId,
  inverse,
  inverseAll,
  type SimpleOp,
  styleText,
  targetOf,
} from '../../../src/edit/index.ts';
import { MAX_EXPRESSION, MAX_READS, MAX_RECORDS } from '../../../src/shared/index.ts';

const id = 'sections/Pricing:section/Stack/Card.2';

const ops: SimpleOp[] = [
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
  { op: 'setText', id, value: 'Start free', before: "Don't wait" },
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

const at = (index: number): SimpleOp => {
  const op = ops[index];
  if (!op) throw new Error(`no op ${index}`);
  return op;
};

test('every op passes its schema, and so does its inverse', () => {
  for (const op of ops) {
    assert.deepEqual(EditOpSchema.parse(op), op);
    EditOpSchema.parse(inverse(op));
  }
});

test('the inverse of the inverse is the op itself', () => {
  for (const op of ops) assert.deepEqual(inverse(inverse(op)), op);
});

test('adding is undone by removing, with the place kept for the redo', () => {
  assert.deepEqual(inverse(at(1)), {
    op: 'removeProp',
    id,
    name: 'size',
    before: { kind: 'string', value: 'sm' },
    after: 'variant',
  });
  const created = inverse(at(5));
  assert.equal(created.op === 'removeStyle' && created.dropRule, true);
});

test('a gesture is undone in reverse order', () => {
  const undone = inverseAll([at(7), at(5)]);
  assert.deepEqual(
    undone.map((op) => op.op),
    ['removeStyle', 'removeClass'],
  );
});

test('the schema refuses what kitvas never writes', () => {
  for (const name of ['className', 'key', 'ref', 'style', '1x']) {
    assert.equal(EditOpSchema.safeParse({ ...at(0), name }).success, false, name);
  }
  for (const raw of ['red; color: blue', '1px }', 'a /* b', '']) {
    assert.equal(EditOpSchema.safeParse({ ...at(4), value: { raw } }).success, false, raw);
  }
  assert.equal(
    EditOpSchema.safeParse({ ...at(4), value: { token: '--brand-ink' } }).success,
    false,
  );
  assert.equal(EditOpSchema.safeParse({ ...at(0), id: 'no-colon' }).success, false);
});

test("the reads of a carried element's ancestors ride on a move and on a copy, within the reads' limit", () => {
  const read = { id: 'sections/Rack:Shelf', slot: 'size', value: 'small' };
  const into = { anchor: 'board/Badge1:div', place: 'first' } as const;
  const move = { op: 'moveElement', id: 'sections/Rack:Shelf/Badge', ...into, around: [read] };
  const copy = {
    op: 'insertElement',
    ...into,
    source: '<Badge label="New" />',
    from: 'src/tsx/sections/Rack.tsx',
    around: [read],
  };
  for (const op of [move, copy]) {
    assert.deepEqual(EditOpSchema.parse(op), op);
    const many = { ...op, around: Array.from({ length: MAX_READS + 1 }, () => read) };
    assert.equal(EditOpSchema.safeParse(many).success, false, op.op);
    const unnamed = { ...op, around: [{ ...read, id: 'no-colon' }] };
    assert.equal(EditOpSchema.safeParse(unnamed).success, false, op.op);
  }
});

// Failed while Put back held at most 400 literals of 2000 characters, and no spread.
test("Put back's restore holds what a carry records: a spread's slot, a long expression, more than the frame reads", () => {
  const recorded = { element: 0, slot: 'size', expression: '{p.size}', value: 24 };
  const back = (restore: unknown[]) => ({
    op: 'replaceElement',
    id: 'sections/roster/Row:li/Badge',
    source: '<Badge size={24} />',
    restore,
  });
  const spread = { ...recorded, slot: '...0', expression: '{...p}', value: { fields: {} } };
  const long = { ...recorded, expression: `{${'x'.repeat(3000)}}` };
  const many = Array.from({ length: MAX_READS + 1 }, () => recorded);
  for (const restore of [[spread], [long], many]) {
    const op = back(restore);
    assert.deepEqual(EditOpSchema.parse(op), op);
  }
  for (const restore of [
    [{ ...spread, slot: '...abc' }],
    [{ ...recorded, expression: 'x'.repeat(MAX_EXPRESSION + 1) }],
    Array.from({ length: MAX_RECORDS + 1 }, () => recorded),
  ]) {
    assert.equal(EditOpSchema.safeParse(back(restore)).success, false);
  }
  // A read the frame sends names a prop or a child, never a spread.
  const move = {
    op: 'moveElement',
    id: 'sections/Rack:Shelf/Badge',
    anchor: 'board/Badge1:div',
    place: 'first',
    around: [{ id: 'sections/Rack:Shelf', slot: '...0', value: 'small' }],
  };
  assert.equal(EditOpSchema.safeParse(move).success, false);
});

// A copy is read by the server from a file, of any length: a recorded expression is a part of it.
test('an expression is as long as a file the editor writes', () => {
  assert.equal(MAX_EXPRESSION, MAX_FILE);
});

// Failed while a copy carried its element's code, at most `MAX_SOURCE` long, and named no element.
test('a copy and a Put back name the element whose code they take, with no source', () => {
  const into = { anchor: 'board/Big1:div', place: 'first' } as const;
  const of = 'sections/Rack:Shelf/ul';
  const reads = [{ id: of, slot: 'title', value: 'Rows' }];
  const copies = [
    { op: 'insertElement', ...into, of },
    { op: 'insertElement', ...into, of, detached: { reads }, path: [2] },
    { op: 'replaceElement', id: of, of: 'board/Big1:div/ul', restore: [] },
  ];
  for (const op of copies) assert.deepEqual(EditOpSchema.parse(op), op);
  // The original is the op's `of`, named once.
  const twice = { op: 'insertElement', ...into, of, detached: { of, reads } };
  assert.equal(EditOpSchema.safeParse(twice).success, false);
  const long = { op: 'insertElement', ...into, source: `<p>${'x'.repeat(MAX_SOURCE)}</p>` };
  assert.equal(EditOpSchema.safeParse(long).success, false);
});

test('files, targets and written values', () => {
  assert.equal(fileOfId(id), 'src/tsx/sections/Pricing.tsx');
  assert.equal(targetOf(at(0)), 'tsx');
  assert.equal(targetOf(at(4)), 'scss');
  assert.deepEqual(styleText({ token: '--kit-space-md' }), {
    value: 'var(--kit-space-md)',
    offKit: false,
  });
  assert.deepEqual(styleText({ raw: '13px' }), { value: '13px', offKit: true });
});
