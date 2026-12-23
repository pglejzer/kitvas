import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIN_EDITOR_LENS } from '../../../../src/studio/pages/skin/editor/canvas/lens.ts';
import { SKIN_EDITOR_OPTIONS } from '../../../../src/studio/pages/skin/editor/canvas/options.ts';
import { SKIN_EDITOR_STAGE } from '../../../../src/studio/pages/skin/editor/canvas/stage.ts';
import { SKIN_EDITOR_BODY } from '../../../../src/studio/pages/skin/editor/shell/body.ts';

const SKIN = SKIN_EDITOR_STAGE + SKIN_EDITOR_LENS + SKIN_EDITOR_OPTIONS;

test('a screen that carries the opening mark is unseen, every part of it, so a reload shows it once', () => {
  // Shown as the page script set them, the panes, the bars, the draft and its frame came in five
  // steps on every load. Opacity: a part that sets its own visibility would show all the same.
  assert.ok(SKIN_EDITOR_BODY.includes('\n.side-screen[data-opening] > * { opacity: 0; }'));
  assert.ok(!SKIN_EDITOR_STAGE.includes('data-wait'));
});

test('what rests while a message is at work is fainter by one rule, the board left as it is', () => {
  const rule = '.side-screen[data-held] [inert]:not(.stage-board, [inert] *) { opacity: 0.45; }';
  assert.ok(SKIN_EDITOR_BODY.includes(rule));
});

test('at step 4 the pill row stands under the Lens pill and the canvas starts under it', () => {
  assert.match(
    SKIN,
    /\.stage-canvas\[data-fit="4"\] \[data-shell="dock"\] \{[^}]*left: var\(--st-space-12\);/,
  );
  assert.match(SKIN, /\.stage-canvas\[data-fit="4"\][^{]*\.stage-scroll \{[^}]*top:/);
  // The state pill stands at the left there: its menu opens from its left edge, inside the window.
  assert.match(
    SKIN,
    /\.stage-canvas\[data-fit="4"\] \.pill-state > \.pill-sizes \{ right: auto; left: 0; \}/,
  );
});

test('step 4 keeps every narrowing of step 3', () => {
  assert.doesNotMatch(SKIN, /\[data-fit="3"\](?![^{]*\[data-fit="4"\])[^{]*\{/);
});
