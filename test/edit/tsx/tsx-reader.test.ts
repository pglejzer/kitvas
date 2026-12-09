// What the reader of one opening tag gives (`tsx-reader.ts`): the span of each spread as written.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openAt } from '../../../src/edit/domain/tsx/tsx-reader.ts';

// Failed while a spread was only a flag of its tag, with no span to write a value into.
test('openAt gives the span of each spread, braces included, in the order written', () => {
  const text = '<Badge {...first} tone="calm" { ...second.more } />';
  const open = openAt(text, 0);
  assert.ok(open !== null);
  assert.equal(open.spread, true);
  assert.deepEqual(
    open.spreads.map((span) => text.slice(span.start, span.end)),
    ['{...first}', '{ ...second.more }'],
  );
  assert.deepEqual(openAt('<Badge tone="calm" />', 0)?.spreads, []);
});
