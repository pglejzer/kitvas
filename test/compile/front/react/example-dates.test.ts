// The value an example writes for a string that is a date.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

/** The example of a component `Box` that requires a prop of each name. */
function boxCode(types: Record<string, TypeFacts>): string | undefined {
  const props = Object.entries(types).map(([name, type]) => prop(name, { optional: false, type }));
  const read = readOf([exported('Box', { signatures: [props] })]);
  return describeReact(read, NPM_SOURCE).components[0]?.example?.code;
}

const TEXT = typeFacts({ kinds: ['string'] });

test('a string beside a `Date` is a day, the same in every compile', () => {
  const due = typeFacts({
    kinds: ['number', 'object', 'string'],
    constructs: { name: 'Date', params: [] },
  });
  assert.equal(boxCode({ due }), '<Box due="2026-01-15" />');
});

test('a string named for a date is a day too, and one that only sounds like it is words', () => {
  assert.equal(
    boxCode({ date: TEXT, startDate: TEXT, createdAt: typeFacts({ unknown: true }) }),
    '<Box date="2026-01-15" startDate="2026-01-15" createdAt="2026-01-15" />',
  );
  assert.equal(
    boxCode({ update: TEXT, breakAt: TEXT, format: TEXT }),
    '<Box update="update" breakAt="break at" format="format" />',
  );
});
