import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MEASURE_MS,
  measured,
  waitMeasured,
} from '../../../../src/studio/requests/changes/measure-wait.ts';

const ID = '00000000-0000-4000-8000-000000000031';
const WIDE = { rule: 'ui/overflow', message: 'Too wide.', element: null, width: 390 };

test('the wait ends with what the page measured, or with nothing once its time is out', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const told = waitMeasured(ID);
  measured(ID, [WIDE]);
  assert.deepEqual(await told, [WIDE]);

  const silent = waitMeasured(ID);
  t.mock.timers.tick(MEASURE_MS);
  assert.deepEqual(await silent, []);
  // Nobody waits now: a late measure is dropped, and the next wait starts empty.
  measured(ID, [WIDE]);
  const next = waitMeasured(ID);
  t.mock.timers.tick(MEASURE_MS);
  assert.deepEqual(await next, []);
});
