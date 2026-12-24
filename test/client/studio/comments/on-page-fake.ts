// What the fake comments page lacks for the cloud and the numbers: a body, listeners on the
// document and the window, a screen that says whether it is a phone, the tab's storage, observers of
// sizes, and frames that hear marks and speak.

import type { Frame } from '../../../../client/studio/frames.ts';
import { all, Fake, fakePage } from '../../../helpers/studio/fake-comments-page.ts';

type Listener = (event: object) => void;

function listeners() {
  const heard: [string, Listener][] = [];
  return {
    add: (type: string, listener: Listener): void => void heard.push([type, listener]),
    fire(type: string, event: object = {}): void {
      const whole = { preventDefault: () => {}, stopPropagation: () => {}, ...event };
      for (const [name, listener] of heard) if (name === type) listener(whole);
    },
  };
}

/** A 1280 by 800 page; `restore` takes it away. */
export function cloudPage() {
  const names = ['sessionStorage', 'ResizeObserver'] as const;
  const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const page = fakePage();
  const body = new Fake('body', page.document);
  body.top = true;
  const document = listeners();
  const window = listeners();
  const screen = { phone: false };
  const stored = new Map<string, string>();
  Object.assign(page.document, { body, addEventListener: document.add });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener: window.add,
      matchMedia: () => ({ matches: screen.phone }),
    },
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    },
  });
  /** What the page's `ResizeObserver`s were made to call. */
  const observers: (() => void)[] = [];
  class Sizes {
    readonly told: () => void;
    constructor(told: () => void) {
      this.told = told;
    }
    observe(): void {
      observers.push(this.told);
    }
  }
  Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, value: Sizes });
  return {
    body,
    screen,
    document,
    window,
    /** Something on the page changed its size. */
    resized(): void {
      for (const told of observers) told();
    },
    restore(): void {
      page.restore();
      for (const [index, name] of names.entries()) {
        const before = had[index];
        if (before) Object.defineProperty(globalThis, name, before);
        else Reflect.deleteProperty(globalThis, name);
      }
    },
  };
}

/** A card's frame at (100, 200) of the page: what it was told, and a way for it to speak. */
export function card(page: ReturnType<typeof cloudPage>, channel: string, ready = true) {
  const told: unknown[] = [];
  const contentWindow = {
    postMessage: (message: { marks: unknown }) => told.push(message.marks),
  };
  const frame: Frame = {
    role: 'current',
    channel,
    ready,
    element: {
      contentWindow,
      clientLeft: 0,
      clientTop: 0,
      getBoundingClientRect: () => ({ left: 100, top: 200 }),
    } as unknown as HTMLIFrameElement,
  };
  const say = (message: object): void =>
    page.window.fire('message', {
      origin: 'null',
      source: contentWindow,
      data: { kitvas: 1, channel, ...message },
    });
  return { frame, told, say };
}

/** Whether some node under `node` holds `words` as its text. */
export const reads = (node: Fake, words: string): boolean =>
  all(node).some((one) => one.textContent.includes(words));
