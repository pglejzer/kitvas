// What the host's panel offers per guest, and what it keeps of a link and a code.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inOrder } from '../../../../client/studio/share/discs.ts';
import { markOf } from '../../../../client/studio/share/mark.ts';
import {
  actionsOf,
  barDiscs,
  dropSpent,
  isIn,
  magicLink,
  spacedCode,
} from '../../../../client/studio/share/panel-model.ts';
import type {
  GuestPass,
  GuestView,
  Person,
  SharingView,
} from '../../../../src/shared/values/share.ts';

const PASS: GuestPass = { id: 'g1', link: 'https://x.invalid/j/abc', code: 'K7M4QX' };
const guest = (id: string, state: GuestView['state']): GuestView => ({
  id,
  name: id,
  tone: 1,
  state,
});
const on = (guests: GuestView[]): SharingView => ({
  on: true,
  slug: 'shop',
  title: 'Shop',
  since: '2026-01-01T10:00:00.000Z',
  host: 'Nina',
  guests,
  ready: true,
});

test('each state has its own actions; a waiting guest with no link on this page gets a new one', () => {
  assert.deepEqual(actionsOf('here', false), ['show', 'end']);
  assert.deepEqual(actionsOf('away', false), ['renew', 'end']);
  assert.deepEqual(actionsOf('waiting', true), ['remove']);
  assert.deepEqual(actionsOf('waiting', false), ['renew', 'remove']);
  assert.deepEqual(actionsOf('blocked', false), ['renew']);
});

test('the code is read in two halves and the magic link holds it after the #', () => {
  assert.equal(spacedCode('K7M4QX'), 'K7M 4QX');
  assert.equal(magicLink(PASS), 'https://x.invalid/j/abc#K7M4QX');
});

test('a link is dropped once its guest joined or was blocked, and not before the list names them', () => {
  const passes = new Map([['g1', PASS]]);
  dropSpent(passes, on([]));
  assert.equal(passes.size, 1);
  dropSpent(passes, on([guest('g1', 'waiting')]));
  assert.equal(passes.size, 1);
  dropSpent(passes, on([guest('g1', 'here')]));
  assert.equal(passes.size, 0);
  passes.set('g1', PASS);
  dropSpent(passes, { on: false });
  assert.equal(passes.size, 0);
});

test('the host bar shows three who are in and says how many more', () => {
  const guests = [
    guest('a', 'here'),
    guest('b', 'away'),
    guest('c', 'waiting'),
    guest('d', 'here'),
    guest('e', 'here'),
    guest('f', 'blocked'),
  ];
  const { shown, more } = barDiscs(guests.filter(isIn));
  assert.deepEqual(
    shown.map((one) => one.id),
    ['a', 'b', 'd'],
  );
  assert.equal(more, 1);
});

test('of eleven people a bar shows three, the host among them, and eight more', () => {
  const people: Person[] = Array.from({ length: 11 }, (_, tone) => ({
    id: `p${tone}`,
    name: `p${tone}`,
    tone,
    state: 'here',
  }));
  // The host joins the list last and the guest looking is the second: the host leads, "You" ends.
  const { shown, more } = barDiscs(inOrder([...people].reverse(), 'p9'));
  assert.deepEqual(
    shown.map((one) => one.id),
    ['p0', 'p10', 'p8'],
  );
  assert.equal(more, 8);
  assert.equal(inOrder(people, 'p1').at(-1)?.id, 'p1');
});

test('every page marks a sharing, except the shared draft page whose button already says so', () => {
  const view = on([]);
  assert.deepEqual(markOf(view, { draft: undefined, button: false }), {
    href: '/drafts/shop',
    title: 'Shop',
    ready: true,
  });
  assert.equal(markOf(view, { draft: 'shop', button: true }), null);
  assert.ok(markOf(view, { draft: 'shop', button: false }));
  assert.ok(markOf(view, { draft: 'other', button: true }));
  assert.equal(markOf({ on: false }, { draft: undefined, button: false }), null);
});
