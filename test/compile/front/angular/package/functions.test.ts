// The functions a module of a compiled package declares at its top level: which of them throw.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { throwersOf } from '../../../../../src/compile/domain/front/angular/package/functions.ts';

test("a module's functions that throw: one that holds a throw, and one that calls it, however far", () => {
  const text = [
    'function fail() {',
    '  throw Error("wd-range: give it a thumb.");',
    '}',
    'function check(thumb) {',
    '  if (!thumb) {',
    '    fail();',
    '  }',
    '}',
    'function checkAll(thumbs) {',
    '  thumbs.forEach((thumb) => check(thumb));',
    '}',
    'function count(thumbs) {',
    '  return thumbs.length;',
    '}',
    'function warn(range) {',
    '  range.fail();',
    '}',
    '',
  ].join('\n');
  // A method of the same name on another object is no call of the function.
  assert.deepEqual(throwersOf(text), ['fail', 'check', 'checkAll']);
});
