import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { createSpare, type Spare } from '../../../../../client/studio/board/carry/spare.ts';
import { frameHeight } from '../../../../../client/studio/canvas/width.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';

/** An element as the spare uses it: its attributes, style, children and, for a frame, its window. */
class FakeElement {
  className = '';
  hidden = false;
  width = '';
  src = '';
  tabIndex = 0;
  readonly style: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  readonly posted: Record<string, unknown>[] = [];
  readonly contentWindow = {
    postMessage: (message: Record<string, unknown>) => this.posted.push(message),
  };
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  append(...children: FakeElement[]): void {
    this.children.push(...children);
  }
}

const saved = {
  window: globalThis.window,
  document: globalThis.document,
  requestAnimationFrame: globalThis.requestAnimationFrame,
};
let frames: (() => void)[] = [];

beforeEach(() => {
  frames = [];
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: { createElement: () => new FakeElement() },
    requestAnimationFrame: (run: () => void) => frames.push(run),
  });
});
afterEach(() => {
  Object.assign(globalThis, saved);
});

/** Runs the frames asked for so far. */
function nextFrame(): void {
  const due = frames;
  frames = [];
  for (const run of due) run();
}

const LEAD = 'l'.repeat(20);
const ID = 'sections/Hero:Stack/Button';

/**
 * A spare beside a lead frame 390 px wide, the canvas's world it lies in, its picture and its own
 * frame.
 */
function setup(): { spare: Spare; world: FakeElement; picture: FakeElement; frame: FakeElement } {
  const world = new FakeElement();
  const main = { dataset: { state: 'filled' }, querySelector: () => world };
  const element = {
    src: `http://127.0.0.1:5001/f/key/hero/v1/?w=390#kitvas=${LEAD}&studio=5000`,
    width: '390',
  };
  const lead = { role: 'current', channel: LEAD, element, ready: true };
  const spare = createSpare(main as unknown as HTMLElement, lead as unknown as Frame);
  const picture = spare.picture as unknown as FakeElement;
  const [frame] = picture.children;
  assert.ok(frame);
  return { spare, world, picture, frame };
}

/** The channel of the spare's own address. */
function channelOf(frame: FakeElement): string {
  const found = /^#kitvas=([A-Za-z0-9_-]+)&/.exec(new URL(frame.src).hash)?.[1];
  assert.ok(found);
  return found;
}

/** A message of the spare's frame, as the page's window hears it. */
function tell(frame: FakeElement, data: Record<string, unknown>): void {
  const event = Object.assign(new Event('message'), {
    origin: 'null',
    source: frame.contentWindow,
    data: { kitvas: 1, channel: channelOf(frame), ...data },
  });
  window.dispatchEvent(event);
}

const ready = (frame: FakeElement): void =>
  tell(frame, { type: 'ready', state: 'filled', choice: {} });

test('the spare lies hidden in the world and loads the build the lead shows, on its own channel', () => {
  const { world, picture, frame, spare } = setup();
  assert.equal(world.children[0], picture);
  assert.equal(picture.hidden, true);
  assert.equal(frame.attributes.get('sandbox'), 'allow-scripts');
  spare.load();
  const url = new URL(frame.src);
  assert.equal(url.searchParams.get('state'), 'filled');
  assert.match(url.hash, /&studio=5000$/);
  assert.notEqual(channelOf(frame), LEAD);
  assert.equal(frame.width, '390', 'the window of the lead card');
});

test('before its frame says ready the spare shows nothing and asks nothing', async () => {
  const { spare, frame } = setup();
  spare.load();
  assert.equal(await spare.show(390, [ID]), null);
  assert.equal(frame.posted.length, 0);
});

test('a ready spare is told `only` the elements, at the card width, and is cut to their box on their ground', async () => {
  const { spare, picture, frame } = setup();
  spare.load();
  ready(frame);
  const shown = spare.show(390, [ID, `${ID}.2`]);
  assert.deepEqual(frame.posted, [
    { kitvas: 1, channel: channelOf(frame), type: 'only', request: 1, ids: [ID, `${ID}.2`] },
  ]);
  const ground = { colour: 'rgb(250, 250, 250)', radius: '4px' };
  tell(frame, {
    type: 'only-box',
    request: 1,
    box: { x: 4, y: 12, width: 120, height: 40 },
    ground,
  });
  assert.deepEqual(await shown, { width: 120, height: 40 });
  assert.equal(picture.hidden, false);
  assert.deepEqual(
    [picture.style.width, picture.style.height, frame.style.left, frame.style.top],
    ['120px', '40px', '-4px', '-12px'],
  );
  // One element alone stands on the ground it stood on, in its own corners.
  assert.deepEqual(
    [picture.style.backgroundColor, picture.style.borderRadius],
    ['rgb(250, 250, 250)', '4px'],
  );
});

test('one copy of a list element is asked for by its place among the copies (FX4)', async () => {
  const { spare, frame } = setup();
  spare.load();
  ready(frame);
  const shown = spare.show(390, [ID], 2);
  assert.deepEqual(frame.posted, [
    { kitvas: 1, channel: channelOf(frame), type: 'only', request: 1, ids: [ID], item: 2 },
  ]);
  tell(frame, {
    type: 'only-box',
    request: 1,
    box: { x: 0, y: 0, width: 90, height: 24 },
    ground: null,
  });
  assert.deepEqual(await shown, { width: 90, height: 24 });
});

test('a new width is laid out before the frame is asked: it measures at the card width', () => {
  const { spare, frame } = setup();
  spare.load();
  ready(frame);
  void spare.show(768, [ID]);
  assert.equal(frame.width, '768');
  assert.equal(frame.style.width, '768px');
  assert.equal(frame.style.height, `${frameHeight(768)}px`);
  assert.deepEqual(frame.posted, [], 'not in the frame the width changes in');
  nextFrame();
  assert.deepEqual(frame.posted, [], 'nor in the frame that lays it out');
  nextFrame();
  assert.deepEqual(frame.posted, [
    { kitvas: 1, channel: channelOf(frame), type: 'only', request: 1, ids: [ID] },
  ]);
});

test('a carry that ended before its new width was laid out asks nothing', () => {
  const { spare, frame } = setup();
  spare.load();
  ready(frame);
  void spare.show(768, [ID]);
  spare.hide();
  nextFrame();
  nextFrame();
  assert.equal(frame.posted.length, 0);
  // A newer show asks for itself only.
  void spare.show(1280, [ID]);
  void spare.show(1280, [`${ID}.2`]);
  nextFrame();
  nextFrame();
  assert.deepEqual(
    frame.posted.map((one) => [one.request, one.ids]),
    [[3, [`${ID}.2`]]],
  );
});

test('a frame without the element answers null and the picture stays hidden', async () => {
  const { spare, frame } = setup();
  spare.load();
  ready(frame);
  const shown = spare.show(390, [ID]);
  tell(frame, { type: 'only-box', request: 1, box: null, ground: null });
  assert.equal(await shown, null);
  assert.equal(spare.picture.hidden, true);
});

test('an answer nothing waits for shows nothing: a newer show and hide each end the one before', async () => {
  const { spare, frame } = setup();
  spare.load();
  ready(frame);
  const first = spare.show(390, [ID]);
  const second = spare.show(390, [`${ID}.2`]);
  assert.equal(await first, null);
  const box = { x: 0, y: 0, width: 50, height: 20 };
  // The first request's answer comes late: the second is the one asked now.
  tell(frame, { type: 'only-box', request: 1, box, ground: null });
  assert.equal(spare.picture.hidden, true);
  spare.hide();
  assert.equal(await second, null);
  tell(frame, { type: 'only-box', request: 2, box, ground: null });
  assert.equal(spare.picture.hidden, true, 'the carry ended: its picture never shows');
});

test('loading again (a new build) waits for the next ready', async () => {
  const { spare, frame } = setup();
  spare.load();
  ready(frame);
  spare.load();
  assert.equal(await spare.show(390, [ID]), null);
});
