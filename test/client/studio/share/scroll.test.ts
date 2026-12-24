// What goes out of the host's page's scroll: held to the rate, ending on the last place.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScrollSayer } from '../../../../client/studio/share/scroll.ts';
import type { PageScroll } from '../../../../src/shared/values/share.ts';

const anchor = { id: 'sections/Hero:section', share: 0.25 };

function setup() {
  const said: PageScroll[] = [];
  const scrolls = createScrollSayer(
    (at) => said.push(at),
    (ms, run) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
  );
  return { said, scrolls };
}

test('200 scrolls in a second give at most 20 messages and end on the last place', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, scrolls } = setup();
  for (let index = 0; index < 200; index += 1) {
    scrolls.scrolled({ ratio: index / 200 });
    context.mock.timers.tick(5);
  }
  context.mock.timers.tick(50);
  assert.ok(said.length <= 20, String(said.length));
  assert.deepEqual(said.at(-1), { ratio: 199 / 200 });
});

test('the last place is said again, and the top before the first scroll', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, scrolls } = setup();
  scrolls.again();
  scrolls.scrolled({ ratio: 0.5, anchor });
  context.mock.timers.tick(50);
  scrolls.again();
  assert.deepEqual(said, [{ ratio: 0 }, { ratio: 0.5, anchor }, { ratio: 0.5, anchor }]);
});

test('only the ratio and the anchor of what a frame says go out', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, scrolls } = setup();
  const told = { type: 'scrolled', ratio: 0.5, anchor, hand: true };
  scrolls.scrolled(told);
  context.mock.timers.tick(50);
  assert.deepEqual(said, [{ ratio: 0.5, anchor }]);
});
