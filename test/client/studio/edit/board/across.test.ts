import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  homeOf,
  inOps,
  outOps,
  putBackOps,
  sourcesOf,
} from '../../../../../client/studio/edit/board/across.ts';
import type { EditorState } from '../../../../../client/studio/edit/store.ts';
import type { Thing } from '../../../../../src/shared/values/board.ts';

type Structure = NonNullable<EditorState['structure']>;

const entry = (id: string, parent: string | null): Structure['elements'][number] => ({
  id,
  file: 'src/tsx/sections/Hero.tsx',
  line: 1,
  column: 1,
  tag: 'div',
  parent,
  hash: 'a'.repeat(64),
  text: null,
  props: [],
  component: null,
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
});

const ROOT = 'sections/Hero:section';
const structure = {
  version: 1,
  folder: '',
  etags: {},
  elements: [
    entry(ROOT, null),
    entry(`${ROOT}/h1`, ROOT),
    entry(`${ROOT}/p`, ROOT),
    entry(`${ROOT}/div`, ROOT),
    entry(`${ROOT}/div/a`, `${ROOT}/div`),
    entry('board/Button1:div', null),
    entry('board/Button1:div/p', 'board/Button1:div'),
    entry('board/Button1:div/p/span', 'board/Button1:div/p'),
    entry('board/Pair:div', null),
    entry('board/Pair:div/p', 'board/Pair:div'),
    entry('board/Pair:div/a', 'board/Pair:div'),
  ],
  sections: [],
} as unknown as Structure;

const thing: Thing = { name: 'Button1', x: 10, y: 20, box: 320, card: 1280 };

test('homeOf: after the sibling before, else before the one after, else first in the parent', () => {
  assert.deepEqual(homeOf(`${ROOT}/p`, structure), { anchor: `${ROOT}/h1`, place: 'after' });
  assert.deepEqual(homeOf(`${ROOT}/h1`, structure), { anchor: `${ROOT}/p`, place: 'before' });
  assert.deepEqual(homeOf(`${ROOT}/div/a`, structure), {
    anchor: `${ROOT}/div`,
    place: 'first',
  });
  assert.equal(homeOf(ROOT, structure), null);
  assert.equal(homeOf('nothing', structure), null);
});

test('outOps: a move adds the thing with its home and moves the element in, a copy inserts it', () => {
  const home = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const moved = outOps([`${ROOT}/p`], [{ ...thing, home }], false, new Map());
  assert.deepEqual(moved, [
    { op: 'addThing', name: 'Button1', x: 10, y: 20, box: 320, card: 1280, home },
    { op: 'moveElement', id: `${ROOT}/p`, anchor: 'board/Button1:div', place: 'first' },
  ]);
  const sources = new Map([
    [`${ROOT}/p`, { source: '<p>Hi</p>', file: 'src/tsx/sections/Hero.tsx' }],
  ]);
  assert.deepEqual(outOps([`${ROOT}/p`], [thing], true, sources), [
    { op: 'addThing', name: 'Button1', x: 10, y: 20, box: 320, card: 1280 },
    {
      op: 'insertElement',
      anchor: 'board/Button1:div',
      place: 'first',
      source: '<p>Hi</p>',
      from: 'src/tsx/sections/Hero.tsx',
    },
  ]);
  // A copy with no source is left out.
  assert.deepEqual(outOps([`${ROOT}/p`], [thing], true, new Map()), []);
});

test('inOps: a move takes the thing away when the element was the only child of its root', () => {
  const slot = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const only = 'board/Button1:div/p';
  assert.deepEqual(inOps(thing, only, slot, structure), [
    { op: 'moveElement', id: only, ...slot },
    { op: 'removeThing', name: 'Button1' },
  ]);
  // An element deeper in the thing, and one of two children, leave the thing on the board.
  assert.deepEqual(inOps(thing, 'board/Button1:div/p/span', slot, structure), [
    { op: 'moveElement', id: 'board/Button1:div/p/span', ...slot },
  ]);
  const pair = { ...thing, name: 'Pair' };
  assert.deepEqual(inOps(pair, 'board/Pair:div/p', slot, structure), [
    { op: 'moveElement', id: 'board/Pair:div/p', ...slot },
  ]);
});

test('sourcesOf keeps the code and the file of each element the server answered', () => {
  const file = 'src/tsx/sections/Hero.tsx';
  const body = { id: `${ROOT}/p`, file, hash: 'a'.repeat(16), source: '<p/>' };
  const sources = sourcesOf([
    { ok: true, status: 200, body },
    { ok: false, status: 404, code: 'EDIT_NOT_FOUND' },
  ]);
  assert.deepEqual([...sources], [[`${ROOT}/p`, { source: '<p/>', file }]]);
});

test('putBackOps is null with no home and when the anchor is gone', () => {
  const home = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const id = 'board/Button1:div/p';
  assert.deepEqual(putBackOps({ ...thing, home }, id, structure), [
    { op: 'moveElement', id, ...home },
    { op: 'removeThing', name: 'Button1' },
  ]);
  assert.equal(putBackOps(thing, id, structure), null);
  assert.equal(
    putBackOps({ ...thing, home: { anchor: 'gone', place: 'after' } }, id, structure),
    null,
  );
});
