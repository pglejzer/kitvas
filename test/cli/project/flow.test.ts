import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFlowCommand } from '../../../src/cli/index.ts';
import { setLink } from '../../../src/drafts/index.ts';
import { readFlows } from '../../../src/shared/index.ts';
import { flowProject, HERO, idsFile, SUMMARY } from '../../helpers/cli/flow-project.ts';
import { NOW, writeVersionFiles } from '../../helpers/draft/drafts.ts';

const project = () => flowProject('flow', createFlowCommand);

const NEW = ['new', 'onboarding', '--name', 'Onboarding', '--start', 'shop'];

test('flow new keeps a flow, flow list counts it and flow remove drops it', async () => {
  const h = project();
  assert.equal(await h.run(...NEW), 0);
  const flow = { id: 'onboarding', name: 'Onboarding', start: { draft: 'shop' } };
  assert.deepEqual(h.data(), { flow });
  assert.deepEqual(readFlows(h.cwd).flows, [flow]);
  setLink(h.store, 'shop', HERO, { draft: 'cart' }, NOW);
  assert.equal(await h.run('list'), 0);
  assert.deepEqual(h.data(), { flows: [{ ...flow, screens: 2, broken: 0 }] });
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
    start: null,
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
    { id: 'onboarding', name: 'Onboarding', start: { draft: 'shop' }, screens: 1, broken: 1 },
  ]);
});
