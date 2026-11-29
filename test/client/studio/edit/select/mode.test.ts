import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditFrameMessage, TreeNode } from '../../../../../client/channel/edit-protocol.ts';
import type { ThingView } from '../../../../../client/studio/board/thing-view.ts';
import type { Canvas } from '../../../../../client/studio/canvas/canvas.ts';
import type { CardSource } from '../../../../../client/studio/canvas/card-list.ts';
import { compareWithElement, provideOverlay } from '../../../../../client/studio/canvas/overlay.ts';
import type { FrameListener } from '../../../../../client/studio/edit/bridge.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import {
  inspectPath,
  modeOf,
  modePatch,
  mountMode,
  phonePatch,
} from '../../../../../client/studio/edit/select/mode.ts';
import { createStore } from '../../../../../client/studio/edit/store.ts';

const ROW = 'sections/Plans:section/Card/ul/li';
const TITLE = 'sections/Plans:section/h2';

test('Edit turns the editor on, and pressing the mode it is in does nothing', () => {
  assert.deepEqual(modePatch(false, 'edit'), { on: true });
  assert.equal(modePatch(true, 'edit'), null);
  assert.equal(modePatch(false, 'preview'), null);
});

test('Preview turns the editor off and drops the selection, the hover and the element read', () => {
  assert.deepEqual(modePatch(true, 'preview'), {
    on: false,
    selection: [],
    hovered: null,
    inspected: null,
    computed: null,
  });
});

test('a phone width leaves Edit as Preview does, and leaves Preview alone', () => {
  assert.deepEqual(phonePatch(true, true), modePatch(true, 'preview'));
  assert.equal(phonePatch(false, true), null);
  assert.equal(phonePatch(true, false), null);
});

test('the screen reads edit while the editor is on, else preview', () => {
  assert.equal(modeOf(true), 'edit');
  assert.equal(modeOf(false), 'preview');
});

test('the source view is read for the one chosen copy, by its path', () => {
  const copy = { id: ROW, item: 4, path: [1, 1] };
  assert.deepEqual(inspectPath({ selection: [ROW], copies: [copy] }), [1, 1]);
  // The element itself, a copy the frame gave no path, several copies or several elements: the
  // element is read as it is written, for no one copy.
  assert.equal(inspectPath({ selection: [ROW], copies: [] }), undefined);
  assert.equal(inspectPath({ selection: [ROW], copies: [{ id: ROW, item: 4 }] }), undefined);
  const two = [copy, { id: ROW, item: 5, path: [1, 2] }];
  assert.equal(inspectPath({ selection: [ROW], copies: two }), undefined);
  assert.equal(inspectPath({ selection: [ROW, TITLE], copies: [copy] }), undefined);
  assert.equal(inspectPath({ selection: [], copies: [] }), undefined);
});

/** A node of the page as the mode and the overlay use it: every part answers, none measures. */
const node = () => ({
  hidden: false,
  dataset: {},
  style: { transform: '', opacity: '', clipPath: '' },
  offsetWidth: 100,
  append: () => {},
  remove: () => {},
  setAttribute: () => {},
  toggleAttribute: () => {},
  addEventListener: () => {},
  querySelector: (): null => null,
  querySelectorAll: () => [],
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
});

/** Runs `body` on a page the mode can mount on, and puts the globals back after it. */
async function onPage(body: () => void | Promise<void>): Promise<void> {
  const saved = { document: globalThis.document, window: globalThis.window };
  Object.assign(globalThis, {
    document: Object.assign(new EventTarget(), { createElement: node }),
    window: new EventTarget(),
  });
  try {
    await body();
  } finally {
    Object.assign(globalThis, saved);
  }
}

test('a clear from a frame ends an overlay that is up and keeps the selection; with none up it clears the selection', async () => {
  await onPage(async () => {
    // "Compare with the element" is up: a variant's figure lies over the element.
    const world = node();
    const host = node();
    const main = {
      ...node(),
      querySelector: (selector: string) => (selector === '[data-overlay-controls]' ? host : world),
    };
    const iframe = { contentWindow: {}, dataset: { frame: 'current' } };
    const frame = { role: 'current', channel: 'a', element: iframe, ready: true };
    const canvas = { locate: async () => ({ x: 0, y: 0, width: 10, height: 10 }) };
    const cards = { edit: () => frame, frames: () => [frame] };
    provideOverlay(
      main as unknown as HTMLElement,
      canvas as unknown as Canvas,
      cards as unknown as CardSource,
    );
    const figure = node();
    compareWithElement({ figure, frame } as unknown as ThingView, 'sections/Hero:section/h1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(figure.style.opacity, '0.5');
    // The editor in Edit, with a thing's root selected.
    const store = createStore('demo');
    store.set({ on: true, selection: ['board/Variant1:div'] });
    const heard: FrameListener[] = [];
    const bridge = { on: (listener: FrameListener) => heard.push(listener), send: () => {} };
    const history = { undo: async () => true, redo: async () => true };
    mountMode({ slug: 'demo', store, bridge, main, history } as unknown as EditorContext);
    const esc: EditFrameMessage = { kitvas: 1, channel: 'a', type: 'key', key: 'clear' };
    const clear = (): void => {
      for (const listener of heard) listener(esc);
    };
    clear();
    assert.equal(figure.style.opacity, '', 'the figure is back');
    assert.deepEqual(store.get().selection, ['board/Variant1:div']);
    clear();
    assert.deepEqual(store.get().selection, []);
  });
});

test("a thing's frame tells the thing's tree and the page's card the page's: neither drops the other's", async () => {
  await onPage(() => {
    const hero = { id: 'sections/Hero:section', parent: null, name: 'Hero', count: 1 };
    const more = { id: 'sections/More:section', parent: null, name: 'More', count: 1 };
    const price = { id: 'board/PriceCard:div', parent: null, name: 'div', count: 1 };
    const amount = { id: 'board/PriceCard:div/p', parent: price.id, name: '12', count: 1 };
    const page = { role: 'current', channel: 'a', element: {}, ready: true };
    const thing = { role: 'current', channel: 'b', element: {}, ready: true };
    let edit = page;
    const cards = {
      byChannel: (channel: string) => (channel === thing.channel ? thing : page),
      thing: (frame: unknown) => (frame === thing ? 'PriceCard' : null),
    };
    // The thing was picked from the Layers pane: the edit card is still the page's.
    const store = createStore('demo');
    store.set({ on: true, selection: [amount.id] });
    const heard: FrameListener[] = [];
    const bridge = {
      get frame() {
        return edit;
      },
      cards,
      on: (listener: FrameListener) => heard.push(listener),
      send: () => {},
      nextRequest: () => 1,
    };
    const history = { undo: async () => true, redo: async () => true };
    mountMode({ slug: 'demo', store, bridge, main: node(), history } as unknown as EditorContext);
    const told = (from: { channel: string }, nodes: TreeNode[]): void => {
      const channel = from.channel;
      const tree: EditFrameMessage = { kitvas: 1, channel, type: 'tree', request: 1, nodes };
      for (const listener of heard) listener(tree);
    };
    // A build ends: the page's card answers, and the thing's element stays selected.
    told(page, [hero]);
    assert.deepEqual(store.get().selection, [amount.id]);
    assert.deepEqual(store.get().tree, [hero]);
    // A click in the thing made its frame the edit card; after the next build both answer.
    edit = thing;
    told(thing, [price, amount]);
    assert.deepEqual(store.get().tree, [hero, price, amount], "the page's sections stay listed");
    told(page, [hero, more]);
    assert.deepEqual(store.get().tree, [hero, more, price, amount]);
    assert.deepEqual(store.get().selection, [amount.id]);
    // The element left the thing: its own frame says so.
    told(thing, [price]);
    assert.deepEqual(store.get().selection, []);
    // Back in the page's card: the page's answer is the whole tree.
    edit = page;
    told(page, [hero]);
    assert.deepEqual(store.get().tree, [hero]);
  });
});

test('an element picked outside the frames makes a card that draws it the edit card', async () => {
  await onPage(async () => {
    const page = { role: 'current', channel: 'a', element: {}, ready: true };
    const price = { role: 'current', channel: 'b', element: {}, ready: true };
    const note = { role: 'current', channel: 'c', element: {}, ready: true };
    const things = new Map<unknown, string>([
      [price, 'PriceCard'],
      [note, 'Note'],
    ]);
    let edit = page;
    const cards = {
      thing: (frame: unknown) => things.get(frame) ?? null,
      page: () => page,
      frames: () => [page, price, note],
      setEdit: (frame: typeof page) => {
        edit = frame;
      },
    };
    const store = createStore('demo');
    store.set({ on: true });
    /** What the frames were sent, each with the edit card of that moment. */
    const sent: { type: string; edit: typeof page }[] = [];
    const bridge = {
      get frame() {
        return edit;
      },
      cards,
      on: () => {},
      send: (body: { type: string }) => sent.push({ type: body.type, edit }),
      nextRequest: () => 1,
    };
    const history = { undo: async () => true, redo: async () => true };
    mountMode({ slug: 'demo', store, bridge, main: node(), history } as unknown as EditorContext);
    // A thing's row in the Layers pane: its frame alone draws it, and is asked for its styles.
    store.set({ selection: ['board/PriceCard:div'] });
    assert.equal(edit, price);
    assert.deepEqual(sent.at(-1), { type: 'inspect', edit: price });
    // A section's row while a thing's frame is the edit card: the page's card.
    store.set({ selection: ['sections/Hero:section'] });
    assert.equal(edit, page);
    assert.deepEqual(sent.at(-1), { type: 'inspect', edit: page });
    // An element of another thing.
    store.set({ selection: ['board/Note:div/p'] });
    assert.equal(edit, note);
    // A thing the board no longer has: no card draws it, the edit card stays.
    store.set({ selection: ['board/Gone:div'] });
    assert.equal(edit, note);
    // The answers of the API to these selections are dropped by the next one.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});
