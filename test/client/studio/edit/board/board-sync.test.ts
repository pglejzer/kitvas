import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  codeChanged,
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

test('a home that names a copy of a list keeps its path, and one with no path has no such key', () => {
  const anchor = 'sections/Nav:nav/ul/li/Link';
  const ops: EditOp[] = [
    { op: 'addThing', ...quote, home: { anchor, place: 'after', path: [2] } },
    { op: 'addThing', ...button, home: { anchor, place: 'after', path: undefined } },
  ];
  const [link, beside] = thingsAfter([], ops);
  assert.deepEqual(link?.home, { anchor, place: 'after', path: [2] });
  // Strict: a `path: undefined` key would not be equal.
  assert.deepEqual(beside?.home, { anchor, place: 'after' });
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

test('a thing added from the palette keeps that its box hugs what it holds', () => {
  const ops: EditOp[] = [
    { op: 'addThing', name: 'Button1', x: 0, y: 0, box: 320, card: 390, fit: true },
  ];
  assert.deepEqual(thingsAfter([], ops), [
    { name: 'Button1', x: 0, y: 0, box: 320, card: 390, fit: true },
  ]);
});
