import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DraftStore } from '../../../../src/drafts/index.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { apiRoutes } from '../../../../src/studio/api/routes.ts';
import { createEventHub, type EventType } from '../../../../src/studio/events/event-hub.ts';
import { apiDeps } from '../../../helpers/studio/api.ts';
import { BUTTON, flowDrafts, flowsOf, LINK, linkedDrafts } from '../../../helpers/studio/flows.ts';

function setup(store: DraftStore) {
  const published: [EventType, unknown][] = [];
  const events = {
    ...createEventHub(),
    publish: (type: EventType, data: unknown) => void published.push([type, data]),
  };
  const routes = apiRoutes(
    apiDeps({
      drafts: store,
      events,
      flows: flowsOf({ id: 'checkout', name: 'Checkout', start: { draft: 'shop' } }),
    }),
  );
  const run = async (
    id: string,
    input: { params?: Record<string, string>; body?: unknown } = {},
  ) => {
    const route = routes.find((candidate) => candidate.id === id);
    assert.ok(route, id);
    const result = await route.handle({
      params: input.params ?? {},
      headers: {},
      query: new URLSearchParams(),
      host: '127.0.0.1:5000',
      body: input.body ?? {},
    });
    route.response.schema.parse(result.body);
    return result;
  };
  return { published, run };
}

const SHOP = { slug: 'shop' };

test('listLinks answers the links with their problem, and the drafts a link can lead to', async () => {
  const { run } = setup(linkedDrafts());
  const { body } = await run('listLinks', { params: SHOP });
  assert.deepEqual(body, {
    links: [{ element: BUTTON, to: { draft: 'cart', state: 'empty' }, problem: null }],
    targets: [
      {
        slug: 'cart',
        title: 'Cart',
        states: [
          { id: 'filled', label: 'With data' },
          { id: 'empty', label: 'Empty' },
        ],
        default: 'filled',
      },
      {
        slug: 'shop',
        title: 'Shop',
        states: [{ id: 'filled', label: 'With data' }],
        default: 'filled',
      },
    ],
  });
});

test('listLinks marks a link whose element left the build, and lists no craft draft as a target', async () => {
  const store = linkedDrafts();
  store.writeText('shop', 'v1/build/json/ids.json', JSON.stringify({ schemaVersion: 1, ids: {} }));
  const { run } = setup(store);
  const { body } = (await run('listLinks', { params: SHOP })) as {
    body: { links: { problem: string | null }[]; targets: { slug: string }[] };
  };
  assert.equal(body.links[0]?.problem, 'element');
  assert.ok(!body.targets.some((target) => target.slug === 'chip'));
});

test('setLink stores the link, answers what it replaced and tells the studio', async () => {
  const { run, published } = setup(flowDrafts());
  const first = await run('setLink', {
    params: SHOP,
    body: { element: LINK, to: { draft: 'cart' } },
  });
  assert.deepEqual((first.body as { before: unknown }).before, null);
  const second = await run('setLink', {
    params: SHOP,
    body: { element: LINK, to: { draft: 'cart', state: 'empty' } },
  });
  assert.deepEqual((second.body as { before: unknown }).before, { draft: 'cart' });
  const removed = await run('setLink', { params: SHOP, body: { element: LINK, to: null } });
  assert.deepEqual((removed.body as { before: unknown }).before, { draft: 'cart', state: 'empty' });
  assert.deepEqual((removed.body as { links: unknown[] }).links, []);
  assert.deepEqual(published, [
    ['flows', { slug: 'shop' }],
    ['flows', { slug: 'shop' }],
    ['flows', { slug: 'shop' }],
  ]);
});

test('setLink refuses a craft target and an element the build lacks as LINK_INVALID', async () => {
  const { run, published } = setup(flowDrafts());
  const invalid = (error: unknown): boolean =>
    error instanceof KitvasError && error.code === 'LINK_INVALID';
  await assert.rejects(
    run('setLink', { params: SHOP, body: { element: LINK, to: { draft: 'chip' } } }),
    invalid,
  );
  await assert.rejects(
    run('setLink', {
      params: SHOP,
      body: { element: 'sections/Hero:section/Gone', to: { draft: 'cart' } },
    }),
    invalid,
  );
  assert.deepEqual(published, []);
});

test("listFlows counts each flow's screens and broken links", async () => {
  const { run } = setup(linkedDrafts());
  const { body } = await run('listFlows');
  assert.deepEqual(body, {
    flows: [{ id: 'checkout', name: 'Checkout', start: { draft: 'shop' }, screens: 2, broken: 0 }],
  });
});
