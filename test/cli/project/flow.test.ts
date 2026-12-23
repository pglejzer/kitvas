import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFlowCommand } from '../../../src/cli/index.ts';
import { deleteDraft, setLink } from '../../../src/drafts/index.ts';
import { readFlows } from '../../../src/shared/index.ts';
import { flowProject, HERO, idsFile, SUMMARY } from '../../helpers/cli/flow-project.ts';
import { NOW, writeVersionFiles } from '../../helpers/draft/drafts.ts';

const project = () => flowProject('flow', createFlowCommand);

const NEW = ['new', 'onboarding', '--name', 'Onboarding', '--start', 'shop'];
/** The address a new flow gives its start. */
const HOME = { path: '/', to: { draft: 'shop' } };

test('flow new keeps a flow, flow list counts it and flow remove drops it', async () => {
  const h = project();
  assert.equal(await h.run(...NEW), 0);
  const flow = { id: 'onboarding', name: 'Onboarding', start: { draft: 'shop' }, routes: [HOME] };
  assert.deepEqual(h.data(), { flow });
  assert.deepEqual(readFlows(h.cwd).flows, [flow]);
  setLink(h.store, 'shop', HERO, { draft: 'cart' }, NOW);
  assert.equal(await h.run('list'), 0);
  assert.deepEqual(h.data(), {
    flows: [{ ...flow, screens: 2, broken: 0, drafts: ['shop', 'cart'] }],
  });
  assert.equal(await h.run('remove', 'onboarding'), 0);
  assert.deepEqual(h.data(), { id: 'onboarding' });
  assert.deepEqual(readFlows(h.cwd).flows, []);
  assert.equal(await h.run('remove', 'onboarding'), 77);
  assert.equal(h.error().code, 'FLOW_NOT_FOUND');
});

test('flow new refuses a taken id, a craft start and an unknown state', async () => {
  const h = project();
  assert.equal(await h.run(...NEW), 0);
  assert.equal(await h.run(...NEW), 76);
  assert.equal(h.error().code, 'FLOW_INVALID');
  assert.equal(await h.run('new', 'chips', '--name', 'Chips', '--start', 'chip'), 76);
  assert.equal(
    await h.run('new', 'cart', '--name', 'Cart', '--start', 'cart', '--state', 'gone'),
    76,
  );
  assert.equal(readFlows(h.cwd).flows.length, 1);
});

test('flow check lists the screens in order and exits non-zero with a broken link', async () => {
  const h = project();
  await h.run(...NEW);
  setLink(h.store, 'shop', HERO, { draft: 'cart', state: 'empty' }, NOW);
  setLink(h.store, 'shop', SUMMARY, { draft: 'cart' }, NOW);
  assert.equal(await h.run('check', 'onboarding'), 0);
  assert.deepEqual(h.data(), {
    id: 'onboarding',
    screens: [
      { draft: 'shop', state: 'filled' },
      { draft: 'cart', state: 'empty' },
      { draft: 'cart', state: 'filled' },
    ],
    broken: [],
    gone: [],
    start: null,
    missing: [],
  });
  writeVersionFiles(h.store, 'shop', 1, { 'build/json/ids.json': idsFile(SUMMARY) });
  assert.equal(await h.run('check', 'onboarding'), 78);
  assert.deepEqual(h.data().broken, [
    { draft: 'shop', element: HERO, to: { draft: 'cart', state: 'empty' }, problem: 'element' },
  ]);
  assert.equal(await h.run('check', 'nowhere'), 77);
});

test('flow list counts the broken links of each flow', async () => {
  const h = project();
  await h.run(...NEW);
  setLink(h.store, 'shop', HERO, { draft: 'cart' }, NOW);
  writeVersionFiles(h.store, 'shop', 1, { 'build/json/ids.json': idsFile(SUMMARY) });
  assert.equal(await h.run('list'), 0);
  assert.deepEqual(h.data().flows, [
    {
      id: 'onboarding',
      name: 'Onboarding',
      start: { draft: 'shop' },
      drafts: ['shop'],
      routes: [HOME],
      screens: 1,
      broken: 1,
    },
  ]);
});

test('flow route sets and removes a screen address, and refuses a target that cannot play', async () => {
  const h = project();
  await h.run(...NEW);
  assert.equal(await h.run('route', 'onboarding', '/cart', 'cart', '--state', 'empty'), 0);
  const to = { draft: 'cart', state: 'empty' };
  assert.deepEqual(h.data(), { id: 'onboarding', path: '/cart', to, before: null });
  assert.deepEqual(readFlows(h.cwd).flows[0]?.routes, [HOME, { path: '/cart', to }]);
  assert.equal(await h.run('route', 'onboarding', '/chip', 'chip'), 76);
  assert.equal(await h.run('route', 'nowhere', '/cart', 'cart'), 77);
  assert.equal(await h.run('route', 'onboarding', '/cart'), 2);
  assert.equal(await h.run('route', 'onboarding', '/cart', '--remove'), 0);
  assert.deepEqual(h.data(), { id: 'onboarding', path: '/cart', to: null, before: to });
  assert.deepEqual(readFlows(h.cwd).flows[0]?.routes, [HOME]);
});

test('flow route reads an address without its first slash, and says what an address is', async () => {
  const h = project();
  await h.run(...NEW);
  assert.equal(await h.run('route', 'onboarding', 'orders/:id', 'cart'), 0);
  assert.equal(h.data().path, '/orders/:id');
  assert.equal(await h.run('route', 'onboarding', 'C:/Program Files/Git/reports', 'cart'), 76);
  assert.equal(h.error().code, 'FLOW_INVALID');
  assert.match(h.error().message, /An address starts with \/ and has no spaces/);
  assert.equal(readFlows(h.cwd).flows[0]?.routes.length, 2);
});

test('flow check lists missing addresses, and a route to a gone screen is broken', async () => {
  const h = project();
  await h.run(...NEW);
  writeVersionFiles(h.store, 'shop', 1, {
    'src/tsx/sections/Hero.tsx': '<a href="/help">Help</a>;',
  });
  assert.equal(await h.run('check', 'onboarding'), 0);
  assert.deepEqual(h.data().missing, [{ path: '/help', from: ['shop'] }]);
  await h.run('route', 'onboarding', '/cart', 'cart');
  deleteDraft(h.store, 'cart', NOW);
  assert.equal(await h.run('check', 'onboarding'), 78);
  assert.deepEqual(h.data().gone, [{ path: '/cart', to: { draft: 'cart' }, problem: 'draft' }]);
});
