// The board in the live loop (plan 32): a `source` event that names the board file's ETag, and the
// state read that brings its things. The builds and the cards are in `live-frame.test.ts`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import { createStore } from '../../../../../client/studio/edit/store.ts';
import {
  createLiveFrame,
  type LiveFrameIo,
} from '../../../../../client/studio/edit/sync/live-frame.ts';
import { TAB } from '../../../../../client/studio/edit/sync/tab.ts';
import { BOARD_FILE, type Thing } from '../../../../../src/shared/values/board.ts';
import type { EditState } from '../../../../../src/studio/api/edit/edit-schemas.ts';

const HERO = 'src/tsx/sections/Hero.tsx';
const CARD: Thing = { name: 'Card1', x: 600, y: 40, box: 320, card: 390 };

/** Lets every promise that can settle now settle. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const editState = (board: string, things: Thing[] = []): EditState => ({
  slug: 'shop',
  version: 2,
  session: null,
  format: 'scss',
  etags: { [HERO]: '"hero"', [BOARD_FILE]: board },
  tokens: [],
  things,
});

const source = (fields: Record<string, unknown>) => ({
  event: 'source',
  data: JSON.stringify({ slug: 'shop', version: 2, files: {}, by: 'other', ...fields }),
});

/** An editor on version 2 that holds the board at `"b0"`, with no card: nothing here builds. */
function setup() {
  const store = createStore('shop');
  const first = editState('"b0"');
  store.set({ on: true, edit: first, etags: first.etags });
  const reads: string[] = [];
  const answers = { state: first };
  const io: LiveFrameIo = {
    getEditState: async (slug) => {
      reads.push(slug);
      return { ok: true, status: 200, body: answers.state };
    },
    after: () => () => undefined,
    now: () => 1_000,
    page: () => 'http://kitvas.localhost:5173/drafts/shop',
    replacePage: () => undefined,
    servedFrame: async () => undefined,
    claudeLabel: () => 'Edited the code',
    swap: () => undefined,
    leave: () => undefined,
  };
  const bridge = { frames: () => [] } as unknown as Bridge;
  const main: { dataset: DOMStringMap } = { dataset: { state: 'default', version: '2' } };
  const live = createLiveFrame({ slug: 'shop', store, bridge, main }, io);
  return { store, reads, answers, live };
}

test('a board ETag the page does not hold reads the state, and the store takes its board', async () => {
  const { store, reads, answers, live } = setup();
  answers.state = editState('"b1"', [CARD]);
  live.hear(source({ board: '"b1"' }));
  await settled();
  assert.deepEqual(reads, ['shop']);
  assert.deepEqual(store.get().board, { etag: '"b1"', things: [CARD] });
  assert.equal(store.get().etags[BOARD_FILE], '"b1"');
  assert.deepEqual(store.get().changes, [], 'a thing that moved is no line of the change list');
});

test('a board ETag the page holds reads nothing', async () => {
  const { store, reads, live } = setup();
  const before = store.get();
  live.hear(source({ board: '"b0"', by: 'editor' }));
  await settled();
  assert.deepEqual(reads, []);
  assert.equal(store.get(), before, 'the store was not set');
});

test('a board ETag heard while an edit is on its way waits for the answer, and is read only if it still differs', async () => {
  const { store, reads, live } = setup();
  // The person's own write, heard before its answer.
  store.set({ busy: true });
  live.hear(source({ board: '"b1"', by: 'editor', tab: TAB }));
  await settled();
  assert.deepEqual(reads, [], 'nothing is read while the answer is on its way');
  // The answer brings that board, then the edit ends.
  const mine = { etag: '"b1"', things: [CARD] };
  store.set({ etags: { ...store.get().etags, [BOARD_FILE]: mine.etag }, board: mine });
  store.set({ busy: false });
  await settled();
  assert.deepEqual(reads, [], 'the answer brought it');
  assert.equal(store.get().board, mine);
  // Another writer's board, heard while an edit that leaves the board alone is on its way.
  store.set({ busy: true });
  live.hear(source({ board: '"b2"' }));
  store.set({ busy: false });
  await settled();
  assert.deepEqual(reads, ['shop']);
  // What was heard once is not asked for after the next edit too.
  store.set({ busy: true });
  store.set({ busy: false });
  await settled();
  assert.deepEqual(reads, ['shop']);
});

test('a board file that is gone is read once by a page that holds a board, and never by one that holds none', async () => {
  // The undo of the first thing ever removes the file: its event names the empty ETag.
  const gone = { board: '', by: 'editor', tab: 'another-tab-1' };
  const none: EditState = { ...editState('"b0"'), etags: { [HERO]: '"hero"' } };
  const { store, reads, answers, live } = setup();
  answers.state = none;
  live.hear(source(gone));
  await settled();
  assert.deepEqual(reads, ['shop']);
  assert.deepEqual(store.get().board, { etag: '', things: [] });
  assert.equal(store.get().etags[BOARD_FILE], undefined);
  // The page holds no board now.
  live.hear(source(gone));
  await settled();
  assert.deepEqual(reads, ['shop']);
  // The person's own removal, heard before its answer: the answer forgets the ETag.
  const mine = setup();
  mine.store.set({ busy: true });
  mine.live.hear(source({ ...gone, tab: TAB }));
  mine.store.set({ etags: { [HERO]: '"hero"' }, board: { etag: '', things: [] } });
  mine.store.set({ busy: false });
  await settled();
  assert.deepEqual(mine.reads, []);
});

test("this tab's write heard before its answer adds no line and reads no state; another tab's does both", async () => {
  // A carry out of a card writes a section and the board. Its event comes before its answer.
  const carried = { files: { [HERO]: '"carried"' }, board: '"b1"', by: 'editor' };
  const { store, reads, live } = setup();
  store.set({ busy: true });
  live.hear(source({ ...carried, tab: TAB }));
  assert.deepEqual(store.get().changes, []);
  const mine = { etag: '"b1"', things: [CARD] };
  store.set({ etags: { [HERO]: '"carried"', [BOARD_FILE]: mine.etag }, board: mine });
  store.set({ busy: false });
  await settled();
  assert.deepEqual(reads, []);
  assert.equal(store.get().board, mine, 'the board is the one of the answer');
  // The same write in the page of another tab: a change by someone else, and a board to read.
  const other = setup();
  other.answers.state = editState('"b1"', [CARD]);
  other.live.hear(source({ ...carried, tab: 'another-tab-1' }));
  await settled();
  assert.deepEqual(
    other.store.get().changes.map((change) => change.files),
    [[HERO]],
  );
  assert.deepEqual(other.reads, ['shop']);
  assert.deepEqual(other.store.get().board, mine);
});
