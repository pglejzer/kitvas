import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIN_GALLERY } from '../../../../src/studio/pages/skin/pages/gallery.ts';

test("the picture fills its box at the card's proportion, from the top", () => {
  assert.match(SKIN_GALLERY, /\.gallery-thumb \{[^}]*aspect-ratio: 1280 \/ 1050;/);
  assert.match(
    SKIN_GALLERY,
    /\.gallery-picture \{[^}]*width: 100%;[^}]*height: 100%;[^}]*object-fit: cover;[^}]*object-position: top;/,
  );
});

test('no rule is left for groups, the iframe or the thumbnail scale', () => {
  assert.doesNotMatch(SKIN_GALLERY, /gallery-group|iframe|--thumb-scale|data-fluid/);
});

test("the kit link sits above the card's link, as the delete button does", () => {
  assert.match(SKIN_GALLERY, /\.gallery-kit \{[^}]*position: relative;[^}]*z-index: 1;/);
});

test('the grid is one fluid rule, and one column below 40rem', () => {
  assert.match(SKIN_GALLERY, /\.gallery-grid \{[^}]*repeat\(auto-fill, minmax\(240px, 1fr\)\)/);
  assert.match(
    SKIN_GALLERY,
    /@media \(max-width: 40rem\) \{[^@]*\.gallery-grid \{ grid-template-columns: minmax\(0, 1fr\); \}/,
  );
});
