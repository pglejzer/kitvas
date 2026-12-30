import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { CardSource } from '../../../../client/studio/canvas/card-list.ts';
import { mountTogether, togetherOn, toTop } from '../../../../client/studio/canvas/together.ts';
import type { Frame } from '../../../../client/studio/frames.ts';

/** A frame that keeps what the page posts to it; `kind` is its `data-frame`. */
function frameOf(channel: string, kind = 'width'): { frame: Frame; posted: unknown[] } {
  const posted: unknown[] = [];
  const element = {
    dataset: { frame: kind },
    contentWindow: { postMessage: (message: unknown) => posted.push(message) },
  };
  const frame: Frame = {
    role: 'current',
    channel,
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { frame, posted };
}

const ANCHOR = { id: 'sections/Plans:section', share: 0.4 };

test('the cards scroll together unless the browser kept them apart', () => {
  const kept = (value: string | null) => ({ getItem: () => value });
  assert.equal(togetherOn(kept(null)), true);
  assert.equal(togetherOn(kept('on')), true);
  assert.equal(togetherOn(kept('off')), false);
  const off = {
    getItem(): string | null {
      throw new Error('storage is off');
    },
  };
  assert.equal(togetherOn(off), true);
});

// The button and the cards on a page made of plain objects.

type Button = { hidden: boolean; title: string; pressed: string; click: () => void };

let stored: Map<string, string>;
let had: PropertyDescriptor | undefined;

beforeEach(() => {
  stored = new Map();
  had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
});

afterEach(() => {
  if (had) Object.defineProperty(globalThis, 'localStorage', had);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

/** A page with the "Cards scroll together" button and a card list of `frames`. */
function page(frames: Frame[]): { button: Button; main: HTMLElement; cards: CardSource } {
  const button: Button = { hidden: true, title: '', pressed: '', click: () => undefined };
  const element = {
    set hidden(value: boolean) {
      button.hidden = value;
    },
    set title(value: string) {
      button.title = value;
    },
    setAttribute: (_name: string, value: string) => {
      button.pressed = value;
    },
    addEventListener: (_type: string, run: () => void) => {
      button.click = run;
    },
  };
  const main = { querySelector: () => element } as unknown as HTMLElement;
  const cards = { frames: () => frames, onChange: () => () => undefined } as unknown as CardSource;
  return { button, main, cards };
}

test('a card that scrolls takes the other width cards along, never a thing of the board', () => {
  const lead = frameOf('abcdefghijklmnop');
  const wide = frameOf('ponmlkjihgfedcba');
  const thing = frameOf('qrstuvwxyzabcdef', 'thing');
  const { button, main, cards } = page([lead.frame, wide.frame, thing.frame]);
  const together = mountTogether(main, cards);
  assert.equal(button.hidden, false);
  assert.equal(button.pressed, 'true');
  together.scrolled(lead.frame, { ratio: 0.3, anchor: ANCHOR });
  assert.deepEqual(lead.posted, []);
  assert.deepEqual(thing.posted, []);
  assert.deepEqual(wide.posted, [
    { kitvas: 1, channel: 'ponmlkjihgfedcba', type: 'scroll-to', ratio: 0.3, anchor: ANCHOR },
  ]);
  // A thing's own scroll moves no card.
  together.scrolled(thing.frame, { ratio: 0.9 });
  assert.equal(wide.posted.length, 1);
});

test('the button turns it off, the browser keeps that, and one card has no button', () => {
  const lead = frameOf('abcdefghijklmnop');
  const wide = frameOf('ponmlkjihgfedcba');
  const first = page([lead.frame, wide.frame]);
  const together = mountTogether(first.main, first.cards);
  first.button.click();
  assert.equal(first.button.pressed, 'false');
  assert.equal(stored.get('kitvas.cards.together'), 'off');
  together.scrolled(lead.frame, { ratio: 0.3 });
  assert.deepEqual(wide.posted, []);
  // After a reload it is still off.
  const again = page([lead.frame, wide.frame]);
  mountTogether(again.main, again.cards);
  assert.equal(again.button.pressed, 'false');
  const alone = page([lead.frame]);
  mountTogether(alone.main, alone.cards);
  assert.equal(alone.button.hidden, true);
});

test('"Top of the page" takes every page to its start, and the canvas to the top of the cards', () => {
  const [one, two] = [frameOf('abcdefghijklmnop'), frameOf('ponmlkjihgfedcba')];
  const canvas = { scrollTop: 640 };
  toTop([one.frame, two.frame], canvas, 24);
  const start = { kitvas: 1, type: 'scroll-to', ratio: 0 };
  assert.deepEqual(one.posted, [{ ...start, channel: 'abcdefghijklmnop' }]);
  assert.deepEqual(two.posted, [{ ...start, channel: 'ponmlkjihgfedcba' }]);
  assert.equal(canvas.scrollTop, 24);
});
