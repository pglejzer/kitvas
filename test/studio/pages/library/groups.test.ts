import assert from 'node:assert/strict';
import { test } from 'node:test';
import { html } from '../../../../src/studio/pages/html.ts';
import { cardGroups, GROUP_CARDS } from '../../../../src/studio/pages/library/groups.ts';
import { t } from '../../../helpers/translate.ts';

const cards = (count: number) => Array.from({ length: count }, (_, i) => html`<li>boat ${i}</li>`);
const group = (count: number): string =>
  cardGroups(t, [{ id: 'docked', title: 'Docked', cards: cards(count) }]).text;

test('a group of twelve shows all its cards with no fold', () => {
  const text = group(GROUP_CARDS);
  assert.equal(GROUP_CARDS, 12);
  assert.ok(
    text.startsWith(
      '<section class="lib-group" aria-labelledby="group-docked"><h2 id="group-docked">Docked<span class="k-count">12</span></h2><ul class="lib-grid" role="list">',
    ),
  );
  assert.equal(text.match(/<li>/g)?.length, 12);
  assert.ok(!text.includes('<details'));
});

test('the thirteenth card is folded under "Show 1 more"', () => {
  const text = group(13);
  const [first = '', rest = ''] = text.split('<details class="lib-more" id="more-docked">');
  assert.equal(first.match(/<li>/g)?.length, 12);
  assert.equal(rest.match(/<li>/g)?.length, 1);
  assert.ok(rest.startsWith('<summary class="k-btn">Show 1 more</summary>'));
  assert.ok(text.includes('<span class="k-count">13</span>'));
});

test('a group with no card is left out', () => {
  assert.equal(group(0), '');
});
