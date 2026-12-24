// The people on a canvas, over stand-ins: what a frame hears, and the content point a pointer over
// the empty board is told as, at any zoom.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Frame } from '../../../../client/studio/frames.ts';
import { type Move, mountOnCanvas } from '../../../../client/studio/room/on-canvas.ts';

type Listener = (event: unknown) => void;

/** An element or the window: it keeps its listeners. */
class Target {
  readonly listeners = new Map<string, Listener>();
  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, listener);
  }
  setAttribute(): void {}
  append(): void {}
  remove(): void {}
  fire(type: string, event: unknown): void {
    this.listeners.get(type)?.(event);
  }
}

const painted: (() => void)[] = [];
const win = new Target();
const STUBS: Record<string, unknown> = {
  window: win,
  document: { createElement: () => new Target() },
  requestAnimationFrame: (run: () => void) => painted.push(run),
  ResizeObserver: class {
    observe(): void {}
    disconnect(): void {}
  },
};
const had = new Map(
  Object.keys(STUBS).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
);
before(() => {
  for (const [name, value] of Object.entries(STUBS)) {
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
});
after(() => {
  for (const [name, descriptor] of had) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

function setup(zoom: number, left: number, you?: string) {
  const heard: Record<string, unknown>[] = [];
  const contentWindow = {
    postMessage: (message: Record<string, unknown>) => heard.push(message),
  };
  const element = {
    contentWindow,
    clientLeft: 0,
    clientTop: 0,
    getBoundingClientRect: () => ({ left, top: 0 }),
    getClientRects: () => [{}],
    dataset: {},
  };
  const frame: Frame = {
    role: 'current',
    channel: 'abc123',
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  const widths = new Map([[frame, 1280]]);
  let changed = (): void => undefined;
  /** Another card of the page, still loading. */
  const addCard = (width: number): void => {
    const card = { ...frame, channel: `w${width}`, ready: false };
    widths.set(card, width);
    changed();
  };
  const region = new Target();
  const said: Move[] = [];
  const here = mountOnCanvas({
    main: {
      querySelector: (selector: string) =>
        selector === '[data-shell="canvas"]' ? region : new Target(),
    } as unknown as HTMLElement,
    lead: frame,
    list: {
      frames: () => [...widths.keys()],
      thing: () => null,
      widthOf: (card: Frame) => widths.get(card),
      onChange: (listener: () => void) => {
        changed = listener;
        return () => undefined;
      },
    } as unknown as Parameters<typeof mountOnCanvas>[0]['list'],
    canvas: {
      worldBox: (_frame, box) => box,
      view: () => ({ x: 0, y: 0, zoom }),
      go: () => undefined,
      zoom: () => zoom,
      onZoom: () => () => undefined,
    },
    you,
    say: (message) => said.push(message),
  });
  const speak = (body: Record<string, unknown>): void =>
    win.fire('message', {
      origin: 'null',
      source: contentWindow,
      data: { kitvas: 1, channel: frame.channel, ...body },
    });
  const draw = (): void => {
    for (const run of painted.splice(0)) run();
  };
  return { here, heard, said, region, speak, draw, addCard };
}

const lists = (heard: Record<string, unknown>[]) => heard.filter((one) => one.type === 'people');

test('a frame hears people only when its list changed, and all of it again when it is ready', () => {
  const { here, heard, speak, draw } = setup(1, 0);
  assert.deepEqual(
    heard.map((one) => one.type),
    ['watch', 'people'],
  );
  here.hear({
    type: 'people',
    people: [{ id: 'g', name: 'Anna', tone: 1, state: 'here' }],
  });
  draw();
  assert.equal(lists(heard).length, 1);
  here.hear({ type: 'select', who: 'g', element: { id: 'Card:div' } });
  draw();
  here.hear({ type: 'select', who: 'g', element: { id: 'Card:div' } });
  draw();
  assert.equal(lists(heard).length, 2);
  speak({ type: 'ready', state: 'filled', choice: {} });
  assert.equal(heard.filter((one) => one.type === 'watch').length, 2);
  assert.equal(lists(heard).length, 3);
  assert.deepEqual(lists(heard).at(-1)?.people, lists(heard).at(-2)?.people);
  here.end();
  assert.deepEqual(lists(heard).at(-1)?.people, []);
});

test('going to an element selects it, says so once and asks the frame to reveal it', () => {
  const { here, heard, said } = setup(1, 0);
  here.go({ id: 'Card:div', item: 2 });
  here.go({ id: 'Card:div', item: 2 });
  assert.deepEqual(said, [{ type: 'select', element: { id: 'Card:div', item: 2 } }]);
  const asked = heard.filter((one) => one.type === 'reveal');
  assert.equal(asked.length, 2);
  assert.deepEqual(asked[0]?.element, { id: 'Card:div', item: 2 });
  here.end();
});

test("a right click selects on a guest's page and not on the host's", () => {
  const element = { id: 'Card:div' };
  const ask = { type: 'asked', element, at: { x: 1, y: 2 } };
  const host = setup(1, 0);
  host.speak(ask);
  assert.deepEqual(host.said, []);
  host.here.end();
  const guest = setup(1, 0, 'You');
  guest.speak(ask);
  assert.deepEqual(guest.said, [{ type: 'select', element }]);
  guest.here.end();
});

test("the numbers' own messages move no pointer and select nothing", (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { here, said, speak } = setup(1, 0, 'You');
  const box = { x: 1, y: 2, width: 20, height: 20 };
  speak({ type: 'marked', element: { id: 'Card:div' }, box, press: true });
  speak({ type: 'unmarked' });
  context.mock.timers.tick(50);
  assert.deepEqual(said, []);
  here.end();
});

const OVER = { id: 'Card:div', x: 0.5, y: 0.25 };

test("a card's place is said with the element under the pointer", (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { here, said, speak } = setup(1, 0);
  speak({ type: 'point', at: { x: 7, y: 8 }, over: OVER, tap: false });
  context.mock.timers.tick(50);
  assert.deepEqual(said, [
    { type: 'pointer', at: { on: 'card', width: 1280, x: 7, y: 8, over: OVER } },
  ]);
  here.end();
});

test('the first card draws a place of a width no card has, until a card of it comes', () => {
  const { here, heard, draw, addCard } = setup(1, 0);
  here.hear({ type: 'people', people: [{ id: 'g', name: 'Anna', tone: 1, state: 'here' }] });
  const at = { on: 'card', width: 390, x: 1, y: 2, over: OVER } as const;
  here.hear({ type: 'pointer', who: 'g', at });
  draw();
  const drawn = { tone: 1, name: 'Anna', at: OVER, tap: false, element: null };
  assert.deepEqual(lists(heard).at(-1)?.people, [drawn]);
  addCard(390);
  draw();
  assert.deepEqual(lists(heard).at(-1)?.people, []);
  here.end();
});

test('pointers at two zooms name the same content point, and a card place is as the frame told', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const told = [
    { zoom: 0.5, left: 100, x: 150, y: 100 },
    { zoom: 2, left: 300, x: 500, y: 400 },
  ].map(({ zoom, left, x, y }) => {
    const { region, said, speak } = setup(zoom, left);
    region.fire('pointermove', { pointerType: 'mouse', clientX: x, clientY: y });
    context.mock.timers.tick(50);
    speak({ type: 'point', at: { x: 7, y: 8 }, over: null, tap: false });
    context.mock.timers.tick(50);
    return said;
  });
  for (const said of told) {
    assert.deepEqual(said, [
      { type: 'pointer', at: { on: 'board', x: 100, y: 200 } },
      { type: 'pointer', at: { on: 'card', width: 1280, x: 7, y: 8 } },
    ]);
  }
});
