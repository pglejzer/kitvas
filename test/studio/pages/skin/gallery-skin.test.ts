import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIN_GALLERY } from '../../../../src/studio/pages/skin/pages/gallery.ts';
import { PAGE_RULES } from '../../../../src/studio/pages/skin/pages/index.ts';

test("the picture fills its box at the card's proportion, from the top", () => {
  assert.match(SKIN_GALLERY, /\.gallery-thumb \{[^}]*aspect-ratio: 16 \/ 11;/);
  assert.match(
    SKIN_GALLERY,
    /\.gallery-picture \{[^}]*width: 100%;[^}]*height: 100%;[^}]*object-fit: cover;[^}]*object-position: top;/,
  );
});

test('no rule is left for groups, the iframe or the thumbnail scale', () => {
  assert.doesNotMatch(SKIN_GALLERY, /gallery-group|iframe|--thumb-scale|data-fluid/);
});

test("the kit link sits above the card's link", () => {
  assert.match(SKIN_GALLERY, /\.gallery-kit \{[^}]*position: relative;[^}]*z-index: 1;/);
});

test("the card's menu shows on hover, focus and while open, and always without a hover", () => {
  assert.match(SKIN_GALLERY, /\.card-menu > summary \{[^}]*opacity: 0;/);
  assert.match(
    SKIN_GALLERY,
    /:focus-within > \.card-menu > summary,\s*\.card-menu\[open\] > summary/,
  );
  assert.match(SKIN_GALLERY, /@media \(hover: none\) \{\s*\.card-menu > summary \{ opacity: 1; \}/);
});

test('the grid is one fluid rule, and two columns below 40rem', () => {
  assert.match(
    PAGE_RULES,
    /\.lib-grid \{[^}]*repeat\(auto-fill, minmax\(min\(240px, 100%\), 1fr\)\)/,
  );
  assert.match(
    PAGE_RULES,
    /@media \(max-width: 40rem\) \{\s*\.lib-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/,
  );
});

test('no fold is left: the switch of the start commands asks for scripting itself', () => {
  assert.doesNotMatch(PAGE_RULES, /data-fold|start-more/);
  assert.match(PAGE_RULES, /@media \(scripting: none\) \{\s*\.start-seg \{ display: none; \}/);
  assert.match(PAGE_RULES, /@media \(scripting: enabled\) \{\s*\.start-choice:not\(\[data-on\]\)/);
});
