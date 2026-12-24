import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editBlock } from '../../../src/studio/pages/editor/editor-bar.ts';
import { html } from '../../../src/studio/pages/html.ts';
import { pausedView } from '../../../src/studio/pages/paused.ts';
import { page } from '../../../src/studio/pages/shell.ts';
import { SKIN_EDITOR_BAR } from '../../../src/studio/pages/skin/editor/shell/bar.ts';
import { SKIN_EDITOR_BODY } from '../../../src/studio/pages/skin/editor/shell/body.ts';
import { SKIN_EDITOR_PHONE } from '../../../src/studio/pages/skin/editor/shell/phone.ts';
import { t } from '../../helpers/translate.ts';

// The screen's own rules; what an area's rules may hold at all is in skin/area-rules.test.ts.
const SKIN = SKIN_EDITOR_BODY;

test('only the latest built version, outside compare, can be edited; else the reason', () => {
  const latest = { built: true, version: 3, latest: 3, compare: null };
  assert.equal(editBlock(latest), null);
  assert.equal(editBlock({ ...latest, version: 2 }), 'old');
  assert.equal(editBlock({ ...latest, built: false }), 'unbuilt');
  assert.equal(editBlock({ ...latest, compare: 2 }), 'compare');
  // The original of a rework is a comparison too.
  assert.equal(editBlock({ ...latest, compare: 0 }), 'compare');
  // Comparing is named first: stopping it is the one step to take.
  assert.equal(editBlock({ built: false, version: 1, latest: 3, compare: 2 }), 'compare');
});

test('the screen chrome drops the studio links, marks the body and keeps the paused view', () => {
  const frame = {
    title: 'Shop',
    nonce: 'N',
    skin: '',
    nav: { t, current: null },
    body: html`<main></main>`,
  };
  const screen = page({ ...frame, chrome: 'screen' });
  assert.ok(screen.includes('<body class="screen">'));
  assert.ok(!screen.includes('<header class="k-bar">'));
  assert.ok(screen.includes(pausedView(t).text));
  const plain = page(frame);
  assert.ok(plain.includes('<header class="k-bar">'));
  assert.ok(!plain.includes('class="screen"'));
});

test('the window never scrolls: the screen is the bar over a body that fills the rest', () => {
  assert.match(SKIN, /html:has\(> body\.screen\) \{[^}]*overflow: hidden/);
  assert.match(SKIN, /body\.screen \{[^}]*height: 100dvh;[^}]*overflow: hidden;/);
  assert.match(
    SKIN,
    /\.side-screen \{[^}]*grid-template-rows: var\(--st-size-bar\) minmax\(0, 1fr\)/,
  );
  // The rail, the left panel, the canvas, the right panel; the panels' widths come from the script.
  assert.ok(SKIN.includes('grid-template-columns: var(--st-size-rail) auto minmax(0, 1fr) auto;'));
  assert.ok(SKIN.includes('width: var(--side-left, var(--st-size-left));'));
  assert.ok(SKIN.includes('width: var(--side-right, var(--st-size-right));'));
  // A pane host never scrolls itself: what it holds scrolls in one `.k-scroll`.
  assert.match(
    SKIN,
    /\.side-panel > \[data-pane\] \{[^}]*flex-direction: column;[^}]*overflow: hidden;/,
  );
});

test('a folded left panel takes no room and a folded right one is its rail; below 1100 px they open over the canvas', () => {
  assert.ok(
    SKIN.includes(
      '.side-panel[data-side="left"][data-folded] { width: 0; margin-left: 0; visibility: hidden; }',
    ),
  );
  assert.ok(
    SKIN.includes('.side-panel[data-side="right"][data-folded] { width: var(--st-size-rail); }'),
  );
  const narrow = SKIN.split('@media (max-width: 1099.98px)')[1] ?? '';
  assert.match(narrow, /\.side-panel\[data-overlay\]\[data-side\] \{[^}]*position: absolute;/);
  assert.ok(narrow.includes('.side-grip[data-grip] { display: none; }'));
});

test('a panel moves only while the script marks the screen, so a drag and a resize take effect at once', () => {
  assert.match(SKIN, /\.side-screen\[data-moving\] \.side-panel \{\s*transition:/);
  const still = SKIN.replaceAll(/\.side-screen\[data-moving\][^{]*\{[^}]*\}/g, '');
  assert.doesNotMatch(still, /\.side-panel[^{]*\{[^}]*transition/);
});

test('an overlay is placed against the body, not against the column it had', () => {
  const narrow = SKIN.split('@media (max-width: 1099.98px)')[1] ?? '';
  assert.match(narrow, /\.side-panel\[data-overlay\]\[data-side\] \{[^}]*grid-area: auto;/);
});

test('below 768 px the bar splits around the body and the switch is not drawn', () => {
  const phone = SKIN_EDITOR_PHONE.split('@media (max-width: 767.98px)')[1] ?? '';
  assert.ok(phone.length > 0);
  assert.match(phone, /\.bar-editor \{[^}]*display: contents;/);
  assert.match(phone, /\.side-screen \{[^}]*grid-template-areas: "top" "body" "foot";/);
  assert.match(phone, /\.k-bar-mid \{[^}]*display: none;/);
  // `.bar-in-edit` is the session line (`.bar-session`) and the undo and redo group.
  for (const gone of [
    '.bar-crumb',
    '.bar-slash',
    '.bar-in-edit',
    '.bar-save',
    '[data-edit-unsave]',
    '[data-shell="compare"]',
  ]) {
    assert.ok(phone.includes(gone), gone);
  }
});

test('below 768 px the buttons of the bottom bar sit closer and keep the target size', () => {
  const phone = SKIN_EDITOR_PHONE.split('@media (max-width: 767.98px)')[1] ?? '';
  assert.match(phone, /\.bar-editor > \.k-bar-end \{ gap: var\(--st-space-2\); \}/);
  assert.match(
    phone,
    /\.bar-editor > \.k-bar-end \.k-btn \{ min-width: var\(--st-size-target\); padding: 0 var\(--st-space-6\); \}/,
  );
});

test('below 768 px the rails go, a panel over the canvas is a sheet at the bottom, and the toast stands above the bar', () => {
  const phone = SKIN_EDITOR_PHONE.split('@media (max-width: 767.98px)')[1] ?? '';
  // The left rail, and the right panel while it is its rail.
  assert.match(
    phone,
    /\.rail-nav, \.side-panel\[data-side="right"\]:not\(\[data-overlay\]\) \{[^}]*display: none;/,
  );
  assert.match(
    phone,
    /\.side-panel\[data-overlay\]\[data-side\] \{[^}]*bottom: 0;[^}]*max-height: 70%;/,
  );
  assert.ok(phone.includes('[data-bar-notes][hidden]'));
  // Every toast of the screen: the editor's note and the trash's message.
  assert.match(phone, /\.screen \.k-toast \{[^}]*bottom: calc\(var\(--st-size-bar\)/);
});

test('every phone rule is inside the phone query, so the desktop editor reads none of them', () => {
  const outside = SKIN_EDITOR_PHONE.replace(/@media \(max-width: 767\.98px\) \{[\s\S]*\}\s*$/, '');
  assert.doesNotMatch(outside, /\{/);
});

test('the bar has a width step for a window of 768 to 979 px', () => {
  const steps = [...SKIN_EDITOR_BAR.matchAll(/@container editor-bar \(max-width: (\d+)px\)/g)].map(
    (m) => Number(m[1]),
  );
  assert.ok(
    steps.some((px) => px >= 768 && px < 979),
    steps.join(', '),
  );
});

test('the last step of the bar, under 840 px, drops Compare and the room Edit has over its word', () => {
  const last = SKIN_EDITOR_BAR.split('@container editor-bar ').at(-1) ?? '';
  assert.match(last, /^\(max-width: 839px\)/);
  assert.match(last, /\.bar-editor \[data-shell="compare"\] \{ display: none; \}/);
  assert.match(last, /\.bar-modes > button \{ min-width: 0; \}/);
});
