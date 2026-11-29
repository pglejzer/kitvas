import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIN_EDITOR_LENS } from '../../../../src/studio/pages/skin/editor/canvas/lens.ts';
import { SKIN_EDITOR_OPTIONS } from '../../../../src/studio/pages/skin/editor/canvas/options.ts';
import { SKIN_EDITOR_STAGE } from '../../../../src/studio/pages/skin/editor/canvas/stage.ts';
import { SKIN_EDITOR_BODY } from '../../../../src/studio/pages/skin/editor/shell/body.ts';

const SKIN = SKIN_EDITOR_STAGE + SKIN_EDITOR_LENS + SKIN_EDITOR_OPTIONS;

/** The layer (`z-index`) a skin gives a bar of the canvas in the bar's own rule. */
const layerOf = (skin: string, selector: string): number => {
  const start = skin.indexOf(`\n${selector} {`);
  assert.notEqual(start, -1, `${selector} is defined`);
  const found = /z-index: (\d+);/.exec(skin.slice(start, skin.indexOf('}', start)));
  assert.ok(found, `${selector} has a layer`);
  return Number(found[1]);
};

test('a screen that carries the opening mark is unseen, every part of it, so a reload shows it once', () => {
  // Shown as the page script set them, the panes, the bars, the draft and its frame came in five
  // steps on every load. Opacity: the open options row sets its own visibility, and would show.
  assert.ok(SKIN_EDITOR_BODY.includes('\n.side-screen[data-opening] > * { opacity: 0; }'));
  assert.ok(!SKIN_EDITOR_STAGE.includes('data-wait'));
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

test('the options row lies under the pills, so a menu that a pill opens is never drawn under it', () => {
  // A pill bar is a stacking context: the layer of its menu counts only inside the bar. On the
  // bar's own layer the row, which comes later in the page, drew over the state's menu.
  const row = layerOf(SKIN_EDITOR_OPTIONS, '.opt-row');
  assert.ok(row < layerOf(SKIN_EDITOR_STAGE, '.pill-row'), 'under the state, the width and More');
  assert.ok(row < layerOf(SKIN_EDITOR_LENS, '.pill-lens'), 'under the lens pill and its menu');
});
