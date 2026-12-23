import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elementIn, pascal } from '../../../src/shared/values/names.ts';

test('an element id is split into the element and the section it is in', () => {
  assert.deepEqual(elementIn('sections/Pricing:section/Stack/Card.2'), {
    element: 'Card',
    section: 'Pricing',
  });
  assert.deepEqual(elementIn('plain'), { element: 'plain', section: '' });
});

test('a part of a component keeps its name, and only a number leaves it', () => {
  assert.equal(elementIn('sections/Pricing:section/Card.Header').element, 'Card.Header');
  assert.equal(elementIn('sections/Pricing:section/Card.Header.2').element, 'Card.Header');
});

test('pascal joins the capitalised parts of a dashed id', () => {
  assert.equal(pascal('hero'), 'Hero');
  assert.equal(pascal('pricing-table'), 'PricingTable');
  assert.equal(pascal('a-b-c'), 'ABC');
});

test('pascal drops empty parts', () => {
  assert.equal(pascal('-hero--card-'), 'HeroCard');
  assert.equal(pascal(''), '');
});
