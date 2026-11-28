import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SHELL_KEYS,
  type ShellKeyLike,
  shellKeyOf,
} from '../../../../client/channel/canvas-protocol.ts';
import { EDIT_KEYS } from '../../../../client/channel/edit-protocol.ts';
import { keyOf } from '../../../../client/frame/edit/keys.ts';
import {
  boardShortcutOf,
  editKeyOf,
  historyKeyOf,
} from '../../../../client/studio/edit/select/keys.ts';
import {
  isMac,
  keyNames,
  SHORTCUT_GROUPS,
  SHORTCUTS,
  shortcutHint,
  shortcutSections,
} from '../../../../client/studio/shell/shortcuts.ts';
import { SHORTCUT_ROWS } from '../../../../src/studio/views/shortcuts.ts';

/** Texts as their keys, as the page shows a key it was not sent. */
const say = (key: string): string => key;

/** The key press a table entry describes; `Mod` is Ctrl. Digits, letters and arrows carry their `code`. */
function pressOf(combo: string): ShellKeyLike {
  const parts = combo.split('+');
  const key = parts[parts.length - 1] ?? '';
  return {
    key,
    code: /^[0-9]$/.test(key)
      ? `Digit${key}`
      : /^[A-Za-z]$/.test(key)
        ? `Key${key.toUpperCase()}`
        : key.startsWith('Arrow')
          ? key
          : '',
    ctrlKey: parts.includes('Mod') || parts.includes('Ctrl'),
    metaKey: false,
    altKey: parts.includes('Alt'),
    shiftKey: parts.includes('Shift'),
  };
}

const ids = SHORTCUTS.map((item) => item.id);
/** The rows the board hears through `boardShortcutOf` (plan 31). */
const BOARD_ROWS: readonly string[] = [
  'board-nudge',
  'align-left',
  'align-right',
  'align-centre',
  'align-top',
  'align-bottom',
  'align-middle',
  'distribute-across',
  'distribute-down',
  'tidy',
];
const screenKeys: readonly string[] = SHELL_KEYS;

test('every screen key and every editor key is listed once', () => {
  for (const key of [...SHELL_KEYS, ...EDIT_KEYS]) {
    assert.equal(ids.filter((id) => id === key).length, 1, key);
  }
  assert.equal(new Set(ids).size, ids.length, 'no shortcut is listed twice');
});

test('the screen keys of the table are the keys the screen hears', () => {
  const listed = SHORTCUTS.filter((item) => screenKeys.includes(item.id));
  assert.equal(listed.length, SHELL_KEYS.length);
  for (const item of listed) {
    for (const combo of item.keys) assert.equal(shellKeyOf(pressOf(combo)), item.id, combo);
  }
});

test('the editor keys of the table are the keys the page and the frame hear', () => {
  for (const item of SHORTCUTS.filter((entry) => entry.group === 'structure')) {
    for (const combo of item.keys) assert.equal(editKeyOf(pressOf(combo)), item.id, combo);
  }
  for (const item of SHORTCUTS.filter((entry) => entry.group === 'history')) {
    for (const combo of item.keys) assert.equal(historyKeyOf(pressOf(combo)), item.id, combo);
  }
  for (const id of ['clear', 'parent', 'child'] as const) {
    const item = SHORTCUTS.find((entry) => entry.id === id);
    assert.ok(item);
    for (const combo of item.keys) assert.equal(keyOf(pressOf(combo)), id, combo);
  }
});

test('every shortcut has a group the list shows, a text key and at least one way to press', () => {
  for (const item of SHORTCUTS) {
    assert.ok(SHORTCUT_GROUPS.includes(item.group), item.id);
    assert.match(item.label, /^shortcuts\.[a-z-]+$/, item.id);
    assert.ok(item.keys.length > 0, item.id);
  }
});

test('Ctrl reads Cmd and Alt reads Option on a Mac; arrows and Esc read as people know them', () => {
  assert.equal(isMac('MacIntel'), true);
  assert.equal(isMac('iPhone'), true);
  assert.equal(isMac('Win32'), false);
  assert.equal(isMac('Linux x86_64'), false);
  assert.deepEqual(keyNames('Mod+Shift+Z', false, say), ['Ctrl', 'Shift', 'Z']);
  assert.deepEqual(keyNames('Mod+Shift+Z', true, say), ['Cmd', 'Shift', 'Z']);
  assert.deepEqual(keyNames('Alt+ArrowUp', true, say), ['Option', '↑']);
  assert.deepEqual(keyNames('Escape', false, say), ['Esc']);
  assert.deepEqual(keyNames('Mod+\\', false, say), ['Ctrl', '\\']);
  // Ctrl+Y stays Ctrl on a Mac, where Cmd+Y is no redo.
  assert.deepEqual(keyNames('Ctrl+Y', true, say), ['Ctrl', 'Y']);
  // Words that are not a key's name are texts.
  assert.deepEqual(keyNames('Space+Drag', false, say), ['Space', 'shortcuts.key.drag']);
  assert.deepEqual(keyNames('ContextMenu', false, say), ['shortcuts.key.menu']);
});

test('the list shows every group in order, with every shortcut once', () => {
  const all = shortcutSections('', false, say);
  assert.deepEqual(
    all.map((section) => section.group),
    [...SHORTCUT_GROUPS],
  );
  const lines = all.flatMap((section) => section.lines.map((line) => line.id));
  assert.deepEqual(lines.toSorted(), [...ids].sort());
});

test('the search keeps what matches every word, in the texts or in the keys', () => {
  const texts = (key: string): string =>
    key === 'shortcuts.wrap' ? 'Wrap in a stack' : key === 'shortcuts.unwrap' ? 'Unwrap' : key;
  const idsOf = (query: string): string[] =>
    shortcutSections(query, false, texts).flatMap((section) =>
      section.lines.map((line) => line.id),
    );
  assert.deepEqual(idsOf('WRAP'), ['wrap', 'unwrap']);
  assert.deepEqual(idsOf('wrap stack'), ['wrap']);
  assert.deepEqual(idsOf('shift+g'), ['unwrap']);
  assert.deepEqual(idsOf('nothing like this'), []);
});

test('every row of the shared table is a screen key, an editor key or a gesture', () => {
  const gestures = ['add', 'zoom-wheel', 'pan', 'board-rect', 'board-free', 'board-axis'];
  const allowed: readonly string[] = [...SHELL_KEYS, ...EDIT_KEYS, ...gestures, ...BOARD_ROWS];
  for (const row of SHORTCUT_ROWS) assert.ok(allowed.includes(row.id), row.id);
  assert.deepEqual(
    SHORTCUTS.map((item) => item.id),
    SHORTCUT_ROWS.map((row) => row.id),
  );
});

test('every key of a board row does what the row says to selected things (plan 31)', () => {
  const hows: Readonly<Record<string, string>> = {
    'align-left': 'left',
    'align-right': 'right',
    'align-centre': 'centre',
    'align-top': 'top',
    'align-bottom': 'bottom',
    'align-middle': 'middle',
    'distribute-across': 'across',
    'distribute-down': 'down',
    tidy: 'tidy',
  };
  for (const row of SHORTCUT_ROWS.filter((one) => BOARD_ROWS.includes(one.id))) {
    for (const combo of row.keys) {
      const got = boardShortcutOf(pressOf(combo));
      if (row.id === 'board-nudge') assert.equal(got?.kind, 'nudge', combo);
      else assert.deepEqual(got, { kind: 'arrange', how: hows[row.id] }, combo);
    }
  }
});

test('the context menu reads its key hint from the same table', () => {
  assert.equal(shortcutHint('duplicate', false, say), 'Ctrl+D');
  assert.equal(shortcutHint('duplicate', true, say), 'Cmd+D');
  assert.equal(shortcutHint('move-up', false, say), 'Alt+↑');
  assert.equal(shortcutHint('menu', false, say), 'Shift+F10');
  assert.equal(shortcutHint('wrap-stack', false, say), null);
});

test('the Claude keys of the table are the keys the page and the frame hear (plan 19)', () => {
  const listed = SHORTCUTS.filter((entry) => entry.group === 'claude');
  assert.deepEqual(
    listed.map((item) => item.id),
    ['ask', 'variant-prev', 'variant-next'],
  );
  for (const item of listed) {
    for (const combo of item.keys) {
      assert.equal(editKeyOf(pressOf(combo)), item.id, combo);
      assert.equal(keyOf(pressOf(combo)), item.id, combo);
    }
  }
});
