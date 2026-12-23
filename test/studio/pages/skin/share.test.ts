// The people's colours: white letters read on each, and each stands out on both panels.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastRatio, parseColour } from '../../../../src/shared/values/colour.ts';
import { PEOPLE_TONES } from '../../../../src/shared/values/share.ts';
import { SKIN_EDITOR_SHARE } from '../../../../src/studio/pages/skin/editor/shell/share.ts';
import { THEME_COLORS } from '../../../../src/studio/theme/tokens.ts';

const colour = (hex: string) => {
  const parsed = parseColour(hex);
  assert.ok(parsed, hex);
  return parsed;
};

test('every tone takes white text and shows on the light and the dark panel', () => {
  for (const tone of PEOPLE_TONES) {
    assert.ok(contrastRatio(colour(tone), colour('#ffffff')) >= 4.5, `${tone} with white`);
    for (const theme of ['light', 'dark'] as const) {
      const panel = THEME_COLORS[theme].panel;
      assert.ok(contrastRatio(colour(tone), colour(panel)) >= 3, `${tone} on ${theme}`);
    }
  }
});

test('a phone draws no resting Share, and a shared bar gives way by rules of its own', () => {
  const phone = SKIN_EDITOR_SHARE.split('@media (max-width: 767.98px)')[1] ?? '';
  assert.ok(phone.includes('.bar-share.k-btn-line { display: none; }'));
  const parts = [
    '.share-word',
    '.share-bar-discs',
    '> .k-count',
    '.bar-sep',
    '[data-bar-comments]:not([hidden])) [data-bar-findings]',
  ];
  for (const part of parts) {
    assert.ok(phone.includes(part), part);
  }
});

test('each tone is one rule out of the list', () => {
  for (const [index, tone] of PEOPLE_TONES.entries()) {
    assert.ok(SKIN_EDITOR_SHARE.includes(`[data-tone="${index}"] { --who: ${tone}; }`), tone);
  }
});
