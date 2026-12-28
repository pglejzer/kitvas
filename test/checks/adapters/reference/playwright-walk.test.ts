// The walk's time (`walkStates`): an example the time does not reach in a window is left unwalked
// in every window, so nothing is said of it, as of one whose walk failed. Over a fake page that
// names each script it is asked to run, and a fake clock.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { walkStates } from '../../../../src/checks/adapters/reference/playwright-walk.ts';

type WalkPage = Parameters<typeof walkStates>[0];

beforeEach(() => mock.timers.enable({ apis: ['Date'], now: 0 }));
afterEach(() => mock.timers.reset());

/**
 * A page whose examples hold `controls` controls each, all in reach; `late` passes the time when the
 * window turns to it. `kept`: each state it kept, with its example, the rest as its walk begins.
 */
function fakePage(late: number, controls = 0) {
  const dropped: unknown[] = [];
  const steps: string[] = [];
  const kept: string[] = [];
  const page = {
    viewportSize: () => ({ width: 1280, height: 900 }),
    setViewportSize: async (size: { width: number }) => {
      steps.push(`${size.width}`);
      if (size.width === late) mock.timers.tick(60_000);
    },
    evaluate: async (script: { name: string }, arg?: { key?: string; state?: string }) => {
      steps.push(script.name);
      if (script.name === 'beginExample') kept.push(`${arg?.key} rest`);
      if (script.name === 'keepState') kept.push(`${arg?.key} ${arg?.state}`);
      if (script.name === 'dropExample') dropped.push(arg);
      if (['beginExample', 'keepState', 'reached'].includes(script.name)) return true;
      if (script.name === 'prepareStates') return Array.from({ length: controls }, (_, at) => at);
      if (script.name === 'aim') return [10, 10];
      if (script.name === 'heardIn') return [];
      return script.name === 'openIn' ? null : undefined;
    },
    evaluateHandle: async () => ({ dispose: async () => undefined }),
    mouse: { move: async () => undefined, down: async () => undefined, up: async () => undefined },
    keyboard: { press: async () => undefined },
  };
  return { page: page as unknown as WalkPage, dropped, steps, kept };
}

const EXAMPLES = [
  { key: 'Chip.1', within: '[data-example="Chip.1"]' },
  { key: 'Chip.2', within: '[data-example="Chip.2"]' },
];
const WALK = {
  controls: 4,
  ms: 10_000,
  windows: [
    { width: 1280, height: 900 },
    { width: 390, height: 900 },
  ],
};

test('an example the time cut off in a later window keeps none of the states the earlier window walked', async () => {
  const { page, dropped } = fakePage(390);
  await walkStates(page, EXAMPLES, WALK);
  assert.deepEqual(dropped, ['Chip.1', 'Chip.2']);
});

test('an example walked in every window in its time is kept', async () => {
  const { page, dropped } = fakePage(0);
  await walkStates(page, EXAMPLES, WALK);
  assert.deepEqual(dropped, []);
});

test('a window hears of its new size before an example is mounted anew in it: a panel that closes on a resize stays open', async () => {
  const { page, steps } = fakePage(0);
  await walkStates(page, EXAMPLES, WALK);
  const turned = steps.indexOf('390');
  // Its listeners may answer by a timer.
  assert.deepEqual(steps.slice(turned, turned + 5), [
    '390',
    'nextFrame',
    'timersOver',
    'againIn',
    'againIn',
  ]);
});

// Failed while the first example was walked at once: a dialog that takes focus at the end of its
// entrance took it under the pointer, and the original held that as its hover.
test('what the examples mounted anew do as they enter is over before the first of them is walked', async () => {
  const { page, steps } = fakePage(0);
  await walkStates(page, EXAMPLES, WALK);
  const mounted = steps.lastIndexOf('againIn');
  assert.deepEqual(steps.slice(mounted + 1, mounted + 4), [
    'finishEntrances',
    'timersOver',
    'settle',
  ]);
});

// Failed while each example was clicked right after its walk: a click closes what another example
// shows open, whose package hears a click anywhere on the page, and that one's rest was read closed.
test('no example is clicked before every example of the window has been walked', async () => {
  const { page, kept } = fakePage(0, 1);
  await walkStates(page, EXAMPLES, WALK);
  assert.deepEqual(kept, [
    'Chip.1 rest',
    'Chip.1 active',
    'Chip.1 focus',
    'Chip.2 rest',
    'Chip.2 active',
    'Chip.2 focus',
    'Chip.1 click',
    'Chip.2 click',
    'Chip.1 rest',
    'Chip.1 active',
    'Chip.1 focus',
    'Chip.2 rest',
    'Chip.2 active',
    'Chip.2 focus',
  ]);
});
