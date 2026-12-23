import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addedAddress,
  addressesOf,
  changedAddress,
  type Flow,
  forget,
  leadsFrom,
  playHref,
  removedAddress,
  screenRows,
  shownFlow,
  toAdd,
} from '../../../../../client/studio/edit/screens/model.ts';
import type { FlowDetail } from '../../../../../src/studio/api/flows/flow-schemas.ts';

const flow = (id: string, drafts: string[], paths: string[] = []): Flow => ({
  id,
  name: id,
  start: { draft: drafts[0] ?? 'shop' },
  routes: paths.map((path) => ({ path, to: { draft: drafts[0] ?? 'shop' } })),
  screens: drafts.length,
  broken: 0,
  drafts,
});

const screen = (draft: string): FlowDetail['map']['screens'][number] => ({
  draft,
  title: draft.toUpperCase(),
  paths: [],
  problem: null,
  picture: null,
});

const detail: FlowDetail = {
  flow: { id: 'buy', name: 'Buy', start: { draft: 'shop' }, routes: [] },
  map: {
    screens: [screen('shop'), screen('cart'), screen('help')],
    leads: [
      { from: 'shop', to: 'cart', by: 'link', at: 'sections/Hero:section/A' },
      { from: 'shop', to: 'cart', by: 'link', at: 'sections/Hero:section/B' },
      { from: 'shop', to: 'cart', by: 'address', at: '/cart' },
      { from: 'cart', to: 'shop', by: 'address', at: '/' },
    ],
    missing: [],
    unreached: ['help'],
  },
};

const target = (slug: string) => ({ slug, title: null, states: [], default: 'default' });

test('the flow picked is shown, else the first that holds the draft, else the first', () => {
  const flows = [flow('one', ['shop']), flow('two', ['cart']), flow('three', ['cart'])];
  assert.equal(shownFlow(flows, 'cart', null)?.id, 'two');
  assert.equal(shownFlow(flows, 'cart', 'three')?.id, 'three');
  assert.equal(shownFlow(flows, 'other', null)?.id, 'one');
  assert.equal(shownFlow(flows, 'cart', 'gone')?.id, 'two');
  assert.equal(shownFlow([], 'cart', null), undefined);
});

test('Play opens the start of the flow, in its state when it names one', () => {
  assert.equal(playHref({ id: 'buy', start: { draft: 'shop' } }), '/play/shop?flow=buy');
  assert.equal(
    playHref({ id: 'buy', start: { draft: 'cart', state: 'empty' } }),
    '/play/cart?state=empty&flow=buy',
  );
});

test('a row knows the open draft, the start and a screen nothing leads to', () => {
  const rows = screenRows(detail, 'cart');
  assert.deepEqual(
    rows.map((row) => [row.draft, row.href, row.current, row.start, row.unreached]),
    [
      ['shop', '/drafts/shop', false, true, false],
      ['cart', '/drafts/cart', true, false, false],
      ['help', '/drafts/help', false, false, true],
    ],
  );
});

test('a screen leads to each place once, with the address it goes by', () => {
  assert.deepEqual(leadsFrom(detail, 'shop'), [
    { draft: 'cart', title: 'CART', address: null },
    { draft: 'cart', title: 'CART', address: '/cart' },
  ]);
  assert.deepEqual(leadsFrom(detail, 'help'), []);
});

test('a screen that links to its own address does not lead to itself', () => {
  const own = { from: 'help', to: 'help', by: 'address', at: '/help' } as const;
  const linked = { ...detail, map: { ...detail.map, leads: [...detail.map.leads, own] } };
  assert.deepEqual(leadsFrom(linked, 'help'), []);
});

test('a field put back forgets what was typed and why it was refused', () => {
  const held = {
    typed: new Map([['path', 'no address']]),
    errors: new Map([['path', 'refused']]),
  };
  assert.equal(forget(held, 'path'), true);
  assert.deepEqual([held.typed.size, held.errors.size], [0, 0]);
  assert.equal(forget(held, 'path'), false);
});

test('only drafts outside the flow are offered, the open one preselected', () => {
  const targets = [target('shop'), target('about'), target('faq')];
  assert.deepEqual(
    toAdd(detail, targets, 'faq', null).choices.map((one) => one.slug),
    ['about', 'faq'],
  );
  assert.equal(toAdd(detail, targets, 'faq', null).selected, 'faq');
  assert.equal(toAdd(detail, targets, 'faq', 'about').selected, 'about');
  assert.equal(toAdd(detail, targets, 'shop', null).selected, 'about');
  assert.equal(toAdd(detail, [target('shop')], 'shop', null).selected, null);
});

test('a rename names the address before; an unchanged field sends nothing', () => {
  const was = { path: '/cart', state: null };
  assert.equal(changedAddress('cart', was, ' /cart ', null), null);
  assert.deepEqual(changedAddress('cart', was, '/basket', null), {
    path: '/basket',
    was: '/cart',
    to: { draft: 'cart' },
  });
  assert.deepEqual(changedAddress('cart', was, '/cart', 'empty'), {
    path: '/cart',
    was: '/cart',
    to: { draft: 'cart', state: 'empty' },
  });
});

test('an added address leads to the screen, a removed one leads nowhere', () => {
  assert.deepEqual(addedAddress('cart', ' /basket '), { path: '/basket', to: { draft: 'cart' } });
  assert.deepEqual(removedAddress('/basket'), { path: '/basket', to: null });
});

test('the addresses offered are those of the flows that hold the draft, each once', () => {
  const flows = [
    flow('one', ['shop'], ['/', '/cart']),
    flow('two', ['shop'], ['/cart', '/help']),
    flow('three', ['other'], ['/secret']),
  ];
  assert.deepEqual(addressesOf(flows, 'shop'), ['/', '/cart', '/help']);
  assert.deepEqual(addressesOf(flows, 'none'), []);
});
