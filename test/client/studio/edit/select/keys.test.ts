import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditKey } from '../../../../../client/channel/edit-protocol.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import {
  actionOfKey,
  boardShortcutOf,
  type CodeLike,
  editKeyOf,
  historyKeyOf,
  isTextTarget,
  type KeyLike,
  mountKeys,
  offReason,
  resolveKey,
} from '../../../../../client/studio/edit/select/keys.ts';
import { createStore } from '../../../../../client/studio/edit/store.ts';
import type { ActionState } from '../../../../../client/studio/edit/structure/actions.ts';
import { SHORTCUT_ROWS } from '../../../../../src/studio/views/shortcuts.ts';
import { standing } from '../../../frame/fake-page.ts';
import { heard, message } from '../ai/talk/message-setup.ts';

const press = (key: string, extra: Partial<KeyLike> = {}): KeyLike => ({
  key,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...extra,
});

test('each key of the spec gives its structure key', () => {
  const cases: [KeyLike, EditKey][] = [
    [press('Delete'), 'delete'],
    [press('Backspace'), 'delete'],
    [press('d', { ctrlKey: true }), 'duplicate'],
    [press('D', { metaKey: true }), 'duplicate'],
    [press('c', { ctrlKey: true }), 'copy'],
    [press('x', { ctrlKey: true }), 'cut'],
    [press('v', { metaKey: true }), 'paste'],
    [press('ArrowUp', { altKey: true }), 'move-up'],
    [press('ArrowDown', { altKey: true }), 'move-down'],
    [press('g', { ctrlKey: true }), 'wrap'],
    [press('G', { ctrlKey: true, shiftKey: true }), 'unwrap'],
    [press('F10', { shiftKey: true }), 'menu'],
    [press('ContextMenu'), 'menu'],
    [press('a', { ctrlKey: true }), 'select-all'],
    [press('A', { metaKey: true }), 'select-all'],
  ];
  for (const [event, key] of cases) assert.equal(editKeyOf(event), key, event.key);
});

test('other keys and other modifier mixes give nothing', () => {
  assert.equal(editKeyOf(press('a')), null);
  assert.equal(editKeyOf(press('a', { ctrlKey: true, shiftKey: true })), null);
  assert.equal(editKeyOf(press('a', { ctrlKey: true, altKey: true })), null);
  assert.equal(editKeyOf(press('F10')), null);
  assert.equal(editKeyOf(press('d')), null);
  assert.equal(editKeyOf(press('ArrowUp')), null);
  assert.equal(editKeyOf(press('c', { ctrlKey: true, shiftKey: true })), null);
  assert.equal(editKeyOf(press('d', { ctrlKey: true, altKey: true })), null);
  assert.equal(editKeyOf(press('Delete', { ctrlKey: true })), null);
  // Undo and redo are the history's keys (mode.ts), not this file's.
  assert.equal(editKeyOf(press('z', { ctrlKey: true })), null);
});

test('every structure key but the menu key maps to an action', () => {
  assert.equal(actionOfKey('delete'), 'delete');
  assert.equal(actionOfKey('duplicate'), 'duplicate');
  assert.equal(actionOfKey('copy'), 'copy');
  assert.equal(actionOfKey('cut'), 'cut');
  assert.equal(actionOfKey('paste'), 'paste');
  assert.equal(actionOfKey('move-up'), 'move-up');
  assert.equal(actionOfKey('move-down'), 'move-down');
  assert.equal(actionOfKey('wrap'), 'wrap-stack');
  assert.equal(actionOfKey('unwrap'), 'unwrap');
  assert.equal(actionOfKey('menu'), null);
  assert.equal(actionOfKey('undo'), null);
  // Select-all changes the selection; it is no action of the menu.
  assert.equal(actionOfKey('select-all'), null);
});

test('nothing happens in a text field, a select, a textarea or contenteditable', () => {
  assert.equal(isTextTarget({ tagName: 'INPUT' }), true);
  assert.equal(isTextTarget({ tagName: 'textarea' }), true);
  assert.equal(isTextTarget({ tagName: 'SELECT' }), true);
  assert.equal(isTextTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTextTarget({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(isTextTarget({ tagName: 'BUTTON' }), false);
  assert.equal(isTextTarget(null), false);
});

const ACTIONS: ActionState[] = [
  { id: 'delete', enabled: false, reason: 'section-root' },
  { id: 'duplicate', enabled: true, reason: null },
  { id: 'wrap-stack', enabled: true, reason: null },
];

test('a key runs its action only when the action is on', () => {
  assert.equal(resolveKey('duplicate', ACTIONS), 'duplicate');
  assert.equal(resolveKey('wrap', ACTIONS), 'wrap-stack');
  assert.equal(resolveKey('delete', ACTIONS), null);
  assert.equal(resolveKey('paste', ACTIONS), null);
});

test('a key whose action is off has the reason to say; any other key has none', () => {
  assert.equal(offReason('delete', ACTIONS), 'section-root');
  assert.equal(offReason('duplicate', ACTIONS), null);
  // An action the list does not hold, and keys without an action.
  assert.equal(offReason('paste', ACTIONS), null);
  assert.equal(offReason('menu', ACTIONS), null);
  assert.equal(offReason('select-all', ACTIONS), null);
  assert.equal(offReason('undo', ACTIONS), null);
});

test('the menu key opens the menu whatever the actions are', () => {
  assert.equal(resolveKey('menu', []), 'menu');
  assert.equal(resolveKey('menu', ACTIONS), 'menu');
});

test('undo and redo on the page take the same keys as in the frame', () => {
  assert.equal(historyKeyOf(press('z', { ctrlKey: true })), 'undo');
  assert.equal(historyKeyOf(press('z', { metaKey: true })), 'undo');
  assert.equal(historyKeyOf(press('Z', { ctrlKey: true, shiftKey: true })), 'redo');
  assert.equal(historyKeyOf(press('y', { ctrlKey: true })), 'redo');
  assert.equal(historyKeyOf(press('z')), null);
  assert.equal(historyKeyOf(press('z', { ctrlKey: true, altKey: true })), null);
  assert.equal(historyKeyOf(press('g', { ctrlKey: true })), null);
});

test('the page hears the ask key and the variant arrows as the frame does (plan 19)', () => {
  assert.equal(editKeyOf(press('k', { ctrlKey: true })), 'ask');
  assert.equal(editKeyOf(press('K', { metaKey: true })), 'ask');
  assert.equal(editKeyOf(press('ArrowLeft')), 'variant-prev');
  assert.equal(editKeyOf(press('ArrowRight')), 'variant-next');
  assert.equal(editKeyOf(press('k', { ctrlKey: true, shiftKey: true })), null);
  assert.equal(editKeyOf(press('k', { ctrlKey: true, altKey: true })), null);
  assert.equal(editKeyOf(press('k')), null);
  assert.equal(editKeyOf(press('ArrowLeft', { altKey: true })), null);
  assert.equal(editKeyOf(press('ArrowRight', { shiftKey: true })), null);
  assert.equal(editKeyOf(press('ArrowLeft', { ctrlKey: true })), null);
});

test('the new keys run no element action: the ask bar and the variant pill answer them', () => {
  for (const key of ['ask', 'variant-prev', 'variant-next'] as const) {
    assert.equal(actionOfKey(key), null);
    assert.equal(resolveKey(key, []), null);
    assert.equal(offReason(key, []), null);
  }
});

test('while a message is at work the page takes the editor keys and does nothing with them', () => {
  const store = createStore('shop');
  store.set({ on: true, listening: heard, requests: [message()] });
  const listeners: ((event: unknown) => void)[] = [];
  let undone = 0;
  const history = {
    undo: () => {
      undone += 1;
      return Promise.resolve();
    },
  };
  const document = {
    addEventListener: (_type: string, listener: (event: unknown) => void) =>
      listeners.push(listener),
  };
  /** Presses a key on the page; whether the browser's own answer to it was prevented. */
  const fire = (event: KeyLike): boolean => {
    let prevented = false;
    const preventDefault = (): void => {
      prevented = true;
    };
    for (const listener of listeners) listener({ ...event, target: null, preventDefault });
    return prevented;
  };
  standing({ document, HTMLElement: class {} }, () => {
    mountKeys({ store, history, bridge: { on: () => undefined } } as unknown as EditorContext);
    const undo = press('z', { ctrlKey: true });
    for (const event of [undo, press('Delete'), press('d', { ctrlKey: true })]) {
      assert.equal(fire(event), true, event.key);
    }
    assert.equal(fire(press('c', { ctrlKey: true })), false, "copy is the browser's");
    assert.equal(fire(press('?')), false, "the screen's own keys go on");
    assert.equal(undone, 0);
    store.set({ requests: [] });
    assert.equal(fire(undo), true);
    assert.equal(undone, 1);
  });
});

const code = (value: string, extra: Partial<KeyLike> = {}): CodeLike => ({
  ...press(value, extra),
  code: value,
});

test('the arrows nudge things, Shift ten times as far; Alt and Ctrl keep their meaning', () => {
  assert.deepEqual(boardShortcutOf(code('ArrowLeft')), { kind: 'nudge', dx: -1, dy: 0 });
  assert.deepEqual(boardShortcutOf(code('ArrowDown', { shiftKey: true })), {
    kind: 'nudge',
    dx: 0,
    dy: 10,
  });
  assert.equal(boardShortcutOf(code('ArrowUp', { altKey: true })), null);
  assert.equal(boardShortcutOf(code('ArrowUp', { ctrlKey: true })), null);
});

test('every board shortcut of the table is a key the page hears, and every one is listed', () => {
  const how: Record<string, string> = {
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
  for (const [id, expected] of Object.entries(how)) {
    const row = SHORTCUT_ROWS.find((one) => one.id === id);
    assert.ok(row, id);
    const parts = (row.keys[0] ?? '').split('+');
    const letter = parts[parts.length - 1] ?? '';
    const event = code(`Key${letter}`, {
      altKey: true,
      shiftKey: parts.includes('Shift'),
      ctrlKey: parts.includes('Mod'),
    });
    assert.deepEqual(boardShortcutOf(event), { kind: 'arrange', how: expected }, id);
  }
  assert.ok(SHORTCUT_ROWS.some((one) => one.id === 'board-nudge'));
});

test('Alt shortcuts align and distribute by the physical key, Ctrl+Alt+T tidies', () => {
  const alt = (value: string, extra: Partial<KeyLike> = {}): CodeLike =>
    // Alt changes `key` on a Mac: the event's `key` is not the letter.
    ({ ...code(value, { altKey: true, ...extra }), key: 'å' });
  const cases: [CodeLike, ReturnType<typeof boardShortcutOf>][] = [
    [alt('KeyA'), { kind: 'arrange', how: 'left' }],
    [alt('KeyD'), { kind: 'arrange', how: 'right' }],
    [alt('KeyH'), { kind: 'arrange', how: 'centre' }],
    [alt('KeyW'), { kind: 'arrange', how: 'top' }],
    [alt('KeyS'), { kind: 'arrange', how: 'bottom' }],
    [alt('KeyV'), { kind: 'arrange', how: 'middle' }],
    [alt('KeyH', { shiftKey: true }), { kind: 'arrange', how: 'across' }],
    [alt('KeyV', { shiftKey: true }), { kind: 'arrange', how: 'down' }],
    [alt('KeyT', { ctrlKey: true }), { kind: 'arrange', how: 'tidy' }],
    [alt('KeyT', { metaKey: true }), { kind: 'arrange', how: 'tidy' }],
  ];
  for (const [event, expected] of cases) {
    assert.deepEqual(boardShortcutOf(event), expected, event.code);
  }
  assert.equal(boardShortcutOf(alt('KeyX')), null);
  assert.equal(boardShortcutOf(alt('KeyA', { shiftKey: true })), null);
  assert.equal(boardShortcutOf(code('KeyA', { ctrlKey: true })), null);
});
