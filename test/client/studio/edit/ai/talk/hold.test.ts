// The hold while a message is at work: which parts rest, what the frames hear, and its end.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditStudioBody } from '../../../../../../client/channel/edit-protocol.ts';
import { isHeld, mountHold } from '../../../../../../client/studio/edit/ai/talk/hold.ts';
import type { EditorContext } from '../../../../../../client/studio/edit/context.ts';
import { createStore } from '../../../../../../client/studio/edit/store.ts';
import { heard, message, nobody } from './message-setup.ts';

/** The editor in Edit with one part that rests and one open menu, and what every card was sent. */
function setup() {
  const store = createStore('shop');
  store.set({ on: true, listening: heard, selection: ['sections/Hero:section'] });
  const part = { inert: false };
  const menu = { open: true };
  const marks = new Set<string>();
  /** The selectors the parts were looked up by. */
  const asked: string[] = [];
  const main = {
    toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name)),
    querySelectorAll: (selector: string) => {
      if (selector.includes('[open]')) return [menu];
      asked.push(selector);
      return [part];
    },
  };
  const sent: EditStudioBody[] = [];
  const bridge = { send: (body: EditStudioBody) => sent.push(body) };
  mountHold({ main, store, bridge } as unknown as EditorContext);
  return { store, part, menu, marks, asked, sent };
}

test('the editor is held in Edit while a message is at work, and never in Preview', () => {
  const requests = [message()];
  assert.equal(isHeld({ on: true, requests, listening: heard }), true);
  assert.equal(isHeld({ on: false, requests, listening: heard }), false);
  assert.equal(isHeld({ on: true, requests: [], listening: heard }), false);
  const waiting = [message({ status: 'waiting' })];
  assert.equal(isHeld({ on: true, requests: waiting, listening: heard }), true);
  assert.equal(isHeld({ on: true, requests: waiting, listening: nobody }), false);
});

test('a hold rests the parts, tells every card once and closes the open menus', () => {
  const { store, part, menu, marks, sent } = setup();
  store.set({ menu: { id: null, x: 1, y: 1 } });
  assert.deepEqual(sent, []);
  store.set({ requests: [message({ status: 'waiting' })] });
  assert.equal(part.inert, true);
  assert.ok(marks.has('data-held'));
  assert.equal(menu.open, false);
  assert.equal(store.get().menu, null);
  // The tool takes the message: the same hold goes on.
  store.set({ requests: [message()] });
  assert.deepEqual(sent, [{ type: 'held', on: true }]);
});

test('the end of the hold frees the parts and leaves the selection as it was', () => {
  const { store, part, marks, sent } = setup();
  store.set({ requests: [message()] });
  store.set({ requests: [message({ status: 'answered' })] });
  assert.equal(part.inert, false);
  assert.ok(!marks.has('data-held'));
  assert.deepEqual(sent.at(-1), { type: 'held', on: false });
  assert.deepEqual(store.get().selection, ['sections/Hero:section']);
});

test('the panes that edit rest, and the Chat pane, the tabs and the mode switch do not', () => {
  const { store, asked } = setup();
  store.set({ requests: [message()] });
  const rests = asked[0]?.split(', ') ?? [];
  for (const part of ['.rail-nav', 'aside[data-side="left"]', '[data-pane="properties"]']) {
    assert.ok(rests.includes(part), part);
  }
  const all = rests.join(' ');
  for (const free of ['"ai"', 'aside[data-side="right"]', 'side-tabs', 'data-shell-mode']) {
    assert.ok(!all.includes(free), free);
  }
});
