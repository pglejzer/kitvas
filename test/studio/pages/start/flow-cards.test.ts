import assert from 'node:assert/strict';
import { test } from 'node:test';
import { html } from '../../../../src/studio/pages/html.ts';
import { type FlowCard, flowCards } from '../../../../src/studio/pages/start/flow-cards.ts';
import { t } from '../../../helpers/translate.ts';

const card = (fields: Partial<FlowCard> = {}): FlowCard => ({
  name: 'Checkout <fast>',
  href: '/play/shop?flow=checkout',
  thumb: html`<div class="gallery-thumb" data-empty></div>`,
  screens: 3,
  broken: 0,
  ...fields,
});

test('flowCards is empty with no flow', () => {
  assert.equal(flowCards(t, []).text, '');
});

test('a flow card names the flow, plays it and reuses the start page card parts', () => {
  const text = flowCards(t, [card()]).text;
  assert.ok(text.includes('gallery-card'));
  assert.ok(text.includes('gallery-thumb'));
  assert.ok(text.includes('gallery-meta'));
  assert.ok(text.includes('href="/play/shop?flow=checkout"'));
  assert.ok(text.includes('Checkout &lt;fast&gt;'));
  assert.ok(text.includes(t('studio.flows.screens', { count: 3 })));
  assert.ok(!text.includes('data-search'));
  assert.ok(!text.includes('gallery-status'));
});

test('a flow with broken links shows their count', () => {
  const text = flowCards(t, [card({ broken: 2 })]).text;
  assert.ok(text.includes('gallery-status'));
  assert.ok(text.includes(t('studio.flows.broken', { count: 2 })));
});
