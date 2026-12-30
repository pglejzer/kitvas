// All the open tabs of a studio use one events stream: a browser opens at most six connections to
// one address, so a stream for each tab left the seventh tab waiting. Each tab here is its own copy
// of the page's module, as in a browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

type Live = typeof import('../../../../client/studio/live/live.ts');
type Tab = { live: Live; heard: string[]; close(): void };
type Connection = { lastId: string | null; send(text: string): void };

const TABS = 10;
/** Every connection the studio took, the ended ones too, and how many are open now. */
const connections: Connection[] = [];
let open = 0;

const names = ['document', 'HTMLElement', 'fetch'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  const standIns = {
    document: { querySelector: () => null },
    HTMLElement: class {},
    fetch: async (_url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => {
      open += 1;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          connections.push({
            lastId: init.headers['Last-Event-ID'] ?? null,
            send: (text) => controller.enqueue(new TextEncoder().encode(text)),
          });
          init.signal.addEventListener('abort', () => {
            open -= 1;
            controller.error(new DOMException('gone', 'AbortError'));
          });
        },
      });
      return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
    },
  };
  for (const name of names) {
    Object.defineProperty(globalThis, name, { configurable: true, value: standIns[name] });
  }
});
after(() => {
  names.forEach((name, index) => {
    const was = had[index];
    if (was) Object.defineProperty(globalThis, name, was);
    else Reflect.deleteProperty(globalThis, name);
  });
});

async function openTab(index: number): Promise<Tab> {
  const path = new URL('../../../../client/studio/live/live.ts', import.meta.url);
  path.search = `tab=${index}`;
  const live = (await import(path.href)) as Live;
  const heard: string[] = [];
  live.onStudioEvent((event) => heard.push(event.data));
  const stream = live.openStudioStream();
  return { live, heard, close: () => stream.abort() };
}

/** Turns of the loop until `met`; the test's own time limit ends a wait for nothing. */
async function until(met: () => boolean): Promise<void> {
  while (!met()) await new Promise((resolve) => setImmediate(resolve));
}

test('ten open tabs hold one connection, and every one hears each event', {
  timeout: 5_000,
}, async () => {
  const tabs = await Promise.all(Array.from({ length: TABS }, (_, index) => openTab(index)));
  await until(() => connections.length > 0);
  // A second tab's connection would have come by now.
  for (let turn = 0; turn < 50; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(open, 1);

  connections[0]?.send('id: 7\nevent: build\ndata: one\n\n');
  await until(() => tabs.every((tab) => tab.heard.length === 1));

  // The tab that reads is closed: the next one goes on from the last event all of them heard.
  tabs[0]?.close();
  await until(() => connections.length === 2);
  assert.equal(open, 1);
  assert.equal(connections[1]?.lastId, '7');
  connections[1]?.send('id: 8\nevent: build\ndata: two\n\n');
  await until(() => tabs.slice(1).every((tab) => tab.heard.length === 2));
  assert.deepEqual(tabs[0]?.heard, ['one']);
  assert.deepEqual(tabs[9]?.heard, ['one', 'two']);

  for (const tab of tabs) tab.close();
  await until(() => open === 0);
  assert.equal(connections.length, 2);
});
