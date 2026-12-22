import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraft, flowMap } from '../../../../src/drafts/index.ts';
import { NOW, TINY, writeVersionFiles } from '../../../helpers/draft/drafts.ts';
import { BUTTON, linkedDrafts } from '../../../helpers/studio/flows.ts';

test('flowMap lists the screens, what leads where, addresses with no screen and unreached ones', () => {
  const store = linkedDrafts();
  createDraft(store, { slug: 'help', title: 'Help', kit: TINY, now: NOW });
  writeVersionFiles(store, 'shop', 1, {
    'src/tsx/sections/Hero.tsx': [
      '<a href="/basket?from=hero">Basket</a>;',
      '<a href="/nowhere">Nowhere</a>;',
    ].join('\n'),
  });
  writeVersionFiles(store, 'cart', 1, {
    'src/tsx/sections/List.tsx': "const items = [{ href: '/nowhere' }];",
  });
  const map = flowMap(store, {
    id: 'buy',
    name: 'Buy',
    start: { draft: 'shop' },
    routes: [
      { path: '/basket', to: { draft: 'cart' } },
      { path: '/help', to: { draft: 'help', state: 'gone' } },
      { path: '/old', to: { draft: 'away' } },
    ],
  });
  assert.deepEqual(map, {
    screens: [
      { draft: 'shop', title: 'Shop', paths: [], problem: null },
      {
        draft: 'cart',
        title: 'Cart',
        paths: [{ path: '/basket', state: null }],
        problem: null,
      },
      {
        draft: 'help',
        title: 'Help',
        paths: [{ path: '/help', state: 'gone' }],
        problem: 'state',
      },
      { draft: 'away', title: 'away', paths: [{ path: '/old', state: null }], problem: 'draft' },
    ],
    leads: [
      { from: 'shop', to: 'cart', by: 'link', at: BUTTON },
      { from: 'shop', to: 'cart', by: 'address', at: '/basket' },
    ],
    missing: [{ path: '/nowhere', from: ['shop', 'cart'] }],
    unreached: ['help', 'away'],
  });
});
