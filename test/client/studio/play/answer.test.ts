import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flowsChanged, pressAnswer, readPlayLinks } from '../../../../client/studio/play/answer.ts';

const BUTTON = 'sections/Cart:section/Button';
const LINK = 'sections/Cart:section/Link';

const links = {
  [BUTTON]: { href: '/play/checkout?state=default' },
  [LINK]: { gone: true as const },
};

test('a press on a linked element goes to its address', () => {
  assert.deepEqual(pressAnswer(links, BUTTON), { go: '/play/checkout?state=default' });
});

test('a press on a link whose target is gone says so', () => {
  assert.deepEqual(pressAnswer(links, LINK), { gone: true });
});

test('a press on an id the page has no link for does nothing', () => {
  assert.equal(pressAnswer(links, 'sections/Cart:section/Text'), null);
  // A name of every object is no link.
  assert.equal(pressAnswer(links, 'constructor'), null);
});

test('the links of the page are read from its markup, and anything else is no link', () => {
  assert.deepEqual(readPlayLinks(JSON.stringify(links)), links);
  assert.deepEqual(readPlayLinks(undefined), {});
  assert.deepEqual(readPlayLinks('not json'), {});
  assert.deepEqual(readPlayLinks('[1]'), {});
  // An address outside the player, or a value of another shape, is left out.
  const odd = { a: { href: 'https://elsewhere.example/' }, b: { href: 7 }, c: 'x', d: null };
  assert.deepEqual(readPlayLinks(JSON.stringify(odd)), {});
});

test('a flows event is news for the draft it names, and for every page when it names none', () => {
  const flows = (slug: string | null) => ({ event: 'flows', data: JSON.stringify({ slug }) });
  assert.equal(flowsChanged(flows('cart'), 'cart'), true);
  assert.equal(flowsChanged(flows(null), 'cart'), true);
  assert.equal(flowsChanged(flows('checkout'), 'cart'), false);
  assert.equal(flowsChanged({ ...flows('cart'), event: 'job' }, 'cart'), false);
  assert.equal(flowsChanged({ event: 'flows', data: 'not json' }, 'cart'), false);
});
