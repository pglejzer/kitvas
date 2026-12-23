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
    { ...head, type: 'reveal', at: { x: 0, y: 900 } },
    { ...head, type: 'reveal', element: { id: 'index:main' } },
  ];
  for (const message of messages) assert.deepEqual(readPeopleStudio(message, 'c1'), message);
});

test('each message of a frame goes through its reader whole', () => {
  const messages = [
    { ...head, type: 'point', at: { x: 3, y: 4 }, tap: false },
    { ...head, type: 'point', at: null, tap: false },
    { ...head, type: 'taken', element: { id: 'index:main', item: 0 } },
    { ...head, type: 'taken', element: null },
    { ...head, type: 'revealed', box: { x: -5, y: 2, width: 0, height: 0 } },
    { ...head, type: 'revealed', box: null },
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
const mark = { id: 'index:main/ul/li', count: 2 };

test('the comment marks go through their reader whole, an empty list too', () => {
  for (const list of [[mark, { id: 'index:main', count: MAX_COMMENTS }], []]) {
    assert.deepEqual(marks(list), { ...head, type: 'comments', marks: list });
  }
});

test('one odd mark, an id twice and a list too long refuse the whole message', () => {
  const odd: unknown[] = [
    'all',
    [null],
    [{ ...mark, id: 'a b' }],
    [mark, mark],
    [{ ...mark, count: 0 }],
    [{ ...mark, count: 1.5 }],
    [{ ...mark, count: '2' }],
    [{ ...mark, count: MAX_COMMENTS + 1 }],
    Array.from({ length: MAX_COMMENTS + 1 }, (_, at) => ({ id: `index:li.${at}`, count: 1 })),
  ];
  for (const list of odd) assert.equal(marks(list), undefined);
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
    { ...head, type: 'point', at: { x: 1, y: Infinity }, tap: false },
    { ...head, type: 'point', at: null },
    { ...head, type: 'taken', element: { id: 'a b' } },
    { ...head, type: 'revealed', box: { x: 1, y: 1, width: -1, height: 0 } },
    { ...head, type: 'revealed' },
  ];
  for (const message of frame) assert.equal(readPeopleFrame(message, 'c1'), undefined);
});
