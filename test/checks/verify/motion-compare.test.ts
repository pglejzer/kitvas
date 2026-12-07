import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compareMotion,
  sameEasing,
  sameShadow,
} from '../../../src/checks/domain/kit/motion-compare.ts';

test("a shadow is the same in the browser's writing and in the kit's", () => {
  const browser = 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px, rgb(255, 255, 255) 0px 0px 0px 1px inset';
  assert.ok(sameShadow('0px 1px 2px 0px #00000033, inset 0px 0px 0px 1px #ffffff', browser));
  assert.ok(sameShadow('0 1px 2px rgb(0 0 0 / 0.2), 0 0 0 1px #ffffff inset', browser));
});

test('a shadow with another length, colour, layer count or inset is another shadow', () => {
  const base = 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px';
  assert.equal(sameShadow('0px 1px 4px 0px #00000033', base), false);
  assert.equal(sameShadow('0px 1px 2px 0px #ff000033', base), false);
  assert.equal(sameShadow('0px 1px 2px 0px #00000033, 0px 2px 4px 0px #00000033', base), false);
  assert.equal(sameShadow('inset 0px 1px 2px 0px #00000033', base), false);
});

test('an easing is the same as a curve or a keyword, and another curve is not', () => {
  assert.ok(sameEasing('cubic-bezier(0.4, 0, 0.2, 1)', 'cubic-bezier(0.4,0,0.2,1)'));
  assert.ok(sameEasing('cubic-bezier(0.25, 0.1, 0.25, 1)', 'ease'));
  assert.equal(sameEasing('cubic-bezier(0.4, 0, 0.2, 1)', 'cubic-bezier(0.4, 0, 0.6, 1)'), false);
});

test('a motion token is unread without a value and reports what the browser has when it differs', () => {
  const expected = { type: 'cubicBezier', css: 'cubic-bezier(0.4, 0, 0.2, 1)' };
  assert.deepEqual(compareMotion(expected, ''), { result: 'unread' });
  assert.deepEqual(compareMotion(expected, 'cubic-bezier(0.4, 0, 0.2, 1)'), { result: 'same' });
  assert.deepEqual(compareMotion(expected, 'ease'), {
    result: 'different',
    expected: 'cubic-bezier(0.4, 0, 0.2, 1)',
    actual: 'ease',
  });
});
