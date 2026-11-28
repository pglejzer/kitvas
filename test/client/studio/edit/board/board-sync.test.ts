import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  diffBoard,
  thingsAfter,
  writesBoard,
} from '../../../../../client/studio/edit/board/board-sync.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { Thing } from '../../../../../src/shared/values/board.ts';

const quote: Thing = { name: 'Quote', x: 0, y: 0, box: 320, card: 1280 };
const button: Thing = { name: 'Button', x: 400, y: 10, box: 320, card: 1280 };

test('the board after addThing, placeThing and removeThing', () => {
  const ops = [
    { op: 'addThing', ...button },
    { op: 'placeThing', name: 'Quote', x: 50, y: 60 },
    { op: 'removeThing', name: 'Missing' },
  ] as unknown as EditOp[];
  assert.deepEqual(thingsAfter([quote], ops), [{ ...quote, x: 50, y: 60 }, button]);
  assert.equal(writesBoard(ops), true);
  assert.equal(writesBoard([{ op: 'removeElement', id: 'x' }]), false);
});

test('an undo or a redo changes the figures by what differs between two boards', () => {
  assert.deepEqual(diffBoard([quote], [quote, button]), { add: [button], remove: [], place: [] });
  assert.deepEqual(diffBoard([quote, button], [quote]), { add: [], remove: ['Button'], place: [] });
  const moved = { ...quote, x: 9 };
  assert.deepEqual(diffBoard([quote, button], [moved, button]), {
    add: [],
    remove: [],
    place: [moved],
  });
  assert.deepEqual(diffBoard([quote], [quote]), { add: [], remove: [], place: [] });
});
