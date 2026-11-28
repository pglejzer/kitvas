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

test('addThing keeps home and variant, and unmarkThing drops only the variant', () => {
  const home = { anchor: 'sections/Hero:section/h1', place: 'after' } as const;
  const marked: Thing = { ...button, home, variant: { request: 'r1', index: 0 } };
  const ops = [{ op: 'addThing', ...marked }] as unknown as EditOp[];
  assert.deepEqual(thingsAfter([quote], ops), [quote, marked]);
  const unmark: EditOp[] = [{ op: 'unmarkThing', name: 'Button' }];
  assert.deepEqual(thingsAfter([quote, marked], unmark), [quote, { ...button, home }]);
  assert.equal(writesBoard(unmark), true);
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
