import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  copyIdOf,
  layOutOps,
  rowAt,
  variantOnCopy,
} from '../../../../../client/studio/edit/ai/lay-out.ts';
import type { Variant } from '../../../../../src/studio/api/requests/request-schemas.ts';

const ORIG = 'sections/Plans:section/div/Card.2';
const COPY = 'board/Card1:div/Card';

test('copyIdOf: the root to the root, a descendant by the rest of its path, else null', () => {
  assert.equal(copyIdOf(ORIG, COPY, ORIG), COPY);
  assert.equal(copyIdOf(ORIG, COPY, `${ORIG}/h2`), `${COPY}/h2`);
  assert.equal(copyIdOf(ORIG, COPY, 'sections/Plans:section/div/Card.3/h2'), null);
  assert.equal(copyIdOf(ORIG, COPY, `${ORIG}x/h2`), null);
});

test('rowAt puts the row at the element top, or keeps the start when it is not located', () => {
  assert.deepEqual(rowAt({ x: 1500, y: 0 }, 240), { x: 1500, y: 240 });
  assert.deepEqual(rowAt({ x: 1500, y: 0 }, null), { x: 1500, y: 0 });
});

const variant = (ids: string[]): Variant => ({
  label: 'Bold',
  changes: ids.map((id) => ({ kind: 'text', id, value: 'x' })),
});

test('variantOnCopy keeps every change on the copy, or is null when one is outside', () => {
  assert.deepEqual(
    variantOnCopy(variant([ORIG, `${ORIG}/h2`]), ORIG, COPY),
    variant([COPY, `${COPY}/h2`]),
  );
  assert.equal(variantOnCopy(variant([ORIG, 'sections/Other:section/h1']), ORIG, COPY), null);
});

test('layOutOps: per variant a marked thing and a copy of the element, in a row', () => {
  const element = { id: ORIG, source: '<Card/>', file: 'src/tsx/sections/Plans.tsx' };
  const ops = layOutOps(
    element,
    [variant([ORIG]), variant([ORIG])],
    { x: 1500, y: 40 },
    1280,
    ['Variant1'],
    'r1',
  );
  assert.equal(ops.length, 4);
  assert.deepEqual(ops[0], {
    op: 'addThing',
    name: 'Variant2',
    x: 1500,
    y: 40,
    box: 320,
    card: 1280,
    variant: { request: 'r1', index: 0 },
  });
  assert.deepEqual(ops[1], {
    op: 'insertElement',
    anchor: 'board/Variant2:div',
    place: 'first',
    source: '<Card/>',
    from: 'src/tsx/sections/Plans.tsx',
  });
  assert.deepEqual(ops[2], {
    op: 'addThing',
    name: 'Variant3',
    x: 1500 + 320 + 24,
    y: 40,
    box: 320,
    card: 1280,
    variant: { request: 'r1', index: 1 },
  });
});
