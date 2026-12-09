import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { type FrameMessage, MAX_REACH } from '../../../../client/channel/protocol.ts';
import { onlyCss } from '../../../../client/frame/page/only.ts';
import {
  CLEAR_AROUND,
  clearAround,
  cornerShift,
  createThing,
  paintOut,
  reachOf,
  shownOf,
  sizeOf,
  thingOf,
} from '../../../../client/frame/page/thing.ts';

const PLAIN = { style: 'none', width: 0, offset: 0 };

/** A thing's root, the ancestor written around its element, and the element it holds. */
const ROOT = 'board/Shelf:div';
const LIST = `${ROOT}/ul`;
const HELD = `${LIST}/li`;

test('a frame is asked for a thing by its name, the width of its box and whether it hugs', () => {
  const card = thingOf('?state=filled&thing=PriceCard&box=320');
  assert.deepEqual(card, { name: 'PriceCard', box: 320, fit: false });
  assert.deepEqual(thingOf('?box=2560&thing=A'), { name: 'A', box: 2560, fit: false });
  assert.deepEqual(thingOf('?thing=A&box=320&fit=1'), { name: 'A', box: 320, fit: true });
  for (const search of [
    '',
    '?state=filled',
    '?thing=PriceCard',
    '?thing=priceCard&box=320',
    '?thing=Price-Card&box=320',
    '?thing=PriceCard&box=0',
    '?thing=PriceCard&box=2561',
    '?thing=PriceCard&box=12.5',
    '?thing=PriceCard&box=wide',
  ]) {
    assert.equal(thingOf(search), undefined, search);
  }
});

test('a thing that stands its element in its ancestors names the element it holds', () => {
  assert.deepEqual(thingOf(`?thing=Shelf&box=320&held=${encodeURIComponent(HELD)}`), {
    name: 'Shelf',
    box: 320,
    fit: false,
    held: HELD,
  });
  // Only an element id, so it never leaves the quotes of a rule.
  assert.equal(thingOf(`?thing=Shelf&box=320&held=${encodeURIComponent('a"]{x}')}`), undefined);
});

test('the page shows its thing, nothing of a build without it, or nothing since its render threw', () => {
  assert.equal(shownOf('shown'), 'shown');
  assert.equal(shownOf('threw'), 'threw');
  for (const mark of ['missing', undefined, '', 'other']) assert.equal(shownOf(mark), 'missing');
});

test('a box is told in whole pixels, rounded up, and an element not there has none', () => {
  // A visually hidden text (absolute, clipped) has its text's box though its root has no height.
  assert.deepEqual(sizeOf({ width: 180.2, height: 17.5 }), { width: 181, height: 18 });
  assert.deepEqual(sizeOf({ width: 320, height: 0 }), { width: 320, height: 0 });
  assert.deepEqual(sizeOf(undefined), { width: 0, height: 0 });
});

test("the body takes back what a margin moved the root from the room's corner", () => {
  const none = { x: 0, y: 0 };
  const corner = { left: MAX_REACH, top: MAX_REACH };
  assert.deepEqual(cornerShift(corner, none), none);
  // A paragraph's 13px margin went through the root that holds it: the root stands 13px lower.
  assert.deepEqual(cornerShift({ left: MAX_REACH, top: MAX_REACH + 13 }, none), { x: 0, y: -13 });
  // Measured again with that on the body, the root is at the corner and the body keeps it.
  assert.deepEqual(cornerShift(corner, { x: 0, y: -13 }), { x: 0, y: -13 });
  // The margin grew by 7px and one of 8px came on the left: each difference is added.
  const moved = { left: MAX_REACH + 8, top: MAX_REACH + 7 };
  assert.deepEqual(cornerShift(moved, { x: 0, y: -13 }), { x: -8, y: -20 });
  // A margin that went: the root stands higher than the corner, and the body gives it back.
  assert.deepEqual(cornerShift({ left: MAX_REACH, top: MAX_REACH - 13 }, { x: 0, y: -13 }), none);
});

test('an outer shadow and an outline paint past the box; an inset shadow does not', () => {
  assert.deepEqual(paintOut('none', PLAIN), { top: 0, right: 0, bottom: 0, left: 0 });
  // 4px down, 12px of blur, 2px of spread: 10 above, 14 to each side, 18 below.
  assert.deepEqual(paintOut('rgba(0, 0, 0, 0.2) 0px 4px 12px 2px', PLAIN), {
    top: 10,
    right: 14,
    bottom: 18,
    left: 14,
  });
  const shadows = 'rgb(0, 0, 0) 6px 0px 0px 0px, rgba(0, 0, 0, 0.5) 0px 0px 0px 1px inset';
  const ring = { style: 'solid', width: 2, offset: 2 };
  assert.deepEqual(paintOut(shadows, ring), { top: 4, right: 6, bottom: 4, left: 4 });
});

test('the reach is how far the box and what it holds draw past the box, kept to the room', () => {
  const box = { top: 64, right: 384, bottom: 112, left: 64 };
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  assert.deepEqual(reachOf(box, []), none);
  assert.deepEqual(reachOf(box, [{ rect: box, out: none }]), none);
  const shadowed = { rect: box, out: { top: 10, right: 14.2, bottom: 18, left: 14 } };
  const wider = { rect: { top: 70, right: 400, bottom: 100, left: 80 }, out: none };
  assert.deepEqual(reachOf(box, [shadowed, wider]), { top: 10, right: 16, bottom: 18, left: 14 });
  const far = { rect: box, out: { top: 200, right: 0, bottom: Number.NaN, left: -5 } };
  assert.deepEqual(reachOf(box, [far]), { top: MAX_REACH, right: 0, bottom: 0, left: 0 });
});

test('a thing is its element alone: nothing around its root paints a background', () => {
  const set: string[] = [];
  const node = (name: string, parentElement: HTMLElement | null) =>
    ({
      parentElement,
      setAttribute: (attribute: string, value: string) => set.push(`${name} ${attribute}=${value}`),
    }) as unknown as HTMLElement;
  const page = node('html', null);
  const body = node('body', page);
  const provider = node('provider', body);
  clearAround(node('root', provider));
  // Marked, so the page's one rule clears them and can be lifted to read the ground they paint.
  assert.deepEqual(set, [
    'provider data-kitvas-around=',
    'body data-kitvas-around=',
    'html data-kitvas-around=',
  ]);
  assert.equal(CLEAR_AROUND, '[data-kitvas-around]{background:transparent!important}');
});

type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

const rectAt = (left: number, top: number, width: number, height: number): Rect => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
  width,
  height,
});

/**
 * The parts of the renderer's fiber the frame follows: a drawn node's own fiber holds the node
 * (`stateNode`); a component's has none. Every element of the draft, a component too, carries its
 * id (`data-ks`) in its props. Hung by `link`, as `copy-reads.test.ts` hangs them.
 */
type Fiber = {
  type: unknown;
  memoizedProps: Record<string, unknown>;
  stateNode: Box | null;
  return: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
};

const fiber = (type: unknown, id: string | null, stateNode: Box | null): Fiber => ({
  type,
  memoizedProps: id === null ? {} : { 'data-ks': id },
  stateNode,
  return: null,
  child: null,
  sibling: null,
});

/** Hangs `children` under `parent` in their order. */
function link(parent: Fiber, ...children: Fiber[]): void {
  parent.child = children[0] ?? null;
  children.forEach((child, at) => {
    child.return = parent;
    child.sibling = children[at + 1] ?? null;
  });
}

/** The mark the frame puts on the node it shows as the held element. */
const MARK = 'data-kitvas-held';
const AROUND = 'data-kitvas-around';

/** Whether a node answers a selector the frame asks: all, any id, one id, or a mark of its own. */
function matches(box: Box, selector: string): boolean {
  if (selector === '*') return true;
  if (selector === '[data-ks]') return box.id !== null;
  const id = /^\[data-ks="(.*)"\]$/.exec(selector)?.[1];
  if (id !== undefined) return box.id === id;
  const mark = /^\[([a-z-]+)\]$/.exec(selector)?.[1];
  return mark !== undefined && box.marks.has(mark);
}

/**
 * An element of the fake page: its id (`data-ks`), its box, what holds it, what it holds and its
 * own fiber, hung under a key as the renderer names it.
 */
class Box {
  readonly marks = new Set<string>();
  readonly style = new Map<string, string>();
  readonly ownerDocument = { defaultView: null };
  readonly children: Box[] = [];
  readonly id: string | null;
  readonly rect: Rect;
  readonly parentElement: Box | null;
  readonly fiber: Fiber;
  constructor(id: string | null, rect: Rect, parentElement: Box | null, tag: string) {
    this.id = id;
    this.rect = rect;
    this.parentElement = parentElement;
    this.fiber = fiber(tag, id, this);
    Object.assign(this, { __reactFiber$t1: this.fiber });
    parentElement?.children.push(this);
  }
  get firstElementChild(): Box | null {
    return this.children[0] ?? null;
  }
  getBoundingClientRect(): Rect {
    return this.rect;
  }
  /** What it holds that answers `selector`, in the order of the page. */
  querySelectorAll(selector = '*'): Box[] {
    const inside = this.children.flatMap((child) => [child, ...child.querySelectorAll()]);
    return inside.filter((one) => matches(one, selector));
  }
  querySelector(selector: string): Box | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  setAttribute(name: string): void {
    this.marks.add(name);
  }
  removeAttribute(name: string): void {
    this.marks.delete(name);
  }
  hasAttribute(name: string): boolean {
    return this.marks.has(name);
  }
}

const saved = { document: globalThis.document, getComputedStyle: globalThis.getComputedStyle };
afterEach(() => Object.assign(globalThis, saved));

/** The element held in the list, 16px right of the room's corner and 8px below it: a list item. */
function item(list: Box): Box {
  const one = new Box(HELD, rectAt(MAX_REACH + 16, MAX_REACH + 8, 120, 30), list, 'li');
  const text = new Box(null, rectAt(MAX_REACH + 16, MAX_REACH + 8, 80, 20), one, 'span');
  link(list.fiber, one.fiber);
  link(one.fiber, text.fiber);
  return one;
}

/** A row component of another file, drawn by a `.map`: its `li` carries that file's id. */
const ROW = `${LIST}/Row`;
const ROW_ROOT = 'board/row/Row:li';

function Row(): null {
  return null;
}

/** The held row: no node carries its id; the `li` it drew stands where the item stood. */
function row(list: Box): Box {
  const component = fiber(Row, ROW, null);
  const drawn = new Box(ROW_ROOT, rectAt(MAX_REACH + 16, MAX_REACH + 8, 120, 30), list, 'li');
  const text = new Box(null, rectAt(MAX_REACH + 16, MAX_REACH + 8, 80, 20), drawn, 'span');
  link(list.fiber, component);
  link(component, drawn.fiber);
  link(drawn.fiber, text.fiber);
  return drawn;
}

/** A field component that puts its id on its inner input; its root holds a label and the input. */
const FIELD = `${LIST}/Field`;
const FIELD_ROOT = 'board/field/Field:div';

function Field(): null {
  return null;
}

/** The held field: the node carrying its id is the input, the field it drew is the root around. */
function field(list: Box): Box {
  const component = fiber(Field, FIELD, null);
  const drawn = new Box(FIELD_ROOT, rectAt(MAX_REACH + 16, MAX_REACH + 8, 240, 56), list, 'div');
  const label = rectAt(MAX_REACH + 16, MAX_REACH + 8, 80, 20);
  const caption = new Box(`${FIELD_ROOT}/label`, label, drawn, 'label');
  const input = new Box(FIELD, rectAt(MAX_REACH + 16, MAX_REACH + 32, 200, 24), drawn, 'input');
  link(list.fiber, component);
  link(component, drawn.fiber);
  link(drawn.fiber, caption.fiber, input.fiber);
  return drawn;
}

/**
 * A page that drew a thing whose root holds a list, which holds what `stands` puts there. The
 * thing's frame measured once.
 */
function measured(held: string | undefined, stands: (list: Box) => Box = item) {
  const body = new Box(null, rectAt(0, 0, 1280, 800), null, 'body');
  const root = new Box(ROOT, rectAt(MAX_REACH, MAX_REACH, 400, 120), body, 'div');
  const list = new Box(LIST, rectAt(MAX_REACH, MAX_REACH, 400, 120), root, 'ul');
  link(root.fiber, list.fiber);
  const element = stands(list);
  const all = [body, ...body.querySelectorAll()];
  const styles: { textContent: string }[] = [];
  const page = { style: { setProperty: () => undefined }, dataset: { thing: 'shown' } };
  const style = {
    setProperty: (name: string, value: string) => {
      body.style.set(name, value);
    },
  };
  const select = (selector: string): Box[] => all.filter((one) => matches(one, selector));
  const document = {
    documentElement: page,
    body: {
      style,
      querySelectorAll: (selector: string) => body.querySelectorAll(selector),
      querySelector: (selector: string) => body.querySelector(selector),
    },
    head: {
      append: (one: { textContent: string }) => {
        styles.push(one);
      },
    },
    createElement: () => ({ textContent: '' }),
    querySelectorAll: select,
    querySelector: (selector: string): Box | null => select(selector)[0] ?? null,
  };
  const plain = {
    boxShadow: 'none',
    outlineStyle: 'none',
    outlineWidth: '0px',
    outlineOffset: '0px',
  };
  Object.assign(globalThis, { document, getComputedStyle: () => plain });
  const posted: FrameMessage[] = [];
  const post = (one: FrameMessage): void => {
    posted.push(one);
  };
  const deps = { channel: 'a'.repeat(20), post };
  const frame = createThing({
    ...deps,
    box: 1280,
    fit: false,
    ...(held === undefined ? {} : { held }),
  });
  frame.measure();
  return { posted, styles, body, root, list, element, all };
}

const NO_REACH = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * The frame shows `element` alone as the held element, `width` by `height`: it tells that box,
 * puts it at the room's corner, marks it and nothing else, and the sheet shows only what is marked.
 */
function shownAlone(
  { posted, styles, body, root, list, element, all }: ReturnType<typeof measured>,
  width: number,
  height: number,
): void {
  assert.deepEqual(posted, [
    {
      kitvas: 1,
      channel: 'a'.repeat(20),
      type: 'box',
      width,
      height,
      reach: NO_REACH,
      thing: 'shown',
      // The element itself, as the root's first child is without `held`: an element with no child
      // element (a paragraph of text) still tells its box, so the studio keeps the carry.
      held: { width, height },
      ground: null,
    },
  ]);
  // The held element is put at the room's corner, and only it shows: its ancestors are clear.
  assert.equal(body.style.get('margin'), '-8px 0 0 -16px');
  const sheet = styles.map((one) => one.textContent).join('');
  assert.ok(sheet.includes(CLEAR_AROUND), sheet);
  assert.ok(sheet.includes(onlyCss([`[${MARK}]`])), sheet);
  assert.ok(root.marks.has(AROUND) && list.marks.has(AROUND));
  assert.deepEqual(
    all.filter((one) => one.marks.has(MARK)),
    [element],
  );
  assert.ok(!element.marks.has(AROUND));
}

// Failed while the root was the first marked element: the thing told its skeleton's box.
test("a thing with a held element tells the held element's box and hides the rest of its root", () => {
  shownAlone(measured(HELD), 120, 30);
});

// Failed while the root was the node carrying the held id: no node carries a row component's id
// (its `li` carries its own file's), so the frame told an empty box and the studio undid the carry.
test('a held component that hands its id to nothing is the node it drew', () => {
  shownAlone(measured(ROW, row), 120, 30);
});

// Failed while the root was the node carrying the held id: the field put its id on its input, so
// the frame showed the bare input without the label and the box around it.
test('a held component that puts its id on an inner node is the root of what it drew', () => {
  shownAlone(measured(FIELD, field), 240, 56);
});

test('without held, the first data-ks is the root, as before', () => {
  const { posted, styles, body, root } = measured(undefined);
  assert.deepEqual(posted, [
    {
      kitvas: 1,
      channel: 'a'.repeat(20),
      type: 'box',
      width: 400,
      height: 120,
      reach: NO_REACH,
      thing: 'shown',
      held: { width: 400, height: 120 },
      ground: null,
    },
  ]);
  assert.equal(body.style.get('margin'), '0px 0 0 0px');
  assert.deepEqual(
    styles.map((one) => one.textContent),
    [CLEAR_AROUND],
  );
  assert.equal(root.marks.size, 0);
});
