import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DraftStore } from '../../../../src/drafts/index.ts';
import { type FlowsFile, KitvasError } from '../../../../src/shared/index.ts';
import { apiRoutes } from '../../../../src/studio/api/routes.ts';
import { createEventHub, type EventType } from '../../../../src/studio/events/event-hub.ts';
import type { PalettePreviews } from '../../../../src/studio/previews/answer.ts';
import { writeVersionFiles } from '../../../helpers/draft/drafts.ts';
import { apiDeps } from '../../../helpers/studio/api.ts';
import { BUTTON, flowDrafts, LINK, linkedDrafts } from '../../../helpers/studio/flows.ts';

function setup(store: DraftStore, previews?: PalettePreviews) {
  const published: [EventType, unknown][] = [];
  const events = {
    ...createEventHub(),
    publish: (type: EventType, data: unknown) => void published.push([type, data]),
  };
  let file: FlowsFile = {
    schemaVersion: 1,
    flows: [{ id: 'checkout', name: 'Checkout', start: { draft: 'shop' }, routes: [] }],
  };
  const routes = apiRoutes(
    apiDeps({
      drafts: store,
      events,
      ...(previews ? { previews } : {}),
      flows: () => file,
      saveFlows: (next) => {
        file = next;
      },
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
  return { published, run, saved: () => file.flows };
}

const refused = (wanted: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === wanted;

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
    flows: [
      {
        id: 'checkout',
        name: 'Checkout',
        start: { draft: 'shop' },
        routes: [],
        screens: 2,
        broken: 0,
        drafts: ['shop', 'cart'],
      },
    ],
  });
});

test('createFlow makes the id from the name, takes the next free one and tells the studio', async () => {
  const { run, saved, published } = setup(flowDrafts());
  const body = { name: 'Checkout', start: { draft: 'cart' } };
  const made = await run('createFlow', { body });
  assert.equal(made.status, 201);
  // The start gets the address `/`.
  const routes = [{ path: '/', to: { draft: 'cart' } }];
  assert.deepEqual(made.body, {
    flow: { id: 'checkout-2', name: 'Checkout', start: { draft: 'cart' }, routes },
  });
  await run('createFlow', { body: { ...body, name: '!!!' } });
  assert.deepEqual(
    saved().map((flow) => flow.id),
    ['checkout', 'checkout-2', 'flow'],
  );
  assert.deepEqual(published[0], ['flows', { slug: null }]);
  await assert.rejects(
    run('createFlow', { body: { name: 'Chips', start: { draft: 'chip' } } }),
    refused('FLOW_INVALID'),
  );
});

test('updateFlow changes the name and the start, and removeFlow drops the flow', async () => {
  const { run, saved, published } = setup(flowDrafts());
  const params = { id: 'checkout' };
  await run('updateFlow', { params, body: { name: 'Buy', start: { draft: 'cart' } } });
  assert.deepEqual(saved()[0], {
    id: 'checkout',
    name: 'Buy',
    start: { draft: 'cart' },
    routes: [],
  });
  await assert.rejects(
    run('updateFlow', { params, body: { start: { draft: 'cart', state: 'no' } } }),
    refused('FLOW_INVALID'),
  );
  await assert.rejects(
    run('updateFlow', { params: { id: 'nope' }, body: {} }),
    refused('FLOW_NOT_FOUND'),
  );
  await run('removeFlow', { params });
  assert.deepEqual(saved(), []);
  assert.equal(published.length, 2);
  await assert.rejects(run('removeFlow', { params }), refused('FLOW_NOT_FOUND'));
});

test('setFlowRoute sets, renames in place and removes a screen address', async () => {
  const { run, saved } = setup(flowDrafts());
  const params = { id: 'checkout' };
  const route = (body: unknown) => run('setFlowRoute', { params, body });
  await route({ path: '/cart', to: { draft: 'cart' } });
  await route({ path: '/shop', to: { draft: 'shop' } });
  const renamed = await route({ path: '/basket', was: '/cart', to: { draft: 'cart' } });
  assert.deepEqual((renamed.body as { before: unknown }).before, { draft: 'cart' });
  assert.deepEqual(
    saved()[0]?.routes.map((one) => one.path),
    ['/basket', '/shop'],
  );
  await assert.rejects(
    route({ path: '/shop', was: '/basket', to: { draft: 'cart' } }),
    refused('FLOW_INVALID'),
  );
  await assert.rejects(route({ path: '/x', to: { draft: 'chip' } }), refused('FLOW_INVALID'));
  await route({ path: '/basket', to: null });
  assert.deepEqual(saved()[0]?.routes, [{ path: '/shop', to: { draft: 'shop' } }]);
});

test('getFlow answers the flow with its map', async () => {
  const { run } = setup(linkedDrafts());
  const { body } = (await run('getFlow', { params: { id: 'checkout' } })) as {
    body: { flow: { id: string }; map: { screens: { draft: string }[] } };
  };
  assert.equal(body.flow.id, 'checkout');
  assert.deepEqual(
    body.map.screens.map((screen) => screen.draft),
    ['shop', 'cart'],
  );
});

test('getFlow gives each screen its card picture, and null to one that has none', async () => {
  const store = linkedDrafts();
  writeVersionFiles(store, 'shop', 1, { 'build/shots/card.webp': 'shot' });
  // The route reads only the prototype origin of the previews.
  const keeper = {} as PalettePreviews['keeper'];
  const { run } = setup(store, { keeper, frame: { port: 5001, key: 'k' } });
  const { body } = (await run('getFlow', { params: { id: 'checkout' } })) as {
    body: { map: { screens: { picture: string | null }[] } };
  };
  assert.match(body.map.screens[0]?.picture ?? '', /card\.webp/);
  assert.equal(body.map.screens[1]?.picture, null);
});
