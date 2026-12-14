import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  frameCopyOps,
  frameMoveOps,
  thingLeft,
} from '../../../../../client/studio/edit/insert/frame-drop.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type {
  Structure,
  StructureEntry,
} from '../../../../../src/studio/api/edit/structure-schemas.ts';

const S = 'sections/Hero:Stack';
const entry = (id: string, hash: string): StructureEntry => ({
  id,
  file: 'src/tsx/sections/Hero.tsx',
  line: 4,
  column: 7,
  tag: 'Text',
  parent: S,
  hash,
  text: null,
  props: [],
  component: 'Text',
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
});
const structure: Structure = {
  version: 2,
  folder: '/d/hero/v2',
  etags: {},
  elements: [entry(`${S}/Text`, 'a'.repeat(16)), entry(`${S}/Text.2`, 'b'.repeat(16))],
  sections: [],
};

test('a dropped element moves to the slot with the hash the structure read', () => {
  assert.deepEqual(
    frameMoveOps([`${S}/Text.2`], { anchor: `${S}/Text`, place: 'before' }, structure),
    [
      {
        op: 'moveElement',
        id: `${S}/Text.2`,
        anchor: `${S}/Text`,
        place: 'before',
        hash: 'b'.repeat(16),
      },
    ],
  );
});

test('a dropped group keeps its document order: the first to the slot, each next after it', () => {
  const ops = frameMoveOps(
    [`${S}/Text.2`, `${S}/Text`],
    { anchor: 'sections/Plans:Stack', place: 'first' },
    structure,
  );
  assert.deepEqual(
    ops.map((op) => (op.op === 'moveElement' ? [op.id, op.anchor, op.place] : [])),
    [
      [`${S}/Text`, 'sections/Plans:Stack', 'first'],
      [`${S}/Text.2`, `${S}/Text`, 'after'],
    ],
  );
});

// Failed while a copy carried its element's code, read first and at most 20 000 characters long.
test('a drop with Alt inserts a copy of each element by its id at the slot, in document order', () => {
  const ids = [`${S}/Text.2`, `${S}/Text`];
  const copied = (anchor: string, place: 'before' | 'after' | 'first' | 'last') =>
    frameCopyOps(ids, { anchor, place }, structure);
  const stack = 'sections/Plans:Stack';
  assert.deepEqual(copied(stack, 'last'), [
    { op: 'insertElement', anchor: stack, place: 'last', of: `${S}/Text` },
    { op: 'insertElement', anchor: stack, place: 'last', of: `${S}/Text.2` },
  ]);
  // Each insert after one anchor, or first in it, lands before the one inserted before it.
  const ofs = (ops: EditOp[]) => ops.map((op) => (op.op === 'insertElement' ? op.of : null));
  assert.deepEqual(ofs(copied(`${S}/Text.2`, 'after')), [`${S}/Text.2`, `${S}/Text`]);
  assert.deepEqual(ofs(copied(stack, 'first')), [`${S}/Text.2`, `${S}/Text`]);
});

test('elements of one thing dropped beside anything not of that thing leave their thing', () => {
  const button = 'board/Card1:div/Button';
  assert.equal(thingLeft([button], `${S}/Text`), 'Card1', 'into the page');
  assert.equal(thingLeft([button], 'board/Card2:div'), 'Card1', 'into another thing');
  assert.equal(thingLeft([button], 'board/Card1:div/Text'), null, 'within its own thing');
  assert.equal(thingLeft([`${S}/Text`], 'board/Card1:div'), null, 'an element of the page');
  assert.equal(
    thingLeft([button, 'board/Card1:div/Text'], `${S}/Text`),
    'Card1',
    'all of one thing',
  );
  assert.equal(thingLeft([button, `${S}/Text`], `${S}/Text.2`), null, 'of a thing and the page');
  assert.equal(thingLeft([button, 'board/Card2:div/Text'], `${S}/Text`), null, 'of two things');
});

test('an id the structure does not know moves without a hash', () => {
  const [op] = frameMoveOps(
    ['sections/Hero:Stack/Badge'],
    { anchor: `${S}/Text`, place: 'after' },
    structure,
  );
  assert.ok(op?.op === 'moveElement');
  assert.equal('hash' in op, false);
});
