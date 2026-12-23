// The people messages: each goes through its reader whole, and an odd part refuses all of it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type FramePerson,
  readPeopleFrame,
  readPeopleStudio,
} from '../../../client/channel/people-protocol.ts';
import { MAX_COMMENTS, MAX_GUESTS, PEOPLE_TONES } from '../../../src/shared/values/share.ts';

const head = { kitvas: 1, channel: 'c1' } as const;
const anna: FramePerson = {
  tone: 1,
  name: 'Anna',
  at: { x: 10, y: 20 },
  tap: false,
  element: { id: 'index:main/ul/li', item: 2 },
};
const people = (...list: unknown[]) =>
  readPeopleStudio({ ...head, type: 'people', people: list }, 'c1');

test('each message of the studio goes through its reader whole', () => {
  const messages = [
    { ...head, type: 'watch', pointer: true, pick: false },
    { ...head, type: 'people', people: [anna] },
    { ...head, type: 'people', people: [] },
    { ...head, type: 'people', people: [{ ...anna, at: null, element: null, tap: true }] },
    { ...head, type: 'people', people: [{ ...anna, at: { id: 'index:main', x: 0.5, y: 1 } }] },
    { ...head, type: 'reveal', at: { x: 0, y: 900 } },
    { ...head, type: 'reveal', element: { id: 'index:main' } },
  ];
  for (const message of messages) assert.deepEqual(readPeopleStudio(message, 'c1'), message);
});

test('each message of a frame goes through its reader whole', () => {
  const messages = [
    { ...head, type: 'point', at: { x: 3, y: 4 }, over: null, tap: false },
    {
      ...head,
      type: 'point',
      at: { x: 3, y: 4 },
      over: { id: 'index:main', item: 1, x: 0, y: 0.125 },
      tap: true,
    },
    { ...head, type: 'point', at: null, over: null, tap: false },
    { ...head, type: 'taken', element: { id: 'index:main', item: 0 } },
    { ...head, type: 'taken', element: null },
    { ...head, type: 'revealed', box: { x: -5, y: 2, width: 0, height: 0 } },
    { ...head, type: 'revealed', box: null },
    {
      ...head,
      type: 'marked',
      element: { id: 'index:main', item: 2 },
      box: { x: 1, y: 2, width: 40, height: 22 },
      press: true,
    },
    { ...head, type: 'unmarked' },
    { ...head, type: 'asked', element: { id: 'index:main' }, at: { x: 5, y: 6 } },
  ];
  for (const message of messages) assert.deepEqual(readPeopleFrame(message, 'c1'), message);
});

test('a place is cleaned to whole numbers that are not negative', () => {
  const read = readPeopleStudio({ ...head, type: 'reveal', at: { x: -3, y: 4.6 } }, 'c1');
  assert.deepEqual(read, { ...head, type: 'reveal', at: { x: 0, y: 5 } });
});

test('one odd part of a person refuses the whole list', () => {
  const odd: Record<string, unknown>[] = [
    { tone: '#ff0000' },
    { tone: PEOPLE_TONES.length },
    { tone: 1.5 },
    { name: 'a'.repeat(41) },
    { name: 7 },
    { tap: 'yes' },
    { at: { x: Number.NaN, y: 1 } },
    { at: { x: '1', y: 1 } },
    { at: { id: 'index:main', x: 1.5, y: 0 } },
    { at: { id: 'index:main', x: 0, y: -0.1 } },
    { at: { id: 'a b', x: 0, y: 0 } },
    { element: { id: 'x"],*' } },
    { element: { id: 'index:main', item: -1 } },
  ];
  for (const part of odd) {
    assert.equal(people(anna, { ...anna, tone: 2, ...part }), undefined, JSON.stringify(part));
  }
});

test('two people of one tone, and more people than there can be, refuse the whole list', () => {
  assert.equal(people(anna, { ...anna, name: 'Bo' }), undefined);
  const many = Array.from({ length: MAX_GUESTS + 2 }, (_, tone) => ({ ...anna, tone }));
  assert.equal(people(...many), undefined);
});

const marks = (list: unknown) => readPeopleStudio({ ...head, type: 'comments', marks: list }, 'c1');
const numbers = [
  { n: 1, tone: 1 },
  { n: 3, tone: 0 },
];
const mark = { element: { id: 'index:main/ul/li' }, numbers };

test('the comment marks go through their reader whole, each copy its own, an empty list too', () => {
  const third = { element: { id: 'index:main/ul/li', item: 2 }, numbers: [{ n: 2, tone: 1 }] };
  for (const list of [[mark, third], []]) {
    assert.deepEqual(marks(list), { ...head, type: 'comments', marks: list });
  }
});

test('one odd mark, a copy twice and a list too long refuse the whole message', () => {
  const numbered = (...list: unknown[]) => [{ ...mark, numbers: list }];
  const odd: unknown[] = [
    'all',
    [null],
    [{ ...mark, element: null }],
    [{ ...mark, element: { id: 'a b' } }],
    [mark, mark],
    [mark, { ...mark, element: { id: 'index:main/ul/li', item: 0 } }],
    numbered(),
    numbered({ n: 0, tone: 1 }),
    numbered({ n: 1.5, tone: 1 }),
    numbered({ n: '2', tone: 1 }),
    numbered({ n: MAX_COMMENTS + 1, tone: 1 }),
    numbered({ n: 2, tone: PEOPLE_TONES.length }),
    numbered({ n: 2, tone: 1 }, { n: 2, tone: 1 }),
    Array.from({ length: MAX_COMMENTS + 1 }, (_, at) => ({
      element: { id: `index:li.${at}` },
      numbers,
    })),
  ];
  for (const list of odd) assert.equal(marks(list), undefined, JSON.stringify(list).slice(0, 200));
});

test('an odd message, an unknown type and another channel are refused', () => {
  const studio: unknown[] = [
    { ...head, type: 'follow' },
    { ...head, type: 'watch', pointer: 1, pick: false },
    { ...head, type: 'people', people: 'all' },
    { ...head, type: 'reveal' },
    { ...head, type: 'reveal', at: null },
    { ...head, type: 'reveal', element: null },
    { ...head, type: 'reveal', at: { x: 1, y: 1 }, element: { id: 'index:main' } },
    { kitvas: 1, channel: 'other', type: 'watch', pointer: true, pick: true },
  ];
  for (const message of studio) assert.equal(readPeopleStudio(message, 'c1'), undefined);
  const frame: unknown[] = [
    { ...head, type: 'pointed' },
    { ...head, type: 'point', at: { x: 1, y: Infinity }, over: null, tap: false },
    { ...head, type: 'point', at: null, over: null },
    { ...head, type: 'point', at: null, tap: false },
    { ...head, type: 'point', at: null, over: { id: 'index:main', x: 2, y: 0 }, tap: false },
    { ...head, type: 'point', at: null, over: { id: 'index:main', y: 0 }, tap: false },
    { ...head, type: 'point', at: null, over: { id: 'a b', x: 0, y: 0 }, tap: false },
    { ...head, type: 'taken', element: { id: 'a b' } },
    { ...head, type: 'revealed', box: { x: 1, y: 1, width: -1, height: 0 } },
    { ...head, type: 'revealed' },
    {
      ...head,
      type: 'marked',
      element: null,
      box: { x: 1, y: 1, width: 1, height: 1 },
      press: true,
    },
    { ...head, type: 'marked', element: { id: 'index:main' }, box: null, press: true },
    {
      ...head,
      type: 'marked',
      element: { id: 'index:main' },
      box: { x: 1, y: 1, width: 1, height: 1 },
    },
    { ...head, type: 'asked', element: null, at: { x: 1, y: 1 } },
    { ...head, type: 'asked', element: { id: 'index:main' }, at: null },
  ];
  for (const message of frame) assert.equal(readPeopleFrame(message, 'c1'), undefined);
});
