import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sharedStyleProps } from '../../../../src/compile/domain/front/react/component.ts';
import type { PropFacts } from '../../../../src/compile/ports/types.ts';
import { prop, typeFacts } from '../../fixtures/react-facts.ts';

/** A prop every component takes from one place, an object with these members. */
const parts = (...members: PropFacts[]): PropFacts =>
  prop('parts', {
    declaration: 'shared:parts',
    type: typeFacts({ kinds: ['object'], members }),
  });

test('a type with members of its own for each component is no shared prop', () => {
  const all = [[parts(prop('root'), prop('label'))], [parts(prop('root'))], [parts(prop('body'))]];
  assert.deepEqual(sharedStyleProps(all), []);
});

test('the members of a type are told by their names and places: what each takes is never read', () => {
  // A style prop of a large library has members by the hundred, each with thousands of values.
  const large = prop('hover');
  Object.defineProperty(large, 'type', {
    enumerable: true,
    get: () => assert.fail('the type of a member was read'),
  });
  assert.deepEqual(sharedStyleProps([[parts(large)], [parts(large)]]), ['parts']);
});
