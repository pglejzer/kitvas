// The panel's hover preview (KB-374): it takes back only what it put up itself, never the change
// an edit shows while the build is on its way.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditStudioBody } from '../../../../../../client/channel/edit-protocol.ts';
import { hoverPreview } from '../../../../../../client/studio/edit/props/panel/hover-preview.ts';
import { createStore } from '../../../../../../client/studio/edit/store.ts';
import { gap } from '../../history/history-setup.ts';

function setup() {
  const store = createStore('demo');
  /** The kinds of the messages the bridge got. */
  const sent: string[] = [];
  const bridge = { send: (body: EditStudioBody) => sent.push(body.type) };
  return { store, sent, preview: hoverPreview(bridge, store) };
}

const HOVERED = [gap('8px', '4px')];

test('a hover shows and leaving takes it back', () => {
  const { sent, preview } = setup();
  preview(HOVERED);
  preview(null);
  assert.deepEqual(sent, ['preview', 'unpreview']);
});

test('leaving during the save keeps what the edit shows', () => {
  const { store, sent, preview } = setup();
  preview(HOVERED);
  store.set({ busy: true });
  preview(null);
  assert.deepEqual(sent, ['preview']);
});

test('leaving after the answer keeps it too, also for the value in force', () => {
  const { store, sent, preview } = setup();
  preview(HOVERED);
  store.set({ busy: true });
  store.set({ busy: false });
  // The redraw's blur, then the pointer on the chip that is now pressed: it has no ops.
  preview(null);
  preview([]);
  assert.deepEqual(sent, ['preview']);
});

test('a hover after an edit is taken back again', () => {
  const { store, sent, preview } = setup();
  preview(HOVERED);
  store.set({ busy: true });
  store.set({ busy: false });
  preview(null);
  preview([gap('12px', '8px')]);
  preview(null);
  assert.deepEqual(sent, ['preview', 'preview', 'unpreview']);
});

test('leaving with no hover preview shown sends nothing', () => {
  const { sent, preview } = setup();
  preview(null);
  assert.deepEqual(sent, []);
});
