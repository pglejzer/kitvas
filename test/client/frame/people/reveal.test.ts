// Bringing a place or an element into view: what shows already does not move.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reveal } from '../../../../client/frame/people/reveal.ts';
import { standing } from '../fake-page.ts';

test('a place in view stays, one out of view is scrolled to, and a missing element is null', () => {
  const scrolls: unknown[] = [];
  const window = {
    scrollTo: (to: { left: number; top: number }) => {
      scrolls.push(to);
      Object.assign(globalThis, { scrollX: to.left, scrollY: to.top });
    },
  };
  const globals = {
    window,
    document: { querySelectorAll: () => [] },
    scrollX: 0,
    scrollY: 0,
    innerWidth: 800,
    innerHeight: 600,
  };
  const place = (y: number) => reveal({ type: 'reveal', at: { x: 100, y } });
  standing(globals, () => {
    // Writable, as a scroll changes them.
    for (const name of ['scrollX', 'scrollY']) {
      Object.defineProperty(globalThis, name, { writable: true });
    }
    assert.deepEqual(place(100), { x: 100, y: 100, width: 0, height: 0 });
    assert.deepEqual(scrolls, []);
    assert.deepEqual(place(2000), { x: 100, y: 300, width: 0, height: 0 });
    assert.deepEqual(scrolls, [{ left: 0, top: 1700, behavior: 'instant' }]);
    assert.equal(reveal({ type: 'reveal', element: { id: 'index:main' } }), null);
  });
});
