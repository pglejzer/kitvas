// The state of a component in the IR: what is left open decides who finishes it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stateOf } from '../../src/compile/domain/ir-walk.ts';
import { BROKEN, BUTTON, CHIP, METER, NOTICE } from './fixtures/ir.ts';

test('the four states of stateOf', () => {
  assert.equal(stateOf(BUTTON), 'done', 'nothing open');
  assert.equal(stateOf(CHIP), 'behaviour', 'every open member is no look');
  assert.equal(stateOf(NOTICE), 'look', 'one open member is look');
  assert.equal(stateOf(METER), 'look');
  assert.equal(stateOf(BROKEN), 'not-compiled', 'the template was not read');
  assert.equal(stateOf({ ...BROKEN, open: METER.open }), 'not-compiled', 'whatever is open');
});
