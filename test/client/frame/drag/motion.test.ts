import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FADE_MS } from '../../../../client/frame/drag/motion/flip.ts';
import { createMotion, MAX_MEASURED } from '../../../../client/frame/drag/motion/motion.ts';
import { type Child, Marked, type Step, standing } from '../fake-page.ts';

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
    // The window's size: an element below 500 is out of sight.
    innerWidth: 1000,
    innerHeight: 500,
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

/** A marked element with nodes of its own; `played` says what each animation on it changes. */
class Shown extends Marked {
  played: string[] = [];

  constructor(nodes: Child[], top: number) {
    super('x:Text', { ...BLOCK, top }, []);
    this.childNodes = nodes;
  }

  animate(keyframes: object[]) {
    this.played.push(Object.keys(keyframes[0] ?? {})[0] ?? '');
    return { finished: Promise.resolve(), cancel: () => undefined };
  }
}

const text = (words: string): Child => ({ nodeType: 3, nodeValue: words });

/** An element inside a marked one that has no mark of its own. */
const inner = (words: string): Child => ({
  nodeType: 1,
  childNodes: [text(words)],
  getAttribute: () => null,
});

/** Elements that say `words`, one under another, the first at `top`. */
const worded = (words: string[], top: number): Shown[] =>
  words.map((word, index) => new Shown([text(word)], top + index * 20));

const played = (elements: Shown[]): string[][] => elements.map((element) => element.played);

const GLIDES = ['transform'];
const FADES = ['opacity'];

test('an element that says something else fades where it is; the others glide', async () => {
  const after = worded(['Cart', '2', 'Buy', 'Help', 'Terms'], 50);
  const { fades } = await switched(worded(['Cart', '1', 'Buy', 'Help', 'Terms'], 0), after);
  assert.deepEqual(fades, [], 'the root does not fade');
  assert.deepEqual(played(after), [GLIDES, FADES, GLIDES, GLIDES, GLIDES]);
});

test('the words of an unmarked inner element are its own, those of a marked one not', async () => {
  const page = (words: string, top: number): Shown[] => {
    const marked = new Shown([text(words)], top + 20);
    const kept = worded(['Cart', 'Help', 'Terms'], top + 60);
    return [new Shown([inner(words)], top), new Shown([marked], top + 40), marked, ...kept];
  };
  const after = page('Steel', 50);
  await switched(page('Oak', 0), after);
  assert.deepEqual(played(after), [FADES, GLIDES, FADES, GLIDES, GLIDES, GLIDES]);
});

test('a picture that is another picture fades instead of stretching', async () => {
  const picture = (src: string, top: number): Shown[] => {
    const element = new Shown([], top);
    element.src = src;
    return [element, ...worded(['Cart', 'Help'], top + 20)];
  };
  const after = picture('steel.png', 50);
  await switched(picture('oak.png', 0), after);
  assert.deepEqual(played(after), [FADES, GLIDES, GLIDES]);
});

/** Three elements that say `words`, then `kept` that say the same before and after, at `keptTop`. */
const mixed = (words: string[], top: number, kept: number, keptTop = top + 60): Shown[] => [
  ...worded(words, top),
  ...worded(Array<string>(kept).fill('Help'), keptTop),
];

const OLD = ['Lamp', 'Oak', '40 cm'];
const NEW = ['Kettle', 'Steel', '2 l'];

test('when most of what is in sight is new, the root fades and nothing else plays', async () => {
  const after = mixed(NEW, 50, 2);
  const { fades } = await switched(mixed(OLD, 0, 2), after);
  assert.deepEqual(fades, [FADE_MS]);
  assert.deepEqual(played(after), [[], [], [], [], []]);
});

test('with most of what is in sight unchanged, the root does not fade', async () => {
  const after = mixed(NEW, 50, 6);
  const { fades } = await switched(mixed(OLD, 0, 6), after);
  assert.deepEqual(fades, []);
  assert.deepEqual(played(after), [FADES, FADES, FADES, ...Array<string[]>(6).fill(GLIDES)]);
});

test('unchanged elements out of sight do not count', async () => {
  const { fades } = await switched(mixed(OLD, 0, 20, 600), mixed(NEW, 50, 20, 650));
  assert.deepEqual(fades, [FADE_MS]);
});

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
