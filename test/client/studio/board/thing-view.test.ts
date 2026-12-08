// What a thing's label offers by its marks (plan 31, CB1 and CC4): Put back for a thing with a home,
// Use, Discard and Compare for one of Claude's variants, nothing for the rest. A variant thing
// whose mark is gone (the person edited it) offers nothing any more. And the wait for a thing's
// frame to draw (`loaded`): counted from each load of its page, so a page that takes long to load,
// as a heavy kit's does, is never said to be an error. Over a fake DOM and a fake clock.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import {
  actsOf,
  createThingFigure,
  NO_BOX_MS,
} from '../../../../client/studio/board/thing-view.ts';
import type { Thing } from '../../../../src/shared/values/board.ts';

const plain: Thing = { name: 'Variant1', x: 0, y: 0, box: 300, card: 1280 };

test('the label offers the buttons that go with the marks', () => {
  assert.deepEqual(actsOf(plain), []);
  const home = { anchor: 'sections/Hero:section/h1', place: 'after' } as const;
  assert.deepEqual(actsOf({ ...plain, home }), ['put-back']);
  const origin = { id: 'sections/roster/RosterRow:li/Badge', reads: [] };
  assert.deepEqual(actsOf({ ...plain, origin }), ['put-back']);
  assert.deepEqual(actsOf({ ...plain, variant: { request: 'r1', index: 0 } }), [
    'use',
    'discard',
    'compare',
  ]);
});

/** An element that keeps what the figure sets on it. */
class Node {
  className = '';
  textContent = '';
  hidden = false;
  tabIndex = 0;
  title = '';
  width = '';
  src = '';
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, unknown> = { setProperty: () => undefined };
  readonly flags = new Set<string>();
  append(): void {}
  replaceChildren(): void {}
  setAttribute(): void {}
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.flags.add(name);
    else this.flags.delete(name);
  }
}

const saved = { document: globalThis.document };

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  Object.assign(globalThis, { document: { createElement: () => new Node() } });
});
afterEach(() => {
  mock.timers.reset();
  Object.assign(globalThis, saved);
});

function figureOf() {
  const made = createThingFigure({
    thing: { name: 'Avatar1', x: 0, y: 0, box: 32, card: 390 },
    channel: 'a'.repeat(20),
    src: undefined,
    texts: { thing: '{name} on the board', cannot: 'This cannot be drawn.' },
  });
  const cannot = (): boolean => (made.view.figure as unknown as Node).flags.has('data-cannot');
  return { made, cannot };
}

test('a page that takes long to load is no error: the wait starts once it has loaded', () => {
  const { made, cannot } = figureOf();
  mock.timers.tick(NO_BOX_MS * 3);
  assert.equal(cannot(), false, 'still loading');
  made.loaded(() => false);
  mock.timers.tick(NO_BOX_MS - 1);
  assert.equal(cannot(), false);
  mock.timers.tick(1);
  assert.equal(cannot(), true, 'loaded, and drew nothing in the wait');
});

test('each load of the page counts again: a new build taken has the whole wait', () => {
  const { made, cannot } = figureOf();
  made.loaded(() => false);
  mock.timers.tick(NO_BOX_MS - 1_000);
  made.loaded(() => false);
  mock.timers.tick(NO_BOX_MS - 1);
  assert.equal(cannot(), false);
  mock.timers.tick(1);
  assert.equal(cannot(), true);
});

test('a page of a build without the thing waits for the build that has it: no error', () => {
  const { made, cannot } = figureOf();
  made.loaded(() => false);
  made.shows('missing');
  mock.timers.tick(NO_BOX_MS * 3);
  assert.equal(cannot(), false, 'its build is on its way');
  // The build with it came, and its render threw.
  made.shows('threw');
  made.loaded(() => false);
  mock.timers.tick(NO_BOX_MS);
  assert.equal(cannot(), true);
});

test('a thing that drew in the wait says nothing', () => {
  const { made, cannot } = figureOf();
  made.loaded(() => true);
  mock.timers.tick(NO_BOX_MS);
  assert.equal(cannot(), false);
});

test('a thing stands on the ground its frame told, in its own corners, and on none once told none', () => {
  const { made } = figureOf();
  const style = (made.view.figure as unknown as Node).style;
  const reach = { top: 0, right: 0, bottom: 0, left: 0 };
  made.told(80, 32, reach, { colour: 'rgb(250, 250, 250)', radius: '4px' });
  assert.deepEqual([style.backgroundColor, style.borderRadius], ['rgb(250, 250, 250)', '4px']);
  // An element that paints a background of its own shows on the canvas as it is.
  made.told(80, 32, reach, null);
  assert.deepEqual([style.backgroundColor, style.borderRadius], ['', '']);
});
