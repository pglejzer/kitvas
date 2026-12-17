// Put back of a detached copy: one request that writes the thing's element over the one it was
// copied from, its literals back to what they took the place of, and takes the thing off the board.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { originGone, putBackOrigin } from '../../../../../client/studio/edit/board/origin.ts';
import type { Thing } from '../../../../../src/shared/values/board.ts';
import type { Structure } from '../../../../../src/studio/api/edit/structure-schemas.ts';

const ORIGINAL = 'sections/roster/RosterRow:li/Badge';

const reads = [
  { element: 0, slot: 'size', expression: 'dense ? 24 : 32', value: 24 },
  { element: 0, slot: 0, expression: 'member.role', value: 'Lead' },
];

const copied: Thing = {
  name: 'Badge1',
  x: 0,
  y: 0,
  box: 96,
  card: 1280,
  origin: { id: ORIGINAL, reads },
};

const structureOf = (...ids: string[]): Structure =>
  ({
    version: 2,
    folder: '/d',
    etags: {},
    elements: ids.map((id) => ({ id })),
    sections: [],
  }) as unknown as Structure;

// Failed while Put back sent the thing's element's code, read first and at most 20 000 characters:
// the server reads the element it names, of any length.
test("Put back writes the thing's element over the original with its literals restored, and removes the thing", () => {
  const element = 'board/Badge1:div/Badge';
  assert.deepEqual(putBackOrigin(copied, element), [
    { op: 'replaceElement', id: ORIGINAL, of: element, restore: reads },
    { op: 'removeThing', name: 'Badge1' },
  ]);
});

test('the original is gone when the page has no element of its id', () => {
  assert.equal(originGone(copied, structureOf(ORIGINAL, 'board/Badge1:Badge')), false);
  assert.equal(originGone(copied, structureOf('sections/roster/RosterRow:li')), true);
});
