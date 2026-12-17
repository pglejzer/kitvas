import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { ThingView } from '../../../../client/studio/board/thing-view.ts';
import type { Canvas } from '../../../../client/studio/canvas/canvas.ts';
import type { CardSource } from '../../../../client/studio/canvas/card-list.ts';
import {
  compareWithElement,
  endOverlay,
  mountCompare,
  provideOverlay,
  shareAt,
} from '../../../../client/studio/canvas/overlay.ts';
import type { Box } from '../../../../client/studio/canvas/zoom.ts';
import type { Frame } from '../../../../client/studio/frames.ts';

const box = (x: number, y: number, width: number, height: number): Box => ({ x, y, width, height });

test('the line stands at the share of the box under the pointer, kept inside it', () => {
  const to = box(1200, 100, 800, 400);
  // The world's corner at screen 50, drawn at half size: world x 1600 is screen 850.
  assert.equal(shareAt(850, 50, 0.5, to), 0.5);
  assert.equal(shareAt(0, 50, 0.5, to), 0);
  assert.equal(shareAt(5000, 50, 0.5, to), 1);
});

// The page made of `EventTarget`s: the world is drawn at half size.

type Rect = { left: number; top: number; width: number; height: number };

class Part extends EventTarget {
  className = '';
  hidden = false;
  value = '';
  offsetWidth = 0;
  rect: Rect = { left: 0, top: 0, width: 0, height: 0 };
  style: Record<string, string> = { transform: '', opacity: '', clipPath: '' };
  dataset: Record<string, string> = {};
  attrs = new Map<string, string>();
  kids: Part[] = [];
  gone = false;
  inside = new Map<string, Part>();
  everything: Part[] = [];
  getBoundingClientRect(): Rect {
    return this.rect;
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.attrs.set(name, '');
    else this.attrs.delete(name);
  }
  append(...nodes: Part[]): void {
    this.kids.push(...nodes);
  }
  remove(): void {
    this.gone = true;
  }
  setPointerCapture(): void {}
  querySelector(selector: string): Part | null {
    return this.inside.get(selector) ?? null;
  }
  querySelectorAll(): Part[] {
    return this.everything;
  }
}

const part = (rect: Rect = { left: 0, top: 0, width: 0, height: 0 }): Part =>
  Object.assign(new Part(), { rect });

let doc: EventTarget & { createElement(): Part };
let created: Part[];
/** What the world's `ResizeObserver`s were made to call. */
let observers: (() => void)[];

/** A `ResizeObserver` that is told by `resize()`. */
class Sizes {
  readonly told: () => void;
  constructor(told: () => void) {
    this.told = told;
  }
  observe(): void {
    observers.push(this.told);
  }
  disconnect(): void {}
}

/** The world changed size: another width, another card. */
const resize = (): void => {
  for (const told of observers) told();
};

/** What the figure's `MutationObserver`s were made to call. */
let watchers: (() => void)[];

/** A `MutationObserver` that is told by `placed()`. */
class Styles {
  readonly told: () => void;
  constructor(told: () => void) {
    this.told = told;
  }
  observe(): void {
    watchers.push(this.told);
  }
  disconnect(): void {
    watchers = watchers.filter((one) => one !== this.told);
  }
}

/** Someone wrote a watched figure's style: the board placed it, or the overlay laid it. */
const placed = (): void => {
  for (const told of [...watchers]) told();
};

const GLOBALS = ['document', 'window', 'ResizeObserver', 'MutationObserver'];
const saved = new Map<string, PropertyDescriptor | undefined>();

beforeEach(() => {
  created = [];
  observers = [];
  watchers = [];
  doc = Object.assign(new EventTarget(), {
    createElement: () => {
      const node = new Part();
      created.push(node);
      return node;
    },
  });
  const values: Record<string, unknown> = {
    document: doc,
    window: new EventTarget(),
    ResizeObserver: Sizes,
    MutationObserver: Styles,
  };
  for (const name of GLOBALS) {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value: values[name], configurable: true });
  }
});

afterEach(() => {
  for (const name of GLOBALS) {
    const had = saved.get(name);
    if (had) Object.defineProperty(globalThis, name, had);
    else Reflect.deleteProperty(globalThis, name);
  }
});

/** The page's world, and the controls' host with its three buttons and its slider. */
function page() {
  const world = part({ left: 0, top: 0, width: 1000, height: 1000 });
  world.offsetWidth = 2000;
  const buttons = (['side', 'overlay', 'swipe'] as const).map((mode) => {
    const button = part();
    button.dataset.overlayMode = mode;
    return button;
  });
  const slider = part();
  slider.hidden = true;
  const host = part();
  host.hidden = true;
  host.inside.set('[data-overlay-amount]', slider);
  host.everything = buttons;
  return { world, host, buttons, slider };
}

const click = (button: Part): void => {
  button.dispatchEvent(new Event('click'));
};
const press = (key: string): void => {
  doc.dispatchEvent(Object.assign(new Event('keydown'), { key }));
};
const pointer = (target: Part, type: string, clientX: number): void => {
  target.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, buttons: 1, clientX }));
};

/** The pane's left edge on the screen. */
const PANE_LEFT = 52;

/**
 * The scroll pane: its scroll is held to the room there is, the widest of its own width, its
 * content and the sizer's `min-width`, as a browser does.
 */
class Pane extends Part {
  clientWidth = 0;
  content = 0;
  sizer = part();
  at = 0;
  get scrollLeft(): number {
    return this.at;
  }
  set scrollLeft(value: number) {
    const room = Number.parseFloat(this.sizer.style.minWidth ?? '') || 0;
    const wide = Math.max(this.clientWidth, this.content, room);
    this.at = Math.max(0, Math.min(value, wide - this.clientWidth));
  }
}

/** A pane of `width` showing `content`, scrolled to `start`, and the current card's place in the content. */
type Layout = { width: number; content: number; start: number; cardX: number; cardWidth: number };

/** Compare: the older card at world x 200, the newer at 1200, both 780 wide. */
function compare(layout?: Layout) {
  const { world, host, buttons, slider } = page();
  const before = part();
  before.style.transform = 'translate(5px, 6px)';
  before.style.opacity = '0.9';
  const older = part({ left: 100, top: 50, width: 390, height: 800 });
  const newer = part({ left: 600, top: 50, width: 390, height: 800 });
  before.inside.set('.card-frame', older);
  const pane = Object.assign(new Pane(), {
    rect: { left: PANE_LEFT, top: 0, width: 0, height: 0 },
    clientWidth: layout?.width ?? 1000,
    content: layout?.content ?? 1000,
  });
  if (layout) {
    pane.at = layout.start;
    // The card moves against the screen by what the pane is scrolled.
    newer.getBoundingClientRect = () => ({
      left: layout.cardX - pane.scrollLeft + PANE_LEFT,
      top: 50,
      width: layout.cardWidth,
      height: 800,
    });
  }
  const main = part();
  main.inside.set('[data-canvas="world"]', world);
  main.inside.set('[data-canvas="scroll"]', pane);
  main.inside.set('[data-canvas="sizer"]', pane.sizer);
  main.inside.set('[data-overlay-controls]', host);
  main.inside.set('[data-card="before"]', before);
  main.inside.set('[data-card="current"] .card-frame', newer);
  mountCompare(main as unknown as HTMLElement);
  return { world, host, before, buttons, slider, older, newer, pane };
}

/** How far the current card's centre is from the pane's middle, on the screen. */
const off = (pane: Pane, newer: Part): number => {
  const rect = newer.getBoundingClientRect();
  return Math.abs(rect.left + rect.width / 2 - (PANE_LEFT + pane.clientWidth / 2));
};

test("overlay and swipe put the current card's centre in the pane's middle", () => {
  // The card is the right-hand one with no room to its right, or a wide one in a wider content.
  const layouts: Layout[] = [
    { width: 1538, content: 1538, start: 0, cardX: 846, cardWidth: 390 },
    { width: 1538, content: 2020, start: 0, cardX: 1068, cardWidth: 960 },
  ];
  for (const layout of layouts) {
    const { buttons, pane, newer } = compare(layout);
    assert.ok(off(pane, newer) > 1);
    click(buttons[1] as Part);
    assert.ok(off(pane, newer) <= 1);
    click(buttons[2] as Part);
    assert.ok(off(pane, newer) <= 1);
  }
});

test('side by side and Esc give the scroll back and remove the room', () => {
  const layout = { width: 1538, content: 2020, start: 40, cardX: 1068, cardWidth: 960 };
  const { buttons, pane, newer } = compare(layout);
  for (const leave of [() => click(buttons[0] as Part), () => press('Escape')]) {
    click(buttons[1] as Part);
    assert.ok(off(pane, newer) <= 1);
    assert.notEqual(pane.sizer.style.minWidth, '');
    leave();
    assert.equal(pane.scrollLeft, 40);
    assert.equal(pane.sizer.style.minWidth, '');
  }
});

test('overlay lays the compared card over the current one by a transform, at the slider opacity', () => {
  const { host, before, buttons, slider, world } = compare();
  assert.equal(host.hidden, false);
  click(buttons[1] as Part);
  // The frames' corners differ by 500 screen pixels: 1000 in the world, which is drawn at half size.
  assert.equal(before.style.transform, 'translate(5px, 6px) translate(1000px, 0px)');
  assert.equal(before.style.opacity, '0.5');
  assert.ok(before.attrs.has('data-over'));
  slider.value = '30';
  slider.dispatchEvent(new Event('input'));
  assert.equal(before.style.opacity, '0.3');
  // No frame was moved in the DOM: the world got the swipe line and nothing else.
  assert.deepEqual(
    world.kids.map((kid) => kid.className),
    ['cmp-line'],
  );
  assert.equal(before.kids.length, 0);
});

test('swipe cuts the card at the line, and the line follows a drag', () => {
  const { before, buttons, world } = compare();
  click(buttons[2] as Part);
  const line = world.kids[0] as Part;
  assert.equal(line.hidden, false);
  assert.equal(before.style.opacity, '0.9');
  // Half of the newer card's 780 world pixels, from its corner at 1200.
  assert.equal(before.style.clipPath, 'inset(0 0 0 390px)');
  assert.equal(line.style.transform, 'translate(1590px, 100px)');
  assert.equal(line.style.height, '1600px');
  // A quarter in: screen x is half of world x 1200 + 195.
  pointer(line, 'pointerdown', 0);
  pointer(line, 'pointermove', 697.5);
  assert.equal(before.style.clipPath, 'inset(0 0 0 195px)');
  assert.equal(line.style.transform, 'translate(1395px, 100px)');
  // Without a button down the pointer only passes over.
  line.dispatchEvent(Object.assign(new Event('pointermove'), { buttons: 0, clientX: 0 }));
  assert.equal(before.style.clipPath, 'inset(0 0 0 195px)');
});

test('in swipe the slider is the line: its keys move it, a drag moves the slider, labels say what it sets', () => {
  const { before, buttons, world, slider } = compare();
  slider.dataset.labelOverlay = 'Opacity';
  slider.dataset.labelSwipe = 'Swipe position';
  click(buttons[2] as Part);
  const line = world.kids[0] as Part;
  assert.equal(slider.hidden, false);
  assert.equal(slider.attrs.get('aria-label'), 'Swipe position');
  slider.value = '25';
  slider.dispatchEvent(new Event('input'));
  // A quarter of the newer card's 780 world pixels.
  assert.equal(before.style.clipPath, 'inset(0 0 0 195px)');
  assert.equal(line.style.transform, 'translate(1395px, 100px)');
  // A drag to the middle leaves the slider at 50.
  pointer(line, 'pointerdown', 0);
  pointer(line, 'pointermove', 795);
  assert.equal(slider.value, '50');
  click(buttons[1] as Part);
  assert.equal(slider.attrs.get('aria-label'), 'Opacity');
});

test('a figure laid over takes the focus back from a frame, so Esc reaches the page', () => {
  let blurred = 0;
  Object.defineProperty(doc, 'activeElement', {
    value: { blur: () => blurred++ },
    configurable: true,
  });
  const { buttons } = compare();
  click(buttons[1] as Part);
  assert.equal(blurred, 1);
  click(buttons[2] as Part);
  assert.equal(blurred, 1);
});

test('Esc and "Side by side" give both figures back exactly', () => {
  const { before, buttons, world, newer, older } = compare();
  const rest = { ...before.style };
  const restNewer = { ...newer.style };
  for (const leave of [() => press('Escape'), () => click(buttons[0] as Part)]) {
    click(buttons[2] as Part);
    assert.notDeepEqual(before.style, rest);
    leave();
    assert.deepEqual(before.style, rest);
    assert.ok(!before.attrs.has('data-over'));
    assert.equal(
      world.kids.every((kid) => kid.hidden),
      true,
    );
  }
  assert.deepEqual(newer.style, restNewer);
  assert.equal(older.kids.length + newer.kids.length, 0);
  // Esc with nothing laid over does nothing.
  press('Escape');
  assert.deepEqual(before.style, rest);
});

test('a world that changes size lays the figure again from fresh boxes, in the mode and amount shown', () => {
  const { before, buttons, slider, world, older, newer } = compare();
  click(buttons[1] as Part);
  slider.value = '30';
  slider.dispatchEvent(new Event('input'));
  // Another width: both cards narrower, the newer one nearer.
  older.rect = { left: 100, top: 50, width: 384, height: 512 };
  newer.rect = { left: 520, top: 50, width: 384, height: 512 };
  resize();
  // 420 screen pixels apart: 840 in the world.
  assert.equal(before.style.transform, 'translate(5px, 6px) translate(840px, 0px)');
  assert.equal(before.style.opacity, '0.3');
  click(buttons[2] as Part);
  newer.rect = { left: 520, top: 50, width: 384, height: 600 };
  resize();
  const line = world.kids.at(-1) as Part;
  assert.equal(line.hidden, false);
  assert.equal(line.style.height, '1200px');
  // Half of the newer card's 768 world pixels.
  assert.equal(before.style.clipPath, 'inset(0 0 0 384px)');
});

test('compare without its controls or its two cards mounts nothing', () => {
  const main = part();
  mountCompare(main as unknown as HTMLElement);
  assert.equal(created.length, 0);
});

// "Compare with the element": a variant thing's figure over the element in the edit card.

/** `at.box`: where the element is in the edit card now; `null` once it is gone. */
function element(to: Box) {
  const { world, host, buttons, slider } = page();
  const main = part();
  main.inside.set('[data-canvas="world"]', world);
  main.inside.set('[data-overlay-controls]', host);
  const asked: string[] = [];
  const cardsAsked: unknown[] = [];
  const at: { box: Box | null } = { box: to };
  const canvas = {
    // "Compare with the element" keeps the view: any call to these fails the test.
    view: () => assert.fail('asked the view'),
    go: () => assert.fail('moved the view'),
    locate: async (card: Frame, id: string) => {
      asked.push(id);
      cardsAsked.push(card);
      return id === 'gone' ? null : at.box;
    },
  };
  /** The edit card's window, which its messages come from. */
  const source = {};
  const iframe = { contentWindow: source, dataset: { frame: 'current' } };
  const frame = { role: 'current', channel: 'a', element: iframe, ready: true };
  /** The edit card first, as the card list has it; a thing's frame is in the list too. */
  const list: unknown[] = [frame];
  const cards = { edit: () => list[0], frames: () => list };
  provideOverlay(
    main as unknown as HTMLElement,
    canvas as unknown as Canvas,
    cards as unknown as CardSource,
  );
  const figure = part({ left: 20, top: 10, width: 200, height: 100 });
  figure.style.transform = 'translate(40px, 20px)';
  const view = { figure, frame, thing: { name: 'Card1' } } as unknown as ThingView;
  return { host, buttons, slider, figure, view, asked, at, source, frame, list, cardsAsked };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** A new render in the edit card (a load, or a build taken in place): its frame says `ready`. */
const ready = (source: object): void => {
  const data = { kitvas: 1, channel: 'a', type: 'ready', state: 'default', live: 2 };
  window.dispatchEvent(Object.assign(new Event('message'), { origin: 'null', source, data }));
};

test('the figure lies over the element at once as an overlay, and Esc puts it back', async () => {
  const { host, figure, view, asked } = element(box(300, 400, 200, 100));
  const rest = { ...figure.style };
  compareWithElement(view, 'sections/Hero:section/Card');
  await settle();
  assert.deepEqual(asked, ['sections/Hero:section/Card']);
  assert.equal(host.hidden, false);
  // The figure's corner is at world 40, 20 (screen 20, 10 at half size); the element's at 300, 400.
  assert.equal(figure.style.transform, 'translate(40px, 20px) translate(260px, 380px)');
  assert.equal(figure.style.opacity, '0.5');
  press('Escape');
  assert.deepEqual(figure.style, rest);
  assert.equal(host.hidden, true);
});

test('"Side by side" puts the figure back and takes the controls away; swipe cuts at the element', async () => {
  const { host, buttons, figure, view } = element(box(300, 400, 200, 100));
  const rest = { ...figure.style };
  compareWithElement(view, 'a:main/Card');
  await settle();
  click(buttons[2] as Part);
  assert.equal(figure.style.clipPath, 'inset(0 0 0 100px)');
  click(buttons[0] as Part);
  assert.deepEqual(figure.style, rest);
  assert.equal(host.hidden, true);
});

test('an element that is not in the card lays nothing', async () => {
  const { host, figure, view } = element(box(0, 0, 10, 10));
  const rest = { ...figure.style };
  compareWithElement(view, 'gone');
  await settle();
  assert.deepEqual(figure.style, rest);
  assert.equal(host.hidden, true);
});

test('the element is asked of a width card while the variant’s own frame is the edit card', async () => {
  const { view, frame, list, cardsAsked, figure } = element(box(300, 400, 200, 100));
  // A click in the variant made its frame the edit card.
  const thing = {
    role: 'current',
    channel: 'b',
    element: { contentWindow: {}, dataset: { frame: 'thing' } },
    ready: true,
  };
  list.unshift(thing);
  compareWithElement(view, 'sections/Hero:section/Card');
  await settle();
  assert.deepEqual(cardsAsked, [frame]);
  assert.equal(figure.style.opacity, '0.5');
  assert.equal(endOverlay(), true);
});

test('a figure the board placed meanwhile keeps the board’s place when the overlay ends', async () => {
  const { figure, view } = element(box(300, 400, 200, 100));
  compareWithElement(view, 'sections/Hero:section/Card');
  await settle();
  // Another width or card: the board writes every figure's place again (`position`).
  figure.style.transform = 'translate(90px, 20px)';
  press('Escape');
  assert.equal(figure.style.transform, 'translate(90px, 20px)');
  assert.equal(figure.style.opacity, '');
  assert.equal(figure.style.clipPath, '');
  assert.ok(!figure.attrs.has('data-over'));
});

test('a figure the board places while it is laid over is laid over the element again, from its new place', async () => {
  const { figure, view } = element(box(300, 400, 200, 100));
  compareWithElement(view, 'sections/Hero:section/Card');
  await settle();
  assert.equal(figure.style.transform, 'translate(40px, 20px) translate(260px, 380px)');
  // An undo or an arrow key: the board writes the figure's place, and no world changes size.
  figure.style.transform = 'translate(100px, 60px)';
  figure.rect = { left: 50, top: 30, width: 200, height: 100 };
  placed();
  assert.equal(figure.style.transform, 'translate(100px, 60px) translate(200px, 340px)');
  assert.equal(figure.style.opacity, '0.5');
  // The overlay's own writes are heard too, and lay nothing again.
  placed();
  assert.equal(figure.style.transform, 'translate(100px, 60px) translate(200px, 340px)');
  press('Escape');
  assert.equal(figure.style.transform, 'translate(100px, 60px)');
  assert.equal(figure.style.opacity, '');
  // A comparison that ended watches the figure no more.
  assert.equal(watchers.length, 0);
});

test('a build in the edit card lays the variant over the element’s new box, and so does another width', async () => {
  const { figure, view, asked, at, source } = element(box(300, 400, 200, 100));
  const id = 'sections/Hero:section/Card';
  compareWithElement(view, id);
  await settle();
  // The build moved the element down 100.
  at.box = box(300, 500, 200, 100);
  ready(source);
  await settle();
  assert.deepEqual(asked, [id, id]);
  assert.equal(figure.style.transform, 'translate(40px, 20px) translate(260px, 480px)');
  assert.equal(figure.style.opacity, '0.5');
  at.box = box(100, 500, 200, 100);
  resize();
  await settle();
  assert.equal(figure.style.transform, 'translate(40px, 20px) translate(60px, 480px)');
  assert.equal(endOverlay(), true);
});

test('an element gone after a build ends the overlay', async () => {
  const { host, figure, view, at, source } = element(box(300, 400, 200, 100));
  const rest = { ...figure.style };
  compareWithElement(view, 'sections/Hero:section/Card');
  await settle();
  at.box = null;
  ready(source);
  await settle();
  assert.deepEqual(figure.style, rest);
  assert.equal(host.hidden, true);
  assert.equal(endOverlay(), false);
});

test('endOverlay ends the comparison that is up, and is false once it ended by itself', async () => {
  const { host, figure, view } = element(box(300, 400, 200, 100));
  const rest = { ...figure.style };
  compareWithElement(view, 'a:main/Card');
  await settle();
  assert.equal(endOverlay(), true);
  assert.deepEqual(figure.style, rest);
  assert.equal(host.hidden, true);
  assert.equal(endOverlay(), false);
  compareWithElement(view, 'a:main/Card');
  await settle();
  press('Escape');
  assert.equal(endOverlay(), false);
});

test('a comparison that ended asks the element’s box no more', async () => {
  const { view, asked, source } = element(box(300, 400, 200, 100));
  compareWithElement(view, 'sections/Hero:section/Card');
  await settle();
  press('Escape');
  ready(source);
  await settle();
  assert.deepEqual(asked, ['sections/Hero:section/Card']);
});
