import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  codeChanged,
  diffBoard,
  writesBoard,
} from '../../../../../client/studio/edit/board/board-sync.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { Thing } from '../../../../../src/shared/values/board.ts';

const quote: Thing = { name: 'Quote', x: 0, y: 0, box: 320, card: 1280 };
const button: Thing = { name: 'Button', x: 400, y: 10, box: 320, card: 1280 };

test('the board ops write the board file, and only they do', () => {
  const ops = [
    { op: 'addThing', ...button },
    { op: 'placeThing', name: 'Quote', x: 50, y: 60 },
  ] as unknown as EditOp[];
  assert.equal(writesBoard(ops), true);
  assert.equal(writesBoard([{ op: 'unmarkThing', name: 'Button' }]), true);
  assert.equal(writesBoard([{ op: 'removeElement', id: 'x' }]), false);
});

test('an undo or a redo changes the figures by what differs between two boards', () => {
  assert.deepEqual(diffBoard([quote], [quote, button]), {
    add: [button],
    remove: [],
    place: [],
    mark: [],
  });
  assert.deepEqual(diffBoard([quote, button], [quote]), {
    add: [],
    remove: ['Button'],
    place: [],
    mark: [],
  });
  const moved = { ...quote, x: 9 };
  assert.deepEqual(diffBoard([quote, button], [moved, button]), {
    add: [],
    remove: [],
    place: [moved],
    mark: [],
  });
  assert.deepEqual(diffBoard([quote], [quote]), { add: [], remove: [], place: [], mark: [] });
});

test('a mark that came or went is a change of marks, not of places', () => {
  const marked: Thing = { ...button, variant: { request: 'r1', index: 0 } };
  assert.deepEqual(diffBoard([quote, marked], [quote, button]), {
    add: [],
    remove: [],
    place: [],
    mark: [button],
  });
  assert.deepEqual(diffBoard([quote, button], [quote, marked]).mark, [marked]);
  const copied: Thing = { ...button, origin: { id: 'sections/Roster:ul/li/Badge', reads: [] } };
  assert.deepEqual(diffBoard([quote, button], [quote, copied]).mark, [copied]);
  const renamed: Thing = { ...button, origin: { id: 'sections/Roster:ul/li/Badge2', reads: [] } };
  assert.deepEqual(diffBoard([quote, copied], [quote, renamed]).mark, [renamed]);
});

test('the code changed unless only the board file did: a thing placed reads nothing again', () => {
  const code = { 'src/tsx/sections/Hero.tsx': '"a"', 'board/things.json': '"b"' };
  assert.ok(!codeChanged({ ...code, 'board/things.json': '"c"' }, code));
  assert.ok(
    codeChanged({ ...code, 'src/tsx/sections/Hero.tsx': '"d"', 'board/things.json': '"c"' }, code),
  );
  assert.ok(
    codeChanged({ ...code, 'src/tsx/board/Quote.tsx': '"e"', 'board/things.json': '"c"' }, code),
  );
  assert.ok(!codeChanged(code, code));
  // The same ETags read again (the edit state) count as new, as they did before.
  assert.ok(codeChanged({ ...code }, code));
});
