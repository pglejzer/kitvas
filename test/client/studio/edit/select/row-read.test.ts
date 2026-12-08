// The page's ask for the row of a list one drawn copy is in (`row-read.ts`): one `read-row` to the
// frame, and the answer to that request only.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  EditFrameMessage,
  EditStudioBody,
} from '../../../../../client/channel/edit-protocol.ts';
import { askRow } from '../../../../../client/studio/edit/select/row-read.ts';

const BADGE = 'sections/roster/RosterRow:li/Badge';
const ROW = { key: 'm-7', read: ['member', 'id'], caller: 'sections/Roster:section/ul/RosterRow' };

function bridge() {
  const sent: EditStudioBody[] = [];
  const listeners = new Set<(message: EditFrameMessage) => void>();
  let request = 4;
  return {
    sent,
    listeners,
    send: (body: EditStudioBody) => {
      sent.push(body);
    },
    on(listener: (message: EditFrameMessage) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    nextRequest: () => ++request,
    /** A message of the frame, as the bridge hands it on. */
    frame(message: Record<string, unknown>): void {
      const full = { kitvas: 1, channel: 'c', ...message } as unknown as EditFrameMessage;
      for (const listener of [...listeners]) listener(full);
    },
  };
}

test('askRow sends one read-row for the copy and takes the answer to that request', async () => {
  const b = bridge();
  const asked = askRow(b, BADGE, 2);
  assert.deepEqual(b.sent, [{ type: 'read-row', request: 5, id: BADGE, item: 2 }]);
  // Another request's answer, and another message, are no answer.
  b.frame({ type: 'row-read', request: 3, id: BADGE, row: null });
  b.frame({ type: 'copy-located', request: 5, id: BADGE, path: null, text: null });
  b.frame({ type: 'row-read', request: 5, id: BADGE, row: ROW });
  assert.deepEqual(await asked, ROW);
  assert.equal(b.listeners.size, 0, 'it stops listening once answered');
});

test('askRow names no copy without one, and a frame that finds no row answers null', async () => {
  const b = bridge();
  const asked = askRow(b, BADGE, null);
  assert.deepEqual(b.sent, [{ type: 'read-row', request: 5, id: BADGE }]);
  b.frame({ type: 'row-read', request: 5, id: BADGE, row: null });
  assert.equal(await asked, null);
});
