// The host's Share button: a panel that was open when the page went is open on the next one.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openStudioStream } from '../../../../client/studio/live/live.ts';
import { mountShareButton } from '../../../../client/studio/share/button.ts';
import { setSharing } from '../../../../client/studio/share/state.ts';

/** Just enough of an element for the button and a panel without guests; `open` is its popover. */
class Fake {
  open = false;
  readonly dataset: Record<string, string> = {};
  readonly style = { setProperty: () => {} };
  readonly classList = { add: () => {}, remove: () => {} };
  readonly children: Fake[] = [];
  setAttribute(): void {}
  addEventListener(): void {}
  append(): void {}
  replaceChildren(): void {}
  getBoundingClientRect(): { right: number } {
    return { right: 0 };
  }
  matches(selector: string): boolean {
    return selector === ':popover-open' && this.open;
  }
  showPopover(): void {
    this.open = true;
  }
}

/** What the page does when it goes, the panels put on it and what the tab remembers. */
const leaving: (() => void)[] = [];
const panels: Fake[] = [];
const stored = new Map<string, string>();

const names = ['document', 'window', 'HTMLElement', 'sessionStorage', 'fetch'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  const standIns = {
    document: {
      createElement: () => new Fake(),
      createTextNode: () => new Fake(),
      getElementById: () => null,
      querySelector: () => null,
      body: { append: (node: Fake) => panels.push(node) },
    },
    window: {
      innerWidth: 1280,
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'pagehide') leaving.push(listener);
      },
    },
    HTMLElement: class {},
    sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
    // Neither the events stream nor the read of the sharing is answered.
    fetch: async () => new Response('{}', { status: 503 }),
  };
  for (const name of names) {
    Object.defineProperty(globalThis, name, { configurable: true, value: standIns[name] });
  }
  setSharing({
    on: true,
    slug: 'shop',
    title: 'Shop',
    since: '2026-01-01T10:00:00.000Z',
    host: 'Nina',
    guests: [],
    ready: true,
  });
});
after(() => {
  openStudioStream().abort();
  names.forEach((name, index) => {
    const was = had[index];
    if (was) Object.defineProperty(globalThis, name, was);
    else Reflect.deleteProperty(globalThis, name);
  });
});

/** The shared draft's page loads and makes its panel. */
function load(): Fake {
  const button = new Fake();
  const main = { dataset: { draft: 'shop' }, querySelector: () => button };
  mountShareButton(
    main as unknown as HTMLElement,
    () => null,
    () => {},
  );
  const panel = panels.at(-1);
  assert.ok(panel);
  return panel;
}

/** The page goes; what it was told goes with it. */
function leave(): void {
  for (const told of leaving.splice(0)) told();
}

test('a panel that is open when the page goes is open on the next page, once', () => {
  load().showPopover();
  leave();
  assert.equal(load().open, true);
  // That page goes without telling: the mark was taken, so the one after it opens nothing.
  leaving.length = 0;
  assert.equal(load().open, false);
});

test('a panel that is closed when the page goes stays closed on the next page', () => {
  load();
  leave();
  assert.equal(load().open, false);
});
