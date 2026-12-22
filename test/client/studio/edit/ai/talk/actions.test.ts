// Keep, Undo and Stop (`client/studio/edit/ai/talk/actions.ts`): what each asks the studio for, and
// that a refusal says why and reads nothing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTalkActions } from '../../../../../../client/studio/edit/ai/talk/actions.ts';
import type { Decided } from '../../../../../../client/studio/edit/ai/talk/change-api.ts';

function harness(came: Decided, dropped = true) {
  const calls: string[] = [];
  const actions = createTalkActions({
    decide: async (id, keep) => {
      calls.push(`decide ${id} ${keep}`);
      return came;
    },
    drop: async (id) => {
      calls.push(`drop ${id}`);
      return dropped;
    },
    read: () => calls.push('read'),
    say: (key) => calls.push(key),
  });
  return { actions, calls };
}

test('Keep and Undo decide, and the requests are read again', async () => {
  const { actions, calls } = harness('done');
  assert.equal(await actions.keep('m1'), true);
  assert.equal(await actions.undo('m2'), true);
  assert.deepEqual(calls, ['decide m1 true', 'read', 'decide m2 false', 'read']);
});

test('an undo over a place edited since, and a failed one, say why', async () => {
  const stale = harness('stale');
  assert.equal(await stale.actions.undo('m1'), false);
  assert.deepEqual(stale.calls, ['decide m1 false', 'ai.talk.undoStale']);
  const failed = harness('failed');
  assert.equal(await failed.actions.keep('m1'), false);
  assert.deepEqual(failed.calls, ['decide m1 true', 'ai.talk.decideFailed']);
});

test('a second press sends nothing, until the first failed', async () => {
  const { actions, calls } = harness('done');
  await Promise.all([actions.keep('m1'), actions.keep('m1'), actions.undo('m1')]);
  assert.deepEqual(calls, ['decide m1 true', 'read']);
  assert.equal(await actions.undo('m1'), false);
  assert.equal(calls.length, 2);
  // A stopped message that changed the page is still to decide.
  await Promise.all([actions.stop('m2'), actions.stop('m2')]);
  await actions.keep('m2');
  assert.deepEqual(calls.slice(2), ['drop m2', 'read', 'decide m2 true', 'read']);
  const failed = harness('failed');
  await failed.actions.keep('m1');
  await failed.actions.keep('m1');
  assert.equal(failed.calls.filter((call) => call === 'decide m1 true').length, 2);
});

test('Stop drops the message; a refused one says so', async () => {
  const stopped = harness('done');
  assert.equal(await stopped.actions.stop('m1'), true);
  assert.deepEqual(stopped.calls, ['drop m1', 'read']);
  const refused = harness('done', false);
  assert.equal(await refused.actions.stop('m1'), false);
  assert.deepEqual(refused.calls, ['drop m1', 'ai.talk.stopFailed']);
});
