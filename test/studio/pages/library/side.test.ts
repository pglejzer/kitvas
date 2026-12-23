import assert from 'node:assert/strict';
import { test } from 'node:test';
import { librarySide } from '../../../../src/studio/pages/library/side.ts';

const side = librarySide({
  search: 'Search boats',
  label: 'Which boats',
  groups: [
    { title: null, links: [{ href: '/', label: 'All <boats>', count: 3, current: true }] },
    {
      title: 'Size',
      links: [
        { href: '/?size=small', label: 'Small', count: 2, current: false, note: 'Only small' },
      ],
    },
    { title: 'Empty', links: [] },
  ],
}).text;

test('the side has a search field and a named list of links, the current one marked', () => {
  assert.ok(
    side.includes('data-library-search placeholder="Search boats" aria-label="Search boats"'),
  );
  assert.ok(side.includes('<nav class="lib-nav" data-library-nav aria-label="Which boats">'));
  assert.ok(
    side.includes(
      '<a class="lib-link" href="/" aria-current="true"><span class="k-clip">All &lt;boats&gt;</span><span class="k-meta">3</span></a>',
    ),
  );
  assert.ok(side.includes('<a class="lib-link" href="/?size=small" title="Only small">'));
});

test('the first group has no title, and a group without links is left out', () => {
  assert.equal(side.match(/class="lib-nav-group"/g)?.length, 2);
  assert.equal(side.match(/<h2/g)?.length, 1);
  assert.ok(side.includes('<h2 class="lib-nav-title">Size</h2>'));
  assert.ok(!side.includes('Empty'));
});
