import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { ThingView } from '../../../../client/studio/board/thing-view.ts';
import type { Canvas } from '../../../../client/studio/canvas/canvas.ts';
import type { CardSource } from '../../../../client/studio/canvas/card-list.ts';
import {
  compareWithElement,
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
let saved: PropertyDescriptor | undefined;

beforeEach(() => {
  created = [];
  doc = Object.assign(new EventTarget(), {
    createElement: () => {
      const node = new Part();
      created.push(node);
      return node;
    },
  });
  saved = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true });
});

afterEach(() => {
  if (saved) Object.defineProperty(globalThis, 'document', saved);
  else Reflect.deleteProperty(globalThis, 'document');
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

/** Compare: the older card at world x 200, the newer at 1200, both 780 wide. */
function compare() {
  const { world, host, buttons, slider } = page();
  const before = part();
  before.style.transform = 'translate(5px, 6px)';
  before.style.opacity = '0.9';
  const older = part({ left: 100, top: 50, width: 390, height: 800 });
  const newer = part({ left: 600, top: 50, width: 390, height: 800 });
  before.inside.set('.card-frame', older);
  const main = part();
  main.inside.set('[data-canvas="world"]', world);
  main.inside.set('[data-overlay-controls]', host);
  main.inside.set('[data-card="before"]', before);
  main.inside.set('[data-card="current"] .card-frame', newer);
  mountCompare(main as unknown as HTMLElement);
  return { world, host, before, buttons, slider, older, newer };
}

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

test('compare without its controls or its two cards mounts nothing', () => {
  const main = part();
  mountCompare(main as unknown as HTMLElement);
  assert.equal(created.length, 0);
});

// "Compare with the element": a variant thing's figure over the element in the edit card.

function element(to: Box) {
  const { world, host, buttons, slider } = page();
  const main = part();
  main.inside.set('[data-canvas="world"]', world);
  main.inside.set('[data-overlay-controls]', host);
  const asked: string[] = [];
  const canvas = {
    locate: async (_frame: Frame, id: string) => {
      asked.push(id);
      return id === 'gone' ? null : to;
    },
  };
  const frame = { role: 'current', channel: 'a', ready: true };
  const cards = { edit: () => frame };
  provideOverlay(
    main as unknown as HTMLElement,
    canvas as unknown as Canvas,
    cards as unknown as CardSource,
  );
  const figure = part({ left: 20, top: 10, width: 200, height: 100 });
  figure.style.transform = 'translate(40px, 20px)';
  const view = { figure, frame, thing: { name: 'Card1' } } as unknown as ThingView;
  return { host, buttons, slider, figure, view, asked };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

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
