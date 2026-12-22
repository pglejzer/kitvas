// The Chat tab's listening line (spec 4d, goal 1; plan 17, task B): its words for each state, how to
// connect a tool only while none is there, and the read again while one is seen. The bar's dot and
// words are the bar's own (`test/client/studio/shell/bar-status.test.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canClear,
  LISTEN_RECHECK_MS,
  recheckLater,
  statusKeys,
} from '../../../../../client/studio/edit/ai/status.ts';
import { LISTEN_RECHECK_MS as BAR_RECHECK_MS } from '../../../../../client/studio/shell/bar-status.ts';
import { LISTEN_GRACE_MS } from '../../../../../src/studio/api/requests/request-schemas.ts';

const SINCE = '2026-11-24T10:00:00.000Z';

const TOOL = { name: 'Painter', picksModel: true };

test('a connected tool is listening or working; one with its own model says so', () => {
  assert.deepEqual(statusKeys({ state: 'listening', since: SINCE, tool: TOOL }), {
    line: 'ai.status.listening',
    under: null,
  });
  const own = { ...TOOL, picksModel: false };
  assert.deepEqual(statusKeys({ state: 'working', since: SINCE, tool: own }), {
    line: 'ai.status.working',
    under: 'ai.status.ownModel',
  });
});

test('with no tool the line says how to connect one', () => {
  assert.deepEqual(statusKeys({ state: 'off', since: null, tool: null }), {
    line: 'ai.status.off',
    under: 'ai.status.connect',
  });
});

test('the tab reads again while a session is seen, after the listening grace is over', () => {
  assert.equal(recheckLater({ state: 'listening', since: SINCE, tool: TOOL }), true);
  assert.equal(recheckLater({ state: 'working', since: SINCE, tool: null }), true);
  assert.equal(recheckLater({ state: 'off', since: null, tool: null }), false);
  assert.ok(LISTEN_RECHECK_MS > LISTEN_GRACE_MS);
});

test('Clear chat shows only with a closed message', () => {
  assert.equal(canClear([]), false);
  assert.equal(canClear([{ status: 'waiting' }, { status: 'taken' }]), false);
  for (const status of ['answered', 'failed', 'dropped'] as const) {
    assert.equal(canClear([{ status: 'waiting' }, { status }]), true, status);
  }
});

test('the tab and the bar read again on the same time', () => {
  assert.equal(LISTEN_RECHECK_MS, BAR_RECHECK_MS);
  assert.equal(LISTEN_RECHECK_MS, 20_000);
});
