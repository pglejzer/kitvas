// The starter's choice of how the framework runs: the run's page loads no zone library.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noZone } from '../../../client/starters/angular-mount.ts';

// Failed before the starter asked for this: a framework that runs on a zone library by default
// refused to start in the run's page, and none of the package's examples was drawn.
test('a framework that can run with no zone library is told to, by the call it has for it', () => {
  const stable = { provideZonelessChangeDetection: () => 'stable' };
  const early = { provideExperimentalZonelessChangeDetection: () => 'early' };
  assert.deepEqual(noZone(stable), ['stable']);
  assert.deepEqual(noZone(early), ['early']);
  // One that has neither runs as it does.
  assert.deepEqual(noZone({}), []);
});
