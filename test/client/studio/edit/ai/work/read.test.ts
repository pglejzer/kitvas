import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readActivity } from '../../../../../../client/studio/edit/ai/work/read.ts';

const at = '2026-12-22T10:00:00.000Z';
const log = [
  { kind: 'step', at, step: 'reading' },
  { kind: 'said', at, text: 'Hello.' },
  { kind: 'note', at, text: 'Mind the gap.' },
  { kind: 'changed', at, findings: 2 },
  { kind: 'refused', at, reason: 'gone' },
];
const answer = { now: at, agents: [{ part: 1, since: at, until: null, tokens: 5, log }] };

test('an activity answer is read whole', () => {
  assert.deepEqual(readActivity(answer), answer);
});

test('an answer of another shape is none', () => {
  const [agent] = answer.agents;
  assert.equal(readActivity(null), null);
  assert.equal(readActivity({ now: at }), null);
  assert.equal(readActivity({ now: 'soon', agents: [] }), null);
  assert.equal(readActivity({ now: at, agents: [{ ...agent, tokens: '5' }] }), null);
  assert.equal(
    readActivity({ now: at, agents: [{ ...agent, log: [{ kind: 'other', at }] }] }),
    null,
  );
});
