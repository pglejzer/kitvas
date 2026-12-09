// A part carried out of its card that cannot draw on its own comes back at once (plan 31): the
// wait for the new thing's frame (`drawnOf`), the rule (`cannotDraw`), and the undo of the carry
// with its note (`drawnOrBack`), over a fake window, frame and history.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import {
  cannotDraw,
  drawnOf,
  drawnOrBack,
  HOLD_MS,
} from '../../../../../client/studio/board/carry/drawn.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';

const saved = { window: globalThis.window, document: globalThis.document };
/** The page's note (`toast`). */
let note = { textContent: '', hidden: true };

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  note = { textContent: '', hidden: true };
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: { getElementById: () => null },
  });
});
afterEach(() => {
  mock.timers.reset();
  Object.assign(globalThis, saved);
});

/** Lets every promise that is due settle. */
const settled = (): Promise<void> => new Promise((done) => setImmediate(done));

/** The new thing's frame. */
const source = {};
const frame: Frame = {
  role: 'current',
  channel: 't'.repeat(20),
  element: { contentWindow: source } as unknown as HTMLIFrameElement,
  ready: true,
};

/** The frame tells a box: what its page shows, its root's size and its element's (`held`). */
function told(thing: string, root: [number, number], held: [number, number]): void {
  const reach = { top: 0, right: 0, bottom: 0, left: 0 };
  const [width, height] = root;
  const data = {
    kitvas: 1,
    channel: frame.channel,
    type: 'box',
    width,
    height,
    reach,
    thing,
    held: { width: held[0], height: held[1] },
    ground: null,
  };
  window.dispatchEvent(Object.assign(new Event('message'), { origin: 'null', source, data }));
}

/** What the carry out of the card wrote: one request, one undo step. */
const OPS: EditOp[] = [
  { op: 'addThing', name: 'Link1', x: 40, y: 40, box: 120, card: 1280 },
  {
    op: 'moveElement',
    id: 'sections/Hero:section/Link',
    anchor: 'board/Link1:div',
    place: 'first',
  },
];
/** Where the element stood in its card. */
const HAD = { x: 10, y: 20, width: 120, height: 24 };

/** The editor: the page for its note, and a history whose top step sent `top`. */
function editor(top: readonly EditOp[]) {
  const asked: (readonly EditOp[] | undefined)[] = [];
  const ctx = {
    main: { querySelector: () => note },
    history: {
      undo(only?: readonly EditOp[]) {
        asked.push(only);
        return Promise.resolve(only === top);
      },
    },
  } as unknown as Pick<EditorContext, 'main' | 'history'>;
  return { ctx, asked };
}

test('cannotDraw: a render that threw, or no box in the thing where the card had one', () => {
  assert.equal(cannotDraw('threw', null), true);
  assert.equal(cannotDraw('empty', HAD), true);
  assert.equal(cannotDraw('empty', null), false);
  assert.equal(cannotDraw('empty', { ...HAD, height: 0 }), false);
  assert.equal(cannotDraw('drew', HAD), false);
  assert.equal(cannotDraw('silent', HAD), false);
});

test('a thing whose render threw undoes the carry at once, and the note says why', async () => {
  const { ctx, asked } = editor(OPS);
  const done = drawnOrBack(ctx, frame, HAD, OPS);
  // The build the frame loaded first lacks the thing: passed over.
  told('missing', [0, 0], [0, 0]);
  await settled();
  assert.deepEqual(asked, []);
  told('threw', [0, 0], [0, 0]);
  await done;
  assert.deepEqual(asked, [OPS]);
  assert.equal(note.textContent, 'board.bound.parent');
  assert.equal(note.hidden, false);
});

test('a thing that draws its element of no height while the card gave it one undoes the carry', async () => {
  const { ctx, asked } = editor(OPS);
  const done = drawnOrBack(ctx, frame, HAD, OPS);
  told('shown', [320, 0], [320, 0]);
  await settled();
  // An image may still load: nothing is undone before the wait is over.
  assert.deepEqual(asked, []);
  mock.timers.tick(HOLD_MS);
  await done;
  assert.deepEqual(asked, [OPS]);
  assert.equal(note.textContent, 'board.bound.parent');
});

test('an element that had no box in its card stays, whatever its thing draws', async () => {
  for (const had of [null, { ...HAD, width: 0 }]) {
    const { ctx, asked } = editor(OPS);
    const done = drawnOrBack(ctx, frame, had, OPS);
    told('shown', [320, 0], [0, 0]);
    mock.timers.tick(HOLD_MS);
    await done;
    assert.deepEqual(asked, []);
  }
  assert.equal(note.textContent, '');
});

test("an absolute, clipped element stays out: its own box counts, not its root's", async () => {
  const { ctx, asked } = editor(OPS);
  const done = drawnOrBack(ctx, frame, HAD, OPS);
  const drawn = drawnOf(frame);
  // A visually hidden text: the root draws 320 wide and 0 tall, the text its own size.
  told('shown', [320, 0], [181, 18]);
  assert.equal(await drawn, 'drew');
  await done;
  assert.deepEqual(asked, []);
  assert.equal(note.textContent, '');
});

test('a step the person made after the carry is never undone, and no note shows', async () => {
  const later: EditOp[] = [{ op: 'placeThing', name: 'Link1', x: 80, y: 40 }];
  const { ctx, asked } = editor(later);
  const done = drawnOrBack(ctx, frame, HAD, OPS);
  told('threw', [0, 0], [0, 0]);
  await done;
  // The history is asked to undo the carry's own step only, and that is no longer on top.
  assert.deepEqual(asked, [OPS]);
  assert.equal(note.textContent, '');
});

test('a thing that never answers past a build without it stays as it is', async () => {
  const { ctx, asked } = editor(OPS);
  const done = drawnOrBack(ctx, frame, HAD, OPS);
  told('missing', [0, 0], [0, 0]);
  mock.timers.tick(HOLD_MS);
  await done;
  assert.deepEqual(asked, []);
  // No frame to wait for at all.
  assert.equal(await drawnOf(undefined), 'silent');
  await drawnOrBack(ctx, undefined, HAD, OPS);
  assert.deepEqual(asked, []);
});
