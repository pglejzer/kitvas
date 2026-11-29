import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FADE_MS } from '../../../../client/frame/drag/motion/flip.ts';
import { createMotion, MAX_MEASURED } from '../../../../client/frame/drag/motion/motion.ts';
import { Marked, type Step, standing } from '../fake-page.ts';

const BLOCK = { left: 0, top: 0, width: 10, height: 10 };

/** The computed style of every element here: a block in the flow, with no transform. */
const STYLE = {
  display: 'block',
  position: 'static',
  opacity: '1',
  getPropertyValue: () => 'none',
};

/** `count` marked elements, each a block that never moves. */
const marked = (count: number, log: Step[]): Marked[] =>
  Array.from({ length: count }, () => new Marked('x:Row', BLOCK, log));

/**
 * A state switch on a page that holds `before`; its render puts `after` there. Says how many
 * times it rendered, how many computed styles were read and how long each fade of the root is.
 */
async function switched(before: Marked[], after: Marked[] = before) {
  let page = before;
  let renders = 0;
  let styles = 0;
  const fades: number[] = [];
  const root = {
    animate(_keyframes: unknown, timing: { duration: number }) {
      fades.push(timing.duration);
      return { finished: Promise.resolve(), cancel: () => undefined };
    },
  };
  const globals = {
    document: { querySelectorAll: () => page, getElementById: () => root },
    getComputedStyle() {
      styles += 1;
      return STYLE;
    },
    // Every marked element here is one a transform applies to.
    HTMLElement: Marked,
  };
  const render = (): void => {
    renders += 1;
    page = after;
  };
  await standing(globals, () => createMotion().change(render));
  return { renders, styles, fades };
}

test('a page of more than MAX_MEASURED marked elements fades without measuring', async () => {
  const log: Step[] = [];
  const { renders, styles, fades } = await switched(marked(MAX_MEASURED + 1, log));
  assert.equal(log.length, 0, 'no box is read');
  assert.equal(styles, 1, 'only the opacity the root fades to');
  assert.deepEqual(fades, [FADE_MS]);
  assert.equal(renders, 1);
});

test('a page of MAX_MEASURED marked elements is still measured', async () => {
  const log: Step[] = [];
  const { styles, fades } = await switched(marked(MAX_MEASURED, log));
  // Each box before the render and after it; nothing moved, so nothing plays.
  assert.equal(log.length, 2 * MAX_MEASURED);
  assert.equal(styles, MAX_MEASURED);
  assert.deepEqual(fades, []);
});

test('a render that takes the page past MAX_MEASURED fades without measuring again', async () => {
  const log: Step[] = [];
  const before = marked(3, log);
  const { styles, fades } = await switched(before, marked(MAX_MEASURED + 1, log));
  assert.deepEqual(
    before.map((element) => element.reads),
    [1, 1, 1],
  );
  assert.equal(log.length, 3, 'no box of the new page is read');
  assert.equal(styles, 1, 'only the opacity the root fades to');
  assert.deepEqual(fades, [FADE_MS]);
});
