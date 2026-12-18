import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Validator, validatorFacts } from '../../../src/kit/adapters/prop-types.ts';
import { typeFacts } from '../../compile/fixtures/react-facts.ts';

const named = (name: string, members: Validator[] = []): Validator => ({
  name,
  literals: [],
  members,
});

test('oneOf of string literals gives those literals and nothing else', () => {
  assert.deepEqual(
    validatorFacts({ name: 'oneOf', literals: ['warm', 'cool'], members: [] }),
    typeFacts({ literals: ['warm', 'cool'] }),
  );
});

test('each kind of validator gives its fact', () => {
  assert.deepEqual(validatorFacts(named('bool')), typeFacts({ kinds: ['boolean'] }));
  assert.deepEqual(validatorFacts(named('func')), typeFacts({ kinds: ['callable'] }));
  assert.deepEqual(validatorFacts(named('node')), typeFacts({ node: true }));
  assert.deepEqual(validatorFacts(named('shape')), typeFacts({ kinds: ['object'] }));
  assert.deepEqual(validatorFacts(named('arrayOf')), typeFacts({ kinds: ['array'] }));
});

test('oneOfType joins what its members take, each kind once, sorted', () => {
  assert.deepEqual(
    validatorFacts(named('oneOfType', [named('string'), named('number')])),
    typeFacts({ kinds: ['number', 'string'] }),
  );
  assert.deepEqual(
    validatorFacts(named('oneOfType', [named('shape'), named('array'), named('object')])),
    typeFacts({ kinds: ['array', 'object'] }),
  );
});

test("a validator of the package's own is unknown", () => {
  assert.deepEqual(validatorFacts(named('custom')), typeFacts({ unknown: true }));
});
