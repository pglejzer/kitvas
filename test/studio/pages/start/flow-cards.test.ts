import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type FlowCard, flowCard } from '../../../../src/studio/pages/start/flow-cards.ts';
import { t } from '../../../helpers/translate.ts';

const card = (fields: Partial<FlowCard> = {}): FlowCard => ({
  name: 'Checkout <fast>',
  href: '/play/shop?flow=checkout',
  start: undefined,
  screens: 3,
  broken: 0,
  ...fields,
});

test('a flow card names the flow, plays it and reuses the start page card parts', () => {
  const text = flowCard(t, card()).text;
  assert.ok(text.includes('gallery-card'));
  assert.ok(text.includes('gallery-thumb'));
  assert.ok(text.includes('gallery-meta'));
  assert.ok(text.includes('href="/play/shop?flow=checkout"'));
  assert.ok(text.includes('Checkout &lt;fast&gt;'));
  assert.ok(text.includes(t('studio.flows.screens', { count: 3 })));
  assert.ok(text.includes('data-search="Checkout &lt;fast&gt;"'));
  assert.ok(!text.includes('card-tag'));
});

test('a flow with broken links shows their count on the picture', () => {
  const text = flowCard(t, card({ broken: 2 })).text;
  assert.ok(
    text.includes(`<span class="card-tag">${t('studio.flows.broken', { count: 2 })}</span>`),
  );
});
