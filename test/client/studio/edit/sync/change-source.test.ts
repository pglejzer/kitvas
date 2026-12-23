// A change an AI tool made reaches its page twice: as a `source` event of the watcher and as the
// `change` the history adopts, in either order. The step it became is never lost to the other.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import {
  createLiveFrame,
  type LiveFrameIo,
} from '../../../../../client/studio/edit/sync/live-frame.ts';
import { TAB } from '../../../../../client/studio/edit/sync/tab.ts';
import type { ChangeEvent } from '../../../../../src/studio/api/requests/change-schemas.ts';
import { hunk, setup, TSX } from '../history/history-setup.ts';

const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const ETAGS = { [TSX]: '"b"' };
/** The first change of a session: it started version 2. */
const change: ChangeEvent = {
  slug: 'demo',
  request: 'm1',
  tab: TAB,
  undo: false,
  first: true,
  ops: [hunk('a', 'b')],
  outcome: {
    outcome: 'applied',
    version: 2,
    started: true,
    etags: ETAGS,
    merged: false,
    inverse: [hunk('b', 'a')],
    renames: {},
    created: [],
    dropped: [],
  },
};
const source = {
  event: 'source',
  data: JSON.stringify({ slug: 'demo', version: 2, files: ETAGS, by: 'editor', tab: TAB }),
};

function page() {
  const { store, history } = setup([]);
  const reads: string[] = [];
  const io = {
    getEditState: async (slug) => {
      reads.push(slug);
      const session = { version: 2, startedAt: '2026-12-22T10:00:00.000Z' };
      return {
        ok: true,
        status: 200,
        body: { slug, version: 2, session, format: 'scss', etags: ETAGS, tokens: [], things: [] },
      };
    },
    now: () => 1_000,
    claudeLabel: () => 'Edited the code',
  } satisfies Partial<LiveFrameIo> as unknown as LiveFrameIo;
  const main: { dataset: DOMStringMap } = { dataset: {} };
  const live = createLiveFrame({ slug: 'demo', store, bridge: {} as unknown as Bridge, main }, io);
  return { store, history, live, reads };
}

test('a source of the new version heard just before the change does not lose its step', async () => {
  const { store, history, live, reads } = page();
  live.hear(source);
  await history.adopt(change);
  await settled();
  assert.equal(reads.length, 1);
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().edit?.version, 2);
  assert.equal(store.get().changes.length, 1, 'one line: the source is the same write');
});

test('nor does one whose state was read before the change came', async () => {
  const { store, history, live } = page();
  live.hear(source);
  await settled();
  await history.adopt(change);
  assert.equal(store.get().undo.length, 1);
  assert.deepEqual(store.get().etags, ETAGS);
});

test('a source heard after the change, or while it waits for its turn, reads nothing again', async () => {
  const { store, history, live, reads } = page();
  const adopted = history.adopt(change);
  live.hear(source);
  await adopted;
  live.hear(source);
  await settled();
  assert.deepEqual(reads, []);
  assert.equal(store.get().undo.length, 1);
});
