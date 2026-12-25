import assert from 'node:assert/strict';
import { test } from 'node:test';

// Failed while React said of each tag no browser knows (`<view>`) that a component may be meant.
test('a tag no browser knows is an element like any other once Vue draws', async () => {
  class HTMLUnknownElement {}
  Object.assign(globalThis, { HTMLUnknownElement });
  await import('../../../../client/vue/draw/element.ts');
  assert.equal(Object.prototype.toString.call(new HTMLUnknownElement()), '[object HTMLElement]');
});
