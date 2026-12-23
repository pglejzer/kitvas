import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_SIZE, parseFrameMessage } from '../../../../client/channel/protocol.ts';
import {
  chosenExample,
  type ExampleInput,
  type ExampleThemes,
  exampleHeight,
  exampleMark,
  startExample,
} from '../../../../client/frame/page/example.ts';
import { CLASS_PROBE } from '../../../../src/shared/values/class-probe.ts';

const KEYS = ['Button.1', 'Button.2', 'Dialog.1'];

/**
 * Starts the example runtime on a page that is not framed (no channel in the hash) and returns
 * what it left on `<html data-example>` and the keys it rendered.
 */
function startOn(search: string, renders: boolean): { mark: string | undefined; asked: string[] } {
  const page = fakePage({}, {});
  const asked: string[] = [];
  onPage(
    page,
    search,
    {
      render(key) {
        asked.push(key);
        return renders;
      },
    },
    () => {},
  );
  return { mark: page.html.dataset.example, asked };
}

test('the page is marked with what happened to its example, without a studio around it', () => {
  assert.equal(exampleMark(true), 'shown');
  assert.equal(exampleMark(false), 'failed');
  assert.deepEqual(startOn('?example=Button.2', true), { mark: 'shown', asked: ['Button.2'] });
  assert.deepEqual(startOn('?example=Button.2', false), { mark: 'failed', asked: ['Button.2'] });
  // An example the bundle does not hold is never rendered, and that is a failure too.
  assert.deepEqual(startOn('?example=Nope.1', true), { mark: 'failed', asked: [] });
  assert.deepEqual(startOn('', true), { mark: 'failed', asked: [] });
});

test('the class probe is on when the example renders only when the address asks for it', () => {
  const scope = globalThis as unknown as Record<string, unknown>;
  const probed = (search: string): unknown => {
    let seen: unknown;
    try {
      onPage(
        fakePage({}, {}),
        search,
        {
          render() {
            seen = scope.__KITVAS_CLASS_PROBE__;
            return true;
          },
        },
        () => {},
      );
    } finally {
      scope.__KITVAS_CLASS_PROBE__ = undefined;
    }
    return seen;
  };
  assert.equal(probed(`?example=Button.1&${CLASS_PROBE}`), true);
  assert.equal(probed('?example=Button.1'), undefined);
});

/** The part of an element the page kept loaded touches, as plain data. */
type FakeElement = {
  getAttributeNames(): string[];
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  readonly attributes: { name: string; value: string }[];
  readonly dataset: Record<string, string | undefined>;
  remove(): void;
  focus(): void;
  blur(): void;
};

/** A page with its root, body, the body's children, both storages, focus and scroll, as plain data. */
type FakePage = {
  html: FakeElement;
  /** The body, with its children live as the DOM's are. */
  body: FakeElement & { readonly children: FakeElement[] };
  local: Map<string, string>;
  session: Map<string, string>;
  focused: FakeElement | undefined;
  scroll: { x: number; y: number };
  /** A new element, not yet on the page. */
  element(attributes?: Record<string, string>): FakeElement;
};

function fakePage(html: Record<string, string>, body: Record<string, string>): FakePage {
  const children: FakeElement[] = [];
  // Its methods read `page` only when called, once it stands.
  const element = (attributes: Record<string, string> = {}): FakeElement => {
    const own = new Map(Object.entries(attributes));
    const data = (key: string | symbol): string => `data-${String(key)}`;
    const self: FakeElement = {
      getAttributeNames: () => [...own.keys()],
      getAttribute: (name) => own.get(name) ?? null,
      hasAttribute: (name) => own.has(name),
      setAttribute: (name, value) => {
        own.set(name, String(value));
      },
      removeAttribute: (name) => {
        own.delete(name);
      },
      get attributes() {
        return [...own].map(([name, value]) => ({ name, value }));
      },
      dataset: new Proxy<Record<string, string | undefined>>(
        {},
        {
          get: (_, key) => own.get(data(key)),
          has: (_, key) => own.has(data(key)),
          set: (_, key, value) => {
            own.set(data(key), String(value));
            return true;
          },
          deleteProperty: (_, key) => {
            own.delete(data(key));
            return true;
          },
        },
      ),
      remove() {
        const at = children.indexOf(self);
        if (at >= 0) children.splice(at, 1);
      },
      focus() {
        page.focused = self;
      },
      blur() {
        if (page.focused === self) page.focused = undefined;
      },
    };
    return self;
  };
  const page: FakePage = {
    html: element(html),
    body: Object.assign(element(body), { children }),
    local: new Map(),
    session: new Map(),
    focused: undefined,
    scroll: { x: 0, y: 0 },
    element,
  };
  return page;
}

/** A storage over a map, as `localStorage` and `sessionStorage` are. */
const storage = (items: Map<string, string>) => ({
  getItem: (key: string) => items.get(key) ?? null,
  setItem: (key: string, value: string) => items.set(key, String(value)),
  removeItem: (key: string) => items.delete(key),
  key: (index: number) => [...items.keys()][index] ?? null,
  clear: () => items.clear(),
  get length() {
    return items.size;
  },
});

/** Puts `value` on `globalThis` under `name`; gives back what puts the old one back. */
function swapGlobal(name: string, value: unknown): () => void {
  const before = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  return () => {
    if (before === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, before);
  };
}

type Draw = (key: string) => 'shown' | 'failed';

/**
 * Starts the example runtime on `page` at `search` and hands `use` the page's `__KITVAS_DRAW__`
 * while the fakes stand; every global is put back after.
 */
function onPage(
  page: FakePage,
  search: string,
  input: Omit<ExampleInput, 'keys'>,
  use: (draw: unknown) => void,
): void {
  const document = {
    documentElement: page.html,
    body: page.body,
    get activeElement() {
      return page.focused ?? page.body;
    },
    getElementById: (id: string) =>
      page.body.children.find((child) => child.getAttribute('id') === id) ?? null,
  };
  const scrollTo = (x: unknown, y?: unknown): void => {
    if (typeof x === 'number' && typeof y === 'number') page.scroll = { x, y };
    else if (typeof x === 'object' && x !== null) {
      const to = x as { left?: number; top?: number };
      page.scroll = { x: to.left ?? page.scroll.x, y: to.top ?? page.scroll.y };
    }
  };
  const restore = [
    swapGlobal('location', { search, hash: '' }),
    swapGlobal('document', document),
    swapGlobal('window', globalThis),
    swapGlobal('scrollTo', scrollTo),
    swapGlobal('localStorage', storage(page.local)),
    swapGlobal('sessionStorage', storage(page.session)),
    swapGlobal('__KITVAS_DRAW__', undefined),
  ];
  try {
    startExample({ keys: KEYS, ...input });
    use((globalThis as { __KITVAS_DRAW__?: unknown }).__KITVAS_DRAW__);
  } finally {
    for (const put of restore.reverse()) put();
  }
}

/** What a render sees of the page: what a draw must have put back by then. */
function seen(page: FakePage) {
  const attributes = (element: FakeElement) =>
    Object.fromEntries(
      element.getAttributeNames().map((name) => [name, element.getAttribute(name)]),
    );
  return {
    html: attributes(page.html),
    body: attributes(page.body),
    children: [...page.body.children],
    local: page.local.size,
    session: page.session.size,
    focused: page.focused,
    scroll: { ...page.scroll },
  };
}

/** What an example leaves behind on the page: attributes, a portal with focus, storage, a scroll. */
function mess(page: FakePage): void {
  page.html.setAttribute('style', 'overflow: hidden');
  page.html.setAttribute('lang', 'fr');
  page.body.removeAttribute('class');
  page.body.setAttribute('data-locked', 'true');
  const portal = page.element({ class: 'portal' });
  page.body.children.push(portal);
  portal.focus();
  page.local.set('picked', 'pear');
  page.session.set('open', 'yes');
  page.scroll = { x: 0, y: 300 };
}

test('a draw puts the page back as start left it, then renders the next example in place', () => {
  const page = fakePage({ lang: 'en' }, { class: 'catalog' });
  page.body.children.push(page.element({ id: 'root' }));
  const views: Record<string, ReturnType<typeof seen>> = {};
  const cleared: Record<string, number> = {};
  let clears = 0;
  const restoreClear = swapGlobal('__KITVAS_CONTEXTS_CLEAR__', () => {
    clears += 1;
  });
  try {
    onPage(
      page,
      '?example=Button.1',
      {
        render(key) {
          views[key] = seen(page);
          cleared[key] = clears;
          mess(page);
          return key !== 'Dialog.1';
        },
      },
      (draw) => {
        assert.equal(typeof draw, 'function');
        const start = views['Button.1'];
        assert.equal(page.html.dataset.example, 'shown');
        assert.equal((draw as Draw)('Button.2'), 'shown');
        assert.equal(page.html.dataset.example, 'shown');
        assert.equal((draw as Draw)('Dialog.1'), 'failed');
        assert.equal(page.html.dataset.example, 'failed');
        // Each later example renders on the page as the first one found it.
        assert.deepEqual(views['Button.2'], start);
        assert.deepEqual(views['Dialog.1'], start);
        // The contexts' reads of the example before are gone before the next one renders.
        assert.deepEqual(cleared, { 'Button.1': 0, 'Button.2': 1, 'Dialog.1': 2 });
      },
    );
  } finally {
    restoreClear();
  }
});

test('a page opened with no example draws each one it is asked for; one the bundle lacks fails', () => {
  const page = fakePage({}, {});
  const asked: string[] = [];
  onPage(
    page,
    '',
    {
      render(key) {
        asked.push(key);
        return true;
      },
    },
    (draw) => {
      // Nothing to draw at load, and no contexts' reader on the page: a draw needs neither.
      assert.equal(page.html.dataset.example, 'failed');
      assert.equal((draw as Draw)('Dialog.1'), 'shown');
      assert.equal(page.html.dataset.example, 'shown');
      assert.equal((draw as Draw)('Nope.1'), 'failed');
      assert.equal(page.html.dataset.example, 'failed');
      // A key the bundle does not hold is never rendered.
      assert.deepEqual(asked, ['Dialog.1']);
    },
  );
});

test("a draw renders in the theme start chose and keeps that theme's attributes", () => {
  const themes: ExampleThemes = {
    option: {
      id: 'theme',
      label: 'theme',
      default: 'light',
      values: [
        { id: 'light', label: 'Light' },
        { id: 'dark', label: 'Dark' },
      ],
    },
    attributes: { dark: { 'data-acme-scheme': 'dark' } },
  };
  const page = fakePage({}, {});
  const themed: { theme: string | undefined; scheme: string | null }[] = [];
  onPage(
    page,
    '?opt-theme=dark',
    {
      themes,
      render(_, theme) {
        themed.push({ theme, scheme: page.html.getAttribute('data-acme-scheme') });
        // A provider that takes the theme's attribute off the root as it mounts.
        page.html.removeAttribute('data-acme-scheme');
        return true;
      },
    },
    (draw) => {
      assert.equal((draw as Draw)('Button.1'), 'shown');
      assert.equal((draw as Draw)('Button.2'), 'shown');
      // The second render finds the attribute the first one took off put back.
      assert.deepEqual(themed, [
        { theme: 'dark', scheme: 'dark' },
        { theme: 'dark', scheme: 'dark' },
      ]);
      assert.equal(page.html.getAttribute('data-opt-theme'), 'dark');
    },
  );
});

test('the example in the address is chosen when the bundle holds it', () => {
  assert.equal(chosenExample('?example=Button.2', KEYS), 'Button.2');
  assert.equal(chosenExample('?example=Dialog.1&state=x', KEYS), 'Dialog.1');
  assert.equal(chosenExample(`?example=${encodeURIComponent('Button.1')}`, KEYS), 'Button.1');
  assert.equal(chosenExample('?example=Button%2E1', KEYS), 'Button.1');
});

test('any other address chooses nothing', () => {
  const others = [
    '',
    '?',
    '?state=filled',
    '?example=',
    '?example=Button.3',
    '?example=button.1',
    '?example=Button.1%20',
    '?Example=Button.1',
    // The first value counts, and it is not one of the keys.
    '?example=Nope.1&example=Button.1',
  ];
  for (const search of others) assert.equal(chosenExample(search, KEYS), undefined, search);
  assert.equal(chosenExample('?example=Button.1', []), undefined, 'an empty bundle');
});

test('the height is the bottom of the body when nothing reaches below it', () => {
  assert.equal(exampleHeight(96, [{ bottom: 40 }, { bottom: 88 }], 0), 96);
  assert.equal(exampleHeight(64.2, [], 0), 65);
});

test('a box outside the flow keeps the gap below it; flow boxes stay inside the body', () => {
  // Body 72 px with 16 px padding: a button ending at 56 needs nothing more.
  assert.equal(exampleHeight(72, [{ bottom: 56 }], 0, 16), 72);
  // A modal dialog from 16 to 180 px: the frame grows to 196.
  assert.equal(exampleHeight(32, [{ bottom: 180 }], 0, 16), 196);
  assert.equal(exampleHeight(32, [{ bottom: 180 }], 0, Number.NaN), 180);
  assert.equal(exampleHeight(32, [{ bottom: 180 }], 0, -4), 180);
});

test('a box that reaches lower sets the height, in page coordinates and whole pixels', () => {
  assert.equal(exampleHeight(96, [{ bottom: 40 }, { bottom: 320.1 }, { bottom: 200 }], 0), 321);
  // Scrolled by 100: a box whose bottom is 150 in the viewport ends at 250 on the page.
  assert.equal(exampleHeight(200, [{ bottom: 150 }], 100), 250);
  assert.equal(exampleHeight(200, [{ bottom: 50 }], 100), 200);
});

test('values that are no finite number are skipped, and the height stays in range', () => {
  const odd = [{ bottom: Number.NaN }, { bottom: Number.POSITIVE_INFINITY }, { bottom: 12 }];
  assert.equal(exampleHeight(80, odd, 0), 80);
  assert.equal(exampleHeight(Number.NaN, [{ bottom: 30 }], 0), 30);
  assert.equal(exampleHeight(80, [{ bottom: 120 }], Number.NaN), 120);
  assert.equal(exampleHeight(-5, [{ bottom: -20 }], 0), 0);
  assert.equal(exampleHeight(2 * MAX_SIZE, [], 0), MAX_SIZE);
  assert.equal(exampleHeight(10, [{ bottom: 3 * MAX_SIZE }], 0), MAX_SIZE);
});

test('every box of a generator is read once', () => {
  let read = 0;
  function* boxes(): Generator<{ bottom: number }> {
    for (const bottom of [10, 500, 30]) {
      read += 1;
      yield { bottom };
    }
  }
  assert.equal(exampleHeight(0, boxes(), 0), 500);
  assert.equal(read, 3);
});

test('every height the frame reports is one the kit page accepts', () => {
  const heights = [
    exampleHeight(96, [], 0),
    exampleHeight(Number.NaN, [{ bottom: Number.NaN }], Number.NaN),
    exampleHeight(-1, [], 0),
    exampleHeight(5 * MAX_SIZE, [], 0),
  ];
  for (const height of heights) {
    for (const shown of [true, false]) {
      const message = { kitvas: 1, channel: 'abcdefghijklmnop', type: 'example', shown, height };
      assert.ok(parseFrameMessage(message, 'abcdefghijklmnop'), `${height} ${shown}`);
    }
  }
});
