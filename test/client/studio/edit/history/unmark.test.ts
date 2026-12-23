// A person's own edit of an element inside one of Claude's variant things makes it theirs (plan 31,
// CC4): the same request carries the `unmarkThing`; laying out and the board's own writes do not.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { BoardView, ThingView } from '../../../../../client/studio/board/board.ts';
import { provideBoard } from '../../../../../client/studio/edit/board/board-access.ts';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import {
  createHistory,
  type HistoryIo,
} from '../../../../../client/studio/edit/history/history.ts';
import { withUnmarks } from '../../../../../client/studio/edit/history/steps.ts';
import { createStore, type Gesture } from '../../../../../client/studio/edit/store.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { Thing } from '../../../../../src/shared/values/board.ts';
import type { EditRequest } from '../../../../../src/studio/api/edit/edit-schemas.ts';

const MARKED = new Set(['Variant1']);
const text = (id: string): EditOp => ({ op: 'setText', id, value: 'New', before: 'Old' });
const INSIDE = 'board/Variant1:div/Button';

afterEach(() => provideBoard(null));

test('an edit inside a variant thing carries its unmarkThing, once', () => {
  const gesture: Gesture = { ops: [text(INSIDE), text(`${INSIDE}/Label`)], label: 'Set text' };
  assert.deepEqual(withUnmarks(gesture, MARKED).ops, [
    ...gesture.ops,
    { op: 'unmarkThing', name: 'Variant1' },
  ]);
});

test('an edit of the page, of a thing nobody marked, a join and a removal carry none', () => {
  const page: Gesture = { ops: [text('sections/Hero:section/h1')], label: 'x' };
  assert.equal(withUnmarks(page, MARKED), page);
  const other: Gesture = { ops: [text('board/Card1:div/Button')], label: 'x' };
  assert.equal(withUnmarks(other, MARKED), other);
  const join: Gesture = { ops: [text(INSIDE)], label: 'x', join: true };
  assert.equal(withUnmarks(join, MARKED), join);
  const gone: Gesture = {
    ops: [{ op: 'removeThing', name: 'Variant1' }, text(INSIDE)],
    label: 'x',
  };
  assert.equal(withUnmarks(gone, MARKED), gone);
});

test('the history sends the unmark in the same request and keeps the board its answer wrote', async () => {
  const marked: Thing = { name: 'Variant1', x: 0, y: 0, box: 300, card: 1280 };
  const shown: Thing = { ...marked, variant: { request: 'r1', index: 0 } };
  provideBoard({
    things: () => [{ thing: shown } as unknown as ThingView],
  } as unknown as BoardView);
  const store = createStore('demo');
  store.set({
    edit: {
      slug: 'demo',
      version: 1,
      session: null,
      format: 'scss',
      etags: {},
      tokens: [],
      things: [],
    },
  });
  const requests: EditRequest[] = [];
  const io: HistoryIo = {
    post: async (_slug, request) => {
      requests.push(request);
      return {
        ok: true,
        status: 200,
        body: {
          outcome: 'applied',
          version: 1,
          started: false,
          etags: { 'board/things.json': '"b2"' },
          merged: false,
          inverse: [],
          renames: {},
          created: [],
          dropped: [],
          things: [marked],
        },
      };
    },
    now: () => 1,
  };
  const stub = {} as unknown as HTMLElement;
  const bridge = { send: () => {}, flash: () => {} } as unknown as Bridge;
  const history = createHistory({ slug: 'demo', main: stub, panel: stub, store, bridge }, io);
  await history.apply({ ops: [text(INSIDE)], label: 'Set text' });
  assert.deepEqual(
    requests[0]?.ops.map((op) => op.op),
    ['setText', 'unmarkThing'],
  );
  // The board's figures follow this: the thing as the server wrote it, its mark gone.
  assert.deepEqual(store.get().board, { etag: '"b2"', things: [marked] });
});
