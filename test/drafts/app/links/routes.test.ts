import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraft, flowsWith, newFlow, setRoute } from '../../../../src/drafts/index.ts';
import { type FlowsFile, KitvasError } from '../../../../src/shared/index.ts';
import { NOW, TINY } from '../../../helpers/draft/drafts.ts';
import { linkedDrafts } from '../../../helpers/studio/flows.ts';

const file: FlowsFile = {
  schemaVersion: 1,
  flows: [
    {
      id: 'buy',
      name: 'Buy',
      start: { draft: 'shop' },
      routes: [
        { path: '/a', to: { draft: 'cart' } },
        { path: '/b', to: { draft: 'shop' } },
      ],
    },
    { id: 'other', name: 'Other', start: { draft: 'away' }, routes: [] },
  ],
};

const code = (wanted: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === wanted;

test('setRoute sets, replaces in place and removes, and answers what the path led to', () => {
  const added = setRoute(file, 'buy', '/c', { draft: 'cart' });
  assert.equal(added.before, null);
  assert.deepEqual(
    added.file.flows[0]?.routes.map((route) => route.path),
    ['/a', '/b', '/c'],
  );
  const changed = setRoute(file, 'buy', '/a', { draft: 'shop' });
  assert.deepEqual(changed.before, { draft: 'cart' });
  assert.deepEqual(changed.file.flows[0]?.routes[0], { path: '/a', to: { draft: 'shop' } });
  const removed = setRoute(file, 'buy', '/a', null);
  assert.deepEqual(removed.file.flows[0]?.routes, [{ path: '/b', to: { draft: 'shop' } }]);
  assert.deepEqual(removed.file.flows[1], file.flows[1]);
  assert.equal(file.flows[0]?.routes.length, 2);
});

test('setRoute refuses an unknown flow, a path that is no address and one route too many', () => {
  const to = { draft: 'cart' };
  assert.throws(() => setRoute(file, 'nope', '/c', to), code('FLOW_NOT_FOUND'));
  assert.throws(() => setRoute(file, 'buy', 'c', to), code('FLOW_INVALID'));
  let full = file;
  for (let at = 2; at < 100; at += 1) full = setRoute(full, 'buy', `/r${at}`, to).file;
  assert.throws(() => setRoute(full, 'buy', '/one-more', to), code('FLOW_INVALID'));
});

test('a new flow gives its start the address /', () => {
  const start = { draft: 'shop', state: 'empty' };
  assert.deepEqual(newFlow({ id: 'buy', name: 'Buy', start }).routes, [{ path: '/', to: start }]);
});

test('flowsWith names the flows that hold a draft: by its start, a route or the walk', () => {
  const store = linkedDrafts();
  createDraft(store, { slug: 'pay', title: 'Pay', kit: TINY, now: NOW });
  const ids = (slug: string, flows: FlowsFile = file) =>
    flowsWith(store, flows, slug).map((flow) => flow.id);
  assert.deepEqual(ids('shop'), ['buy']);
  assert.deepEqual(ids('cart'), ['buy']);
  assert.deepEqual(ids('away'), ['other']);
  assert.deepEqual(ids('pay'), []);
  // `cart` is reached from `shop` by a link alone.
  const walked: FlowsFile = {
    schemaVersion: 1,
    flows: [{ id: 'walk', name: 'Walk', start: { draft: 'shop' }, routes: [] }],
  };
  assert.deepEqual(ids('cart', walked), ['walk']);
});
