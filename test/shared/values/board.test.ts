import assert from 'node:assert/strict';
import { test } from 'node:test';
import { thingOf } from '../../../src/shared/values/board.ts';

const box = { name: 'Quote', x: 0, y: 0, box: 320, card: 1280 };

test('a thing as an op names it keeps its marks and leaves out what it has not', () => {
  const anchor = 'sections/Nav:nav/ul/li/Link';
  const variant = { request: 'r1', index: 0 };
  assert.deepEqual(thingOf({ ...box, home: { anchor, place: 'after', path: [2] }, variant }), {
    ...box,
    home: { anchor, place: 'after', path: [2] },
    variant,
  });
  assert.deepEqual(thingOf({ ...box, fit: true }), { ...box, fit: true });
  // Strict: a key set to `undefined` would not be equal.
  const bare = thingOf({
    ...box,
    home: { anchor, place: 'after', path: undefined },
    variant: undefined,
  });
  assert.deepEqual(bare, { ...box, home: { anchor, place: 'after' } });
  assert.equal('variant' in bare, false);
});
