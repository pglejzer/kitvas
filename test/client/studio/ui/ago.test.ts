// How long ago something was: now, minutes, hours and days.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agoOf } from '../../../../client/studio/ui/ago.ts';

test('how long ago: now, minutes, hours and days', () => {
  const at = 10_000_000;
  assert.deepEqual(agoOf(at, at + 30_000), { unit: 'now', n: 0 });
  assert.deepEqual(agoOf(at, at + 2 * 60_000 + 5), { unit: 'min', n: 2 });
  assert.deepEqual(agoOf(at, at + 3 * 3_600_000), { unit: 'hour', n: 3 });
  assert.deepEqual(agoOf(at, at + 2 * 86_400_000), { unit: 'day', n: 2 });
  assert.deepEqual(agoOf(at, at - 5), { unit: 'now', n: 0 });
});
