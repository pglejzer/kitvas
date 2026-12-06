// The request of the reference run for an example a service of the package draws: the run is handed
// the service and its method with the example, as the compiler wrote them.

import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import type { KitCompiled } from '../../../src/kit/domain/compiled-entry.ts';
import { requestOf } from '../../../src/kit/index.ts';
import { compiledOf, component, example, PACKAGE } from './fixtures.ts';

const PROJECT = resolve('acme-app');

/** How the run reaches the toaster and what it hands it. */
const SERVICE = { name: 'AcmeToaster', from: PACKAGE, method: 'showFrom', gives: 'content' };

/** A kit of one toast, which the toaster draws around the text its example gives. */
function kit(): KitCompiled {
  const each = example('Toast', 'At rest', '<Toast>Toast</Toast>', null);
  const mount = Object.assign({}, each.mount, { markup: 'Toast', service: SERVICE });
  const compiled = compiledOf([component('Toast', { examples: [{ ...each, mount }] })]);
  return { ...compiled, failed: [], dir: join(PROJECT, 'node_modules', '@acme', 'ng') };
}

test('the request hands the run the service that draws an example, beside its markup', () => {
  const [first] = requestOf(kit(), PROJECT, [], []).examples;
  assert.equal(first?.markup, 'Toast');
  assert.deepEqual(first === undefined ? undefined : Reflect.get(first, 'service'), SERVICE);
});
