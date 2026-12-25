import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_CANVAS_PX,
  MAX_DELTA,
  MAX_SECTIONS,
} from '../../../../client/channel/canvas-protocol.ts';
import { parseFrameMessage } from '../../../../client/channel/protocol.ts';
import {
  anchorOf,
  boxOf,
  isField,
  isSectionRoot,
  outermostOf,
  pressedBySpace,
  revealBlock,
  type SectionRect,
  type SpaceLike,
  scrollRatio,
  scrollTopFor,
  scrollTopOf,
  sectionBoxes,
  spaceStep,
  type WheelLike,
  wheelOf,
} from '../../../../client/frame/page/canvas.ts';

const CHANNEL = 'abcdefghijklmnop';

const wheel = (fields: Partial<WheelLike> = {}): WheelLike => ({
  ctrlKey: false,
  metaKey: false,
  clientX: 100,
  clientY: 50,
  deltaY: -4,
  deltaMode: 0,
  ...fields,
});

const key = (type: string, fields: Partial<SpaceLike> = {}): SpaceLike => ({
  type,
  code: 'Space',
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...fields,
});

const EDITING = { edit: true, down: false, field: false, keyed: false };

test('a plain wheel stays in the frame: it scrolls the page there', () => {
  assert.equal(wheelOf(wheel()), null);
});

test('Ctrl or Cmd with the wheel, and a pinch, go to the page with the pointer', () => {
  const sent = { x: 100, y: 50, deltaY: -4 };
  assert.deepEqual(wheelOf(wheel({ ctrlKey: true })), sent);
  assert.deepEqual(wheelOf(wheel({ metaKey: true })), sent);
});

test('a wheel that reports lines or pages is sent in pixels', () => {
  assert.equal(wheelOf(wheel({ ctrlKey: true, deltaY: 3, deltaMode: 1 }))?.deltaY, 48);
  assert.equal(wheelOf(wheel({ ctrlKey: true, deltaY: -1, deltaMode: 2 }))?.deltaY, -400);
});

test('what is sent for a wheel always passes the protocol', () => {
  const far = wheelOf(wheel({ ctrlKey: true, clientX: 1e9, clientY: -1e9, deltaY: 1e9 }));
  assert.deepEqual(far, { x: MAX_CANVAS_PX, y: -MAX_CANVAS_PX, deltaY: MAX_DELTA });
  const message = { kitvas: 1, channel: CHANNEL, type: 'zoom-wheel', ...far };
  assert.ok(parseFrameMessage(message, CHANNEL));
  assert.equal(wheelOf(wheel({ ctrlKey: true, deltaY: Number.NaN })), null);
  assert.equal(wheelOf(wheel({ ctrlKey: true, clientX: Number.POSITIVE_INFINITY })), null);
});

test('inputs, textareas, selects and text edited in place are fields', () => {
  assert.ok(isField({ tagName: 'INPUT' }));
  assert.ok(isField({ tagName: 'textarea' }));
  assert.ok(isField({ tagName: 'SELECT' }));
  assert.ok(isField({ tagName: 'P', isContentEditable: true }));
  assert.ok(!isField({ tagName: 'BUTTON' }));
  assert.ok(!isField({ tagName: 'DIV', isContentEditable: false }));
  assert.ok(!isField({}));
  assert.ok(!isField(null));
});

test('in Edit mode Space goes down once and is kept from the page', () => {
  assert.deepEqual(spaceStep(key('keydown'), EDITING), { send: true, prevent: true });
  // The key repeats while held: the page is not told again, and the frame still does not scroll.
  const held = { ...EDITING, down: true };
  assert.deepEqual(spaceStep(key('keydown'), held), { send: null, prevent: true });
  assert.deepEqual(spaceStep(key('keyup'), held), { send: false, prevent: true });
});

test('in Preview Space pans too', () => {
  const preview = { edit: false, down: false, field: false, keyed: false };
  assert.deepEqual(spaceStep(key('keydown'), preview), { send: true, prevent: true });
  const held = { ...preview, down: true };
  assert.deepEqual(spaceStep(key('keydown'), held), { send: null, prevent: true });
  assert.deepEqual(spaceStep(key('keyup'), held), { send: false, prevent: true });
});

test('in Preview Space presses the control that keyboard focus is on', () => {
  const nothing = { send: null, prevent: false };
  const keyed = { edit: false, down: false, field: false, keyed: true };
  assert.deepEqual(spaceStep(key('keydown'), keyed), nothing);
  assert.deepEqual(spaceStep(key('keyup'), keyed), nothing);
  // In Edit the prototype's controls do not act, so Space is the canvas's there.
  assert.deepEqual(spaceStep(key('keydown'), { ...keyed, edit: true }), {
    send: true,
    prevent: true,
  });
});

test('Space presses buttons, summaries and elements with a pressing role', () => {
  assert.ok(pressedBySpace({ tagName: 'BUTTON', role: null }));
  assert.ok(pressedBySpace({ tagName: 'summary', role: null }));
  for (const role of ['button', 'checkbox', 'switch', 'radio', 'tab', 'option', 'menuitem']) {
    assert.ok(pressedBySpace({ tagName: 'DIV', role }), role);
  }
  // Space scrolls past a link; it does not follow it.
  assert.ok(!pressedBySpace({ tagName: 'A', role: null }));
  assert.ok(!pressedBySpace({ tagName: 'DIV', role: 'region' }));
  assert.ok(!pressedBySpace({ tagName: 'BODY', role: null }));
  assert.ok(!pressedBySpace(null));
});

test('Space typed into a field, or with Ctrl, Cmd or Alt, is not a pan', () => {
  const nothing = { send: null, prevent: false };
  assert.deepEqual(spaceStep(key('keydown'), { ...EDITING, field: true }), nothing);
  assert.deepEqual(spaceStep(key('keydown', { ctrlKey: true }), EDITING), nothing);
  assert.deepEqual(spaceStep(key('keydown', { metaKey: true }), EDITING), nothing);
  assert.deepEqual(spaceStep(key('keydown', { altKey: true }), EDITING), nothing);
});

test('a Space that went down always comes up, whatever happened meanwhile', () => {
  // Edit mode went off, or focus moved into a field, while the key was held.
  const up = { send: false, prevent: true };
  assert.deepEqual(spaceStep(key('keyup'), { ...EDITING, edit: false, down: true }), up);
  assert.deepEqual(spaceStep(key('keyup'), { ...EDITING, down: true, field: true }), up);
  assert.deepEqual(
    spaceStep(key('keyup'), { ...EDITING, edit: false, down: true, keyed: true }),
    up,
  );
  assert.deepEqual(spaceStep(key('keyup', { ctrlKey: true }), { ...EDITING, down: true }), up);
});

test('other keys and other events mean nothing to the pan', () => {
  const nothing = { send: null, prevent: false };
  assert.deepEqual(spaceStep(key('keydown', { code: 'Enter' }), EDITING), nothing);
  assert.deepEqual(spaceStep(key('keyup', { code: 'KeyA' }), { ...EDITING, down: true }), nothing);
  assert.deepEqual(spaceStep(key('keypress'), EDITING), nothing);
});

test('an element box is sent in the frame viewport pixels, and passes the protocol', () => {
  const box = boxOf({ left: -12.5, top: 300, width: 240, height: 48 });
  assert.deepEqual(box, { x: -12.5, y: 300, width: 240, height: 48 });
  const located = { ...box, room: 240 };
  const message = { kitvas: 1, channel: CHANNEL, type: 'located', request: 1, box: located };
  assert.ok(parseFrameMessage(message, CHANNEL));
});

test('a box the protocol would refuse is sent as none, and a huge one is cut', () => {
  assert.equal(boxOf({ left: Number.NaN, top: 0, width: 1, height: 1 }), null);
  assert.equal(boxOf({ left: MAX_CANVAS_PX + 1, top: 0, width: 1, height: 1 }), null);
  assert.equal(boxOf({ left: 0, top: 0, width: -1, height: 1 }), null);
  const tall = boxOf({ left: 0, top: 0, width: 10, height: 5e6 });
  assert.deepEqual(tall, { x: 0, y: 0, width: 10, height: MAX_CANVAS_PX });
  const located = { ...tall, room: 10 };
  const message = { kitvas: 1, channel: CHANNEL, type: 'located', request: 1, box: located };
  assert.ok(parseFrameMessage(message, CHANNEL));
});

test('what an element stands in ends at the root its own function returns', () => {
  const row = 'sections/Folders:TreeItem';
  const label = `${row}/TreeItemLayout/span.2`;
  // The nodes another file draws between and around them are not its own.
  const page = ['sections/App:main/nav/Tree', 'sections/App:main'];
  assert.equal(outermostOf([label, 'parts/Line:div', `${row}/TreeItemLayout`, row, ...page]), 3);
  // A component that draws itself: the nearest root.
  assert.equal(outermostOf([label, row, `${row}/Tree`, row, ...page]), 1);
  // A root that draws no node of its own: the last node inside it.
  assert.equal(outermostOf([label, `${row}/TreeItemLayout`, ...page]), 1);
  assert.equal(outermostOf([row, ...page]), 0);
  assert.equal(outermostOf([`${row}.2/b`, `${row}.2`, row]), 1);
});

test('compare scrolls both sides to the same place of each page', () => {
  assert.equal(scrollRatio(0, 3000, 800), 0);
  assert.equal(scrollRatio(1100, 3000, 800), 0.5);
  assert.equal(scrollRatio(2200, 3000, 800), 1);
  // Past the end (an elastic scroll) and before the start stay inside.
  assert.equal(scrollRatio(2600, 3000, 800), 1);
  assert.equal(scrollRatio(-40, 3000, 800), 0);
  // A page no taller than the view, or a broken number, is at the top.
  assert.equal(scrollRatio(10, 800, 800), 0);
  assert.equal(scrollRatio(Number.NaN, 3000, 800), 0);
  // The other side is shorter: the same ratio lands at its own middle.
  assert.equal(scrollTopOf(0.5, 2000, 800), 600);
  assert.equal(scrollTopOf(2, 2000, 800), 1200);
  assert.equal(scrollTopOf(0.5, 500, 800), 0);
});

/** A section root at `top`, `height` tall, across a view 390 wide. */
const root = (name: string, top: number, height: number): SectionRect => ({
  id: `sections/${name}:section`,
  rect: { left: 0, top, width: 390, height },
});

test('the section roots the view meets are answered, each cut to the view, and pass the protocol', () => {
  const page = [root('Hero', -300, 500), root('Plans', 200, 900), root('Footer', 1100, 200)];
  const boxes = sectionBoxes(page, 390, 844);
  assert.deepEqual(boxes, [
    { id: 'sections/Hero:section', box: { x: 0, y: 0, width: 390, height: 200 } },
    { id: 'sections/Plans:section', box: { x: 0, y: 200, width: 390, height: 644 } },
  ]);
  const message = { kitvas: 1, channel: CHANNEL, type: 'section-boxes', request: 3, boxes };
  assert.ok(parseFrameMessage(message, CHANNEL));
  // Above or below the view, or of no size: none.
  assert.deepEqual(sectionBoxes([root('Hero', -500, 500), root('Gap', 100, 0)], 390, 844), []);
  const many = Array.from({ length: MAX_SECTIONS + 5 }, (_, index) => root(`S${index}`, index, 1));
  assert.equal(sectionBoxes(many, 390, 844).length, MAX_SECTIONS);
});

test('a scroll is anchored to the section whose top is nearest the view top, as a share of it', () => {
  // The view's top is 100 px into a section 400 tall.
  assert.deepEqual(anchorOf([{ id: 'a', top: -100, height: 400 }], 0), { id: 'a', share: 0.25 });
  // A section starting just below the view's top is nearer than one far above.
  const pair = [
    { id: 'a', top: -900, height: 1000 },
    { id: 'b', top: 50, height: 200 },
  ];
  assert.deepEqual(anchorOf(pair, 0), { id: 'b', share: -0.25 });
  // The share stays inside −1 to 1, and a section of no height is no anchor.
  assert.deepEqual(anchorOf([{ id: 'c', top: 300, height: 100 }], 0), { id: 'c', share: -1 });
  assert.equal(anchorOf([{ id: 'd', top: 0, height: 0 }], 0), undefined);
  assert.equal(anchorOf([], 0), undefined);
});

test('a card that follows puts its own copy of the section where the other card shows it', () => {
  const sections = [
    { id: 'sections/Hero:section', top: 0, height: 900 },
    { id: 'sections/Plans:section', top: 900, height: 1200 },
  ];
  const anchor = { id: 'sections/Plans:section', share: 0.5 };
  // Half way into Plans at this width: 900 + 600.
  assert.equal(scrollTopFor(anchor, sections, 0.1, 4000, 800), 1500);
  // Never past the ends of the page.
  assert.equal(scrollTopFor({ ...anchor, share: 1 }, sections, 0, 2000, 800), 1200);
  assert.equal(scrollTopFor({ id: 'sections/Hero:section', share: -1 }, sections, 0, 4000, 800), 0);
});

test('a section hidden at one width falls back to the share of the page', () => {
  const sections = [{ id: 'sections/Hero:section', top: 0, height: 900 }];
  const hidden = { id: 'sections/Banner:section', share: 0.2 };
  assert.equal(scrollTopFor(hidden, sections, 0.5, 2000, 800), scrollTopOf(0.5, 2000, 800));
  // Compare sends no anchor: the ratio alone.
  assert.equal(scrollTopFor(undefined, sections, 0.5, 2000, 800), 600);
});

test('an element brought into view lands in the middle, a tall one at its start, a shown one stays', () => {
  // All of it shows: the page does not move.
  assert.equal(revealBlock(100, 300, 800), null);
  assert.equal(revealBlock(0, 800, 800), null);
  // Below or above the view, or cut by its edge: the middle of the view.
  assert.equal(revealBlock(1200, 1260, 800), 'center');
  assert.equal(revealBlock(-300, -240, 800), 'center');
  assert.equal(revealBlock(760, 840, 800), 'center');
  // Taller than the view: its start.
  assert.equal(revealBlock(900, 2400, 800), 'start');
  assert.equal(revealBlock(-100, 1200, 800), 'start');
});

test('a section root is a drawn top element of a section, whatever its tag or number', () => {
  assert.equal(isSectionRoot('sections/Insights:section.3', null), true);
  assert.equal(isSectionRoot('sections/Hero:Stack', null), true);
  assert.equal(isSectionRoot('sections/Kpis:svg', 'sections/Kpis:section'), false);
  assert.equal(isSectionRoot('board/Menu1:div', null), false);
  // What a kit component draws elsewhere (a dialog's content in a portal) has nothing marked
  // around it and is still no root: its id is not a top element of its file.
  assert.equal(isSectionRoot('sections/Hero:Dialog/div', null), false);
});
