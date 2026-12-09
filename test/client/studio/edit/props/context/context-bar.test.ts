import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  EditFrameMessage,
  EditStudioBody,
} from '../../../../../../client/channel/edit-protocol.ts';
import type { LiveStudioBody } from '../../../../../../client/channel/live-protocol.ts';
import { createCardList } from '../../../../../../client/studio/canvas/card-list.ts';
import type { Bridge } from '../../../../../../client/studio/edit/bridge.ts';
import type { EditorContext } from '../../../../../../client/studio/edit/context.ts';
import {
  mountContextBar,
  scopeOf,
  showBase,
} from '../../../../../../client/studio/edit/props/context/context-bar.ts';
import { createStore } from '../../../../../../client/studio/edit/store.ts';
import type { Frame } from '../../../../../../client/studio/frames.ts';
import {
  type ChoiceStore,
  registerChoiceStore,
} from '../../../../../../client/studio/options/choice.ts';
import type { DraftOption, OptionChoice } from '../../../../../../src/shared/values/options.ts';
import type { Inspect } from '../../../../../../src/studio/api/edit/edit-schemas.ts';

const literal: Inspect['list'] = { kind: 'literal', count: 3, reason: null };

test('the switch shows for one element of a literal list in an SCSS draft', () => {
  assert.equal(scopeOf({ views: 1, count: 3, format: 'scss', list: literal }), 3);
});

test('the switch is left out for several elements, a Tailwind draft or one item', () => {
  assert.equal(scopeOf({ views: 2, count: 3, format: 'scss', list: literal }), null);
  assert.equal(scopeOf({ views: 1, count: 3, format: 'tailwind', list: literal }), null);
  assert.equal(scopeOf({ views: 1, count: 1, format: 'scss', list: literal }), null);
});

test('the switch is left out for a list that is not a literal array, or a list not read', () => {
  const prop: Inspect['list'] = { kind: 'prop', count: null, reason: 'list-not-literal' };
  assert.equal(scopeOf({ views: 1, count: 3, format: 'scss', list: prop }), null);
  assert.equal(scopeOf({ views: 1, count: 3, format: 'scss', list: undefined }), null);
});

test('an element in no list of its file shows the switch when the page draws it more than once', () => {
  assert.equal(scopeOf({ views: 1, count: 3, format: 'scss', list: null }), 3);
  assert.equal(scopeOf({ views: 1, count: 1, format: 'scss', list: null }), null);
  assert.equal(scopeOf({ views: 1, count: 0, format: 'scss', list: null }), null);
});

const frameOf = (name: string, width: number): Frame => ({
  role: 'current',
  channel: name.repeat(20),
  element: { width: String(width) } as unknown as HTMLIFrameElement,
  ready: true,
});

/**
 * The context bar over a phone card (the width shown) and a tablet card, in Edit; `main` is the
 * page whose options store the bar finds (none: a version without options).
 */
function setup(main?: HTMLElement) {
  const store = createStore('shop');
  const phone = frameOf('p', 390);
  const tablet = frameOf('t', 768);
  const list = createCardList(phone);
  list.add(tablet);
  const sent: EditStudioBody[] = [];
  const live: LiveStudioBody[] = [];
  const listeners: ((message: EditFrameMessage) => void)[] = [];
  const previews: (number | null)[] = [];
  const bridge = {
    get frame() {
      return list.edit();
    },
    frames: () => list.frames(),
    cards: list,
    send: (body: EditStudioBody) => sent.push(body),
    sendLive: (body: LiveStudioBody) => live.push(body),
    on: (listener: (message: EditFrameMessage) => void) => {
      listeners.push(listener);
      return () => undefined;
    },
    nextRequest: () => 7,
    setPreviewWidth: (width: number | null) => previews.push(width),
  } as unknown as Bridge;
  const ctx = { store, bridge, main } as unknown as EditorContext;
  mountContextBar(ctx);
  store.set({ on: true, selection: ['sections/Hero:a'] });
  const hear = (message: EditFrameMessage): void => {
    for (const listener of listeners) listener(message);
  };
  return { ctx, store, list, tablet, sent, live, previews, hear };
}

test('"All widths, Default" clears the state and goes back to the phone card, selection kept', () => {
  const { ctx, store, list, tablet } = setup();
  list.setEdit(tablet);
  store.set({ context: { ...store.get().context, state: 'hover' } });
  assert.equal(store.get().context.width, 768);
  showBase(ctx);
  assert.deepEqual(store.get().context, { width: null, state: null, option: null });
  assert.deepEqual(store.get().selection, ['sections/Hero:a']);
  assert.notEqual(list.edit(), tablet);
});

test('"All widths, Default" also takes the option back to All options', () => {
  const { ctx, store } = setup();
  store.set({ context: { ...store.get().context, option: { id: 'theme', value: 'dark' } } });
  showBase(ctx);
  assert.equal(store.get().context.option, null);
  // Already at the base: nothing else moves.
  showBase(ctx);
  assert.deepEqual(store.get().context, { width: null, state: null, option: null });
});

test('"All widths, Default" presses the narrowest width of the dock when no card is that narrow', () => {
  const { ctx, store, list, tablet } = setup();
  const phone = list.frames().find((frame) => frame !== tablet);
  assert.ok(phone);
  const sized = phone.element as { width: string };
  sized.width = '1280';
  list.setEdit(tablet);
  const pressed: string[] = [];
  // The dock's link does what the width control does on a press: the card of the width shown is
  // the phone again.
  const main = {
    querySelector: (selector: string) => ({
      click() {
        pressed.push(selector);
        sized.width = '390';
        list.changed();
      },
    }),
  } as unknown as HTMLElement;
  showBase({ ...ctx, main });
  assert.deepEqual(pressed, ['a[data-dock-width]']);
  assert.equal(store.get().context.width, null);
  assert.equal(list.edit(), phone);
});

test('edits go to every width from the phone card, and from 768 up from the tablet', () => {
  const { store, list, tablet, previews } = setup();
  assert.equal(store.get().context.width, null);
  list.setEdit(tablet);
  assert.equal(store.get().context.width, 768);
  assert.equal(previews.at(-1), 768, 'previews go to the cards from 768 up');
});

test('an element of a thing on the board edits every width, whatever card the thing was taken at', () => {
  const { store, list, previews } = setup();
  const thing = frameOf('w', 1064);
  list.add(thing, 'Price table');
  list.setEdit(thing);
  assert.equal(store.get().context.width, null);
  assert.equal(previews.at(-1), null);
});

test('"All widths, Default" keeps a thing on the board the edit card', () => {
  const { ctx, store, list } = setup();
  const thing = frameOf('w', 1064);
  list.add(thing, 'Price table');
  list.setEdit(thing);
  store.set({ context: { ...store.get().context, state: 'hover' } });
  showBase(ctx);
  assert.equal(list.edit(), thing);
  assert.deepEqual(store.get().context, { width: null, state: null, option: null });
});

test("the kit's breakpoints come with the element's inspect answer", () => {
  const { store, list, tablet } = setup();
  list.setEdit(tablet);
  store.set({ inspected: { breakpoints: [640, 1024] } as unknown as Inspect });
  assert.equal(store.get().context.width, 640);
});

test('another edit card reads the computed values again from it', () => {
  const { store, list, tablet, sent, hear } = setup();
  list.setEdit(tablet);
  assert.deepEqual(sent, [{ type: 'inspect', request: 7, id: 'sections/Hero:a' }]);
  hear({
    kitvas: 1,
    channel: tablet.channel,
    type: 'inspected',
    request: 7,
    id: 'sections/Hero:a',
    found: true,
    styles: { color: 'rgb(0, 0, 0)' },
  });
  assert.deepEqual(store.get().computed, { color: 'rgb(0, 0, 0)' });
});

test('a state forces itself on the selection in every card; Focus forces focus', () => {
  const { store, live } = setup();
  store.set({ context: { ...store.get().context, state: 'hover' } });
  assert.deepEqual(live.at(-1), { type: 'force', ids: ['sections/Hero:a'], state: 'hover' });
  store.set({ context: { ...store.get().context, state: 'focus-visible' } });
  assert.deepEqual(live.at(-1), { type: 'force', ids: ['sections/Hero:a'], state: 'focus' });
  store.set({ context: { ...store.get().context, state: null } });
  assert.deepEqual(live.at(-1), { type: 'force', ids: [], state: null });
});

test('another selection lets the element rest and the bar goes back to Default', () => {
  const { store, live } = setup();
  store.set({ context: { ...store.get().context, state: 'active' } });
  store.set({ selection: ['sections/Hero:b'] });
  assert.equal(store.get().context.state, null);
  assert.deepEqual(live.at(-1), { type: 'force', ids: [], state: null });
});

test('leaving Edit leaves no forced state', () => {
  const { store, live } = setup();
  store.set({ context: { ...store.get().context, state: 'hover' } });
  store.set({ on: false, selection: [] });
  assert.equal(store.get().context.state, null);
  assert.deepEqual(live.at(-1), { type: 'force', ids: [], state: null });
  const count = live.length;
  store.set({ on: true });
  store.set({ on: false });
  assert.equal(live.length, count + 1, 'leaving again tells the cards to rest once more');
});

// ---- Options (plan 25) --------------------------------------------------------------------------

const OPTIONS: DraftOption[] = [
  {
    id: 'columns',
    label: 'Columns',
    default: '3',
    values: [
      { id: '3', label: '3' },
      { id: '2', label: '2' },
    ],
  },
  {
    id: 'theme',
    label: 'Theme',
    default: 'light',
    values: [
      { id: 'light', label: 'Light' },
      { id: 'dark', label: 'Dark' },
    ],
  },
];
const DARK = { id: 'theme', value: 'dark' };

/** The page's options store as the bar hears it: a switch tells every listener. */
function pageChoices(initial: OptionChoice): ChoiceStore {
  let choice = { ...initial };
  const listeners: ((next: OptionChoice) => void)[] = [];
  return {
    options: () => OPTIONS,
    get: () => ({ ...choice }),
    set(next) {
      choice = { ...choice, ...next };
      for (const listener of listeners) listener({ ...choice });
    },
    subscribe(listener) {
      listeners.push(listener);
      return () => undefined;
    },
  };
}

test("the bar's option follows the values shown: one no longer shown is All options", () => {
  const main = {} as unknown as HTMLElement;
  const page = pageChoices({ columns: '3', theme: 'dark' });
  registerChoiceStore(main, page);
  const { store } = setup(main);
  store.set({ context: { ...store.get().context, state: 'hover', option: DARK } });
  // Another option's switch keeps it.
  page.set({ columns: '2' });
  assert.deepEqual(store.get().context.option, DARK);
  // The theme back at its default: every edit goes to all options again; the state stays.
  page.set({ theme: 'light' });
  assert.deepEqual(store.get().context, { width: null, state: 'hover', option: null });
});

test('a version without options has no option in the context, whatever happens', () => {
  const { store, list, tablet } = setup();
  list.setEdit(tablet);
  store.set({ context: { ...store.get().context, state: 'hover' } });
  store.set({ selection: ['sections/Hero:b'] });
  assert.deepEqual(store.get().context, { width: 768, state: null, option: null });
});
