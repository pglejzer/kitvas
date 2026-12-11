import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLinkCommand } from '../../../src/cli/index.ts';
import { flowProject, HERO, idsFile, SUMMARY } from '../../helpers/cli/flow-project.ts';
import { writeVersionFiles } from '../../helpers/draft/drafts.ts';

const project = () => flowProject('link', createLinkCommand);

test('link sets a link, lists it and removes it', async () => {
  const h = project();
  assert.equal(await h.run('shop', HERO, 'cart', '--state', 'empty'), 0);
  assert.deepEqual(h.data(), {
    slug: 'shop',
    element: HERO,
    to: { draft: 'cart', state: 'empty' },
    before: null,
  });
  assert.equal(await h.run('shop', '--list'), 0);
  assert.deepEqual(h.data(), {
    slug: 'shop',
    links: [{ element: HERO, to: { draft: 'cart', state: 'empty' }, problem: null }],
  });
  assert.equal(await h.run('shop', HERO, '--remove'), 0);
  assert.deepEqual(h.data(), {
    slug: 'shop',
    element: HERO,
    to: null,
    before: { draft: 'cart', state: 'empty' },
  });
  assert.equal(await h.run('shop', '--list'), 0);
  assert.deepEqual(h.data(), { slug: 'shop', links: [] });
});

test('link --list marks a link whose element or target is gone', async () => {
  const h = project();
  await h.run('shop', HERO, 'cart');
  await h.run('shop', SUMMARY, 'cart', '--state', 'empty');
  writeVersionFiles(h.store, 'shop', 1, { 'build/json/ids.json': idsFile(SUMMARY) });
  writeVersionFiles(h.store, 'cart', 1, { 'src/json/states.json': '{}' });
  assert.equal(await h.run('shop', '--list'), 0);
  assert.deepEqual(h.data().links, [
    { element: HERO, to: { draft: 'cart' }, problem: 'element' },
    { element: SUMMARY, to: { draft: 'cart', state: 'empty' }, problem: 'state' },
  ]);
});

test('link refuses a craft target, an unknown element and a missing command line', async () => {
  const h = project();
  assert.equal(await h.run('shop', HERO, 'chip'), 75);
  assert.equal(h.error().code, 'LINK_INVALID');
  assert.equal(await h.run('shop', 'sections/Hero:section/Gone', 'cart'), 75);
  assert.equal(await h.run('shop', HERO), 2);
  assert.equal(h.error().code, 'USAGE');
});
