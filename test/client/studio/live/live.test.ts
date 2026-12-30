// The page's own reload after a build: when it happens, and when it waits for a busy person.

import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, mock, test } from 'node:test';
import { openStudioStream, reloadWhenJobsEnd } from '../../../../client/studio/live/live.ts';

const DELAY_MS = 300;

/** What the person has open (a part of a selector) and what stands in the page's one textarea. */
let open = '';
let written = '';
let reloads = 0;

const stream = new TransformStream<Uint8Array, Uint8Array>();
const studio = stream.writable.getWriter();

const names = ['document', 'HTMLElement', 'location', 'fetch', 'BroadcastChannel'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  const standIns = {
    document: {
      querySelector: (selector: string) => (selector.split(', ').includes(open) ? {} : null),
      querySelectorAll: (selector: string) => (selector === 'textarea' ? [{ value: written }] : []),
    },
    HTMLElement: class {},
    location: {
      reload: () => {
        reloads += 1;
      },
    },
    // It does not end with the page's signal, so events still arrive after a stand-in reload.
    fetch: async () =>
      new Response(stream.readable, { headers: { 'content-type': 'text/event-stream' } }),
    // Nor does the way to the other tabs, of which there are none here.
    BroadcastChannel: class {
      postMessage(): void {}
      close(): void {}
    },
  };
  for (const name of names) {
    Object.defineProperty(globalThis, name, { configurable: true, value: standIns[name] });
  }
  reloadWhenJobsEnd((slug) => slug === 'shop');
});
after(async () => {
  openStudioStream().abort();
  await studio.close();
  names.forEach((name, index) => {
    const was = had[index];
    if (was) Object.defineProperty(globalThis, name, was);
    else Reflect.deleteProperty(globalThis, name);
  });
});
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  open = '';
  written = '';
  reloads = 0;
});
afterEach(() => mock.timers.reset());

/** The studio says it built the draft, and the page has heard it. */
async function built(slug: string): Promise<void> {
  const data = JSON.stringify({ slug, version: 1, state: 'succeeded', ms: 5 });
  await studio.write(new TextEncoder().encode(`event: build\ndata: ${data}\n\n`));
  await new Promise((resolve) => setImmediate(resolve));
}

/** A minute, one delay at a time, so each timer set on the way runs too. */
function aMinute(): void {
  for (let passed = 0; passed < 60_000; passed += DELAY_MS) mock.timers.tick(DELAY_MS);
}

test('a page with nothing open or written reloads once, after the delay', async () => {
  await built('shop');
  mock.timers.tick(DELAY_MS - 1);
  assert.equal(reloads, 0);
  mock.timers.tick(1);
  assert.equal(reloads, 1);
  aMinute();
  assert.equal(reloads, 1);
});

test('an open dialog or something unsaved in an open popover holds the reload until it goes', async () => {
  for (const held of ['dialog[open]', ':popover-open [data-unsaved]']) {
    reloads = 0;
    open = held;
    await built('shop');
    aMinute();
    assert.equal(reloads, 0, held);
    open = '';
    aMinute();
    assert.equal(reloads, 1, held);
  }
});

test('an open popover with nothing unsaved in it does not hold the reload', async () => {
  open = ':popover-open';
  await built('shop');
  mock.timers.tick(DELAY_MS);
  assert.equal(reloads, 1);
});

test('a textarea with words in it holds the reload until it is empty', async () => {
  written = 'Wider, ple';
  await built('shop');
  aMinute();
  assert.equal(reloads, 0);
  written = '';
  aMinute();
  assert.equal(reloads, 1);
});

test('a page that updates in place is updated while a dialog is open, and never reloads', async () => {
  let updates = 0;
  reloadWhenJobsEnd(
    (slug) => slug === 'cart',
    () => false,
    () => {
      updates += 1;
    },
  );
  open = 'dialog[open]';
  await built('cart');
  mock.timers.tick(DELAY_MS);
  assert.equal(updates, 1);
  aMinute();
  assert.equal(updates, 1);
  assert.equal(reloads, 0);
});
