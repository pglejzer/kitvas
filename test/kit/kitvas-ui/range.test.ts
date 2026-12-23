import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixRange, moveThumb } from '../../../kits/kitvas-ui/tsx/shared/range/range.ts';

test('a range in order stays as it is', () => {
  assert.deepEqual(fixRange('2026-12-12', '2026-12-20'), {
    start: '2026-12-12',
    end: '2026-12-20',
  });
});

test('a start after the end moves the end to the start', () => {
  assert.deepEqual(fixRange('2026-12-25', '2026-12-20'), {
    start: '2026-12-25',
    end: '2026-12-25',
  });
});

test('an empty day leaves the other alone', () => {
  assert.deepEqual(fixRange('2026-12-25', ''), { start: '2026-12-25', end: '' });
  assert.deepEqual(fixRange('', '2026-12-20'), { start: '', end: '2026-12-20' });
});

test('a thumb moves freely while it stays clear of the other', () => {
  assert.deepEqual(moveThumb([50, 700], 'start', 120, 10), [120, 700]);
  assert.deepEqual(moveThumb([50, 700], 'end', 400, 10), [50, 400]);
});

test('the start thumb stops one step before the end', () => {
  assert.deepEqual(moveThumb([50, 700], 'start', 900, 10), [690, 700]);
});

test('the end thumb stops one step after the start', () => {
  assert.deepEqual(moveThumb([50, 700], 'end', 0, 10), [50, 60]);
});
