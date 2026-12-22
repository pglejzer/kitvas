// The page hears a change made for its message, adopts it, and answers what is newly wrong on it.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { TreeNode } from '../../../../../../client/channel/edit-protocol.ts';
import type { LiveFact, LiveStudioBody } from '../../../../../../client/channel/live-protocol.ts';
import { decide, sendMeasured } from '../../../../../../client/studio/edit/ai/talk/change-api.ts';
import { createAiChanges } from '../../../../../../client/studio/edit/ai/talk/changes.ts';
import type { Bridge, LiveListener } from '../../../../../../client/studio/edit/bridge.ts';
import { frameItems } from '../../../../../../client/studio/edit/live/items.ts';
import type { LiveItem } from '../../../../../../client/studio/edit/store.ts';
import { TAB } from '../../../../../../client/studio/edit/sync/tab.ts';
import type { Frame } from '../../../../../../client/studio/frames.ts';
import type { ChangeFinding } from '../../../../../../src/studio/api/requests/change-schemas.ts';
import { CARD, hunk, id, setup, swap, TSX } from '../../history/history-setup.ts';
import { message } from './message-setup.ts';

const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const outcome = {
  outcome: 'applied',
  version: 1,
  started: false,
  etags: { [TSX]: '"b"' },
  merged: false,
  inverse: [hunk('b', 'a')],
  renames: {},
  created: [CARD],
  dropped: [],
  live: [],
};
const event = (over: Record<string, unknown> = {}) => ({
  event: 'change',
  data: JSON.stringify({
    slug: 'demo',
    request: 'm1',
    tab: TAB,
    undo: false,
    first: true,
    ops: [hunk('a', 'b')],
    outcome,
    ...over,
  }),
});

const item = (over: Partial<LiveItem> = {}): LiveItem => ({
  id: CARD,
  rule: 'live/overflow',
  severity: 'fix',
  width: 390,
  message: 'too wide',
  source: 'frame',
  ...over,
});

function page(on = true) {
  const { store, history } = setup([]);
  store.set({ on });
  const sent: [string, ChangeFinding[]][] = [];
  /** What the page asked the cards. */
  const asked: LiveStudioBody[] = [];
  let listener: LiveListener = () => {};
  const bridge = {
    nextRequest: () => asked.length + 1,
    sendLive: (body: LiveStudioBody) => asked.push(body),
    onLive: (next: LiveListener) => {
      listener = next;
      return () => {};
    },
  } as unknown as Bridge;
  /** A card's answer to the page's question number `request`. */
  const answer = (request: number, facts: LiveFact[]): void =>
    listener({} as Frame, {
      kitvas: 1,
      channel: 'card',
      type: 'live-facts',
      request,
      width: 390,
      facts,
    });
  let clock = 0;
  const hear = createAiChanges(
    { slug: 'demo', store, history, bridge },
    {
      send: async (request, findings) => {
        sent.push([request, findings]);
      },
      now: () => clock,
    },
  );
  return { store, hear, sent, asked, answer, later: (ms: number) => (clock += ms) };
}

const TOP = 'sections/Pricing:section';
const node = (of: string, parent: string | null): TreeNode => ({
  id: of,
  parent,
  name: 'div',
  count: 1,
});
const tree = [node(TOP, null), node(CARD, TOP), node(id, TOP)];
const atWork = { tree, requests: [message({ id: 'm1' })] };
const wide: LiveFact = {
  id: CARD,
  rule: 'overflow',
  severity: 'fix',
  values: { content: 406, width: 390 },
};
const faint: LiveFact = {
  id: CARD,
  rule: 'contrast',
  severity: 'fix',
  values: { ratio: 2, needed: 4.5 },
};

test('what stood on the untouched page when the message went to work is not sent', async () => {
  const { store, hear, sent, answer } = page();
  store.set(atWork);
  answer(1, [wide]);
  hear(event());
  await settled();
  store.set({ live: frameItems([wide, faint], 390), measured: 1 });
  assert.deepEqual(
    sent[0]?.[1].map((finding) => finding.rule),
    ['a11y/color-contrast'],
  );
});

test('the page is asked once a message, at the top elements of its tree', () => {
  const { store, asked } = page();
  store.set({ requests: atWork.requests });
  assert.deepEqual(asked, [], 'not before the tree is there');
  store.set({ tree });
  assert.deepEqual(asked, [{ type: 'measure-live', request: 1, ids: [TOP], expect: [] }]);
  store.set({ requests: [message({ id: 'm1', steps: ['reading'] })] });
  assert.equal(asked.length, 1);
  store.set({ requests: [message({ id: 'm2' })] });
  assert.equal(asked.length, 2);
});

test('a renamed element keeps its known finding over two changes of one message', async () => {
  const { store, hear, sent, answer } = page();
  store.set(atWork);
  answer(1, [wide]);
  hear(event({ outcome: { ...outcome, renames: swap } }));
  await settled();
  store.set({ live: frameItems([{ ...wide, id }], 390), measured: 1 });
  store.set({ live: [] });
  hear(event({ first: false, outcome: { ...outcome, created: [id] } }));
  await settled();
  store.set({ live: frameItems([{ ...wide, id }], 390), measured: 2 });
  assert.deepEqual(sent, [
    ['m1', []],
    ['m1', []],
  ]);
});

test('only the findings the elements did not have before are sent, once the cards measured them', async () => {
  const { store, hear, sent } = page();
  store.set({ live: [item()] });
  hear(event());
  await settled();
  assert.equal(store.get().undo.length, 1);
  const contrast = item({ rule: 'a11y/color-contrast', message: 'low contrast', width: 1280 });
  store.set({
    live: [item(), contrast, item({ id, message: 'elsewhere' }), item({ source: 'code' })],
  });
  assert.deepEqual(sent, [], 'not before every card measured');
  store.set({ measured: 1 });
  assert.deepEqual(sent, [
    ['m1', [{ rule: 'a11y/color-contrast', message: 'low contrast', element: CARD, width: 1280 }]],
  ]);
  store.set({ measured: 2 });
  assert.equal(sent.length, 1, 'one answer a change');
});

test('a finding the change only renamed is not new, and none is an empty list', async () => {
  const { store, hear, sent } = page();
  store.set({ live: [item()] });
  hear(event({ outcome: { ...outcome, renames: swap } }));
  await settled();
  store.set({ live: [item({ id })], measured: 1 });
  assert.deepEqual(sent, [['m1', []]]);
});

test('a page that is not in Edit adopts the change and sends an empty list at once', async () => {
  const { store, hear, sent } = page(false);
  hear(event());
  assert.deepEqual(sent, [['m1', []]]);
  await settled();
  assert.equal(store.get().undo.length, 1);
});

test('nothing is sent once the studio waits no longer', async () => {
  const { store, hear, sent, later } = page();
  hear(event());
  await settled();
  later(4_000);
  store.set({ measured: 1 });
  assert.deepEqual(sent, []);
});

test('an undo is adopted and measured for nobody', async () => {
  const { store, hear, sent } = page();
  hear(event({ undo: true }));
  await settled();
  store.set({ measured: 1 });
  assert.equal(store.get().undo[0]?.message?.undone, true);
  assert.deepEqual(sent, []);
});

test("another page's change, another draft's and a malformed one are left alone", async () => {
  const { store, hear, sent } = page();
  hear(event({ tab: null }));
  hear(event({ slug: 'other' }));
  hear(event({ ops: [{ op: 'unknown' }] }));
  hear(event({ outcome: { ...outcome, etags: { [TSX]: 7 } } }));
  hear({ event: 'change', data: 'not json' });
  await settled();
  assert.deepEqual(store.get().undo, []);
  assert.deepEqual(sent, []);
});

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

test('decide and measured post to the message, and a refusal is told from a failure', async () => {
  const calls: [string, unknown][] = [];
  let answer = Response.json({ decision: 'kept' });
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    calls.push([String(input), JSON.parse(String(init?.body))]);
    return answer;
  }) as typeof fetch;
  assert.equal(await decide('m1', true), 'done');
  answer = Response.json({ code: 'REQUEST_UNDO_STALE' }, { status: 409 });
  assert.equal(await decide('m1', false), 'stale');
  answer = Response.json({ code: 'INTERNAL' }, { status: 500 });
  assert.equal(await decide('m1', false), 'failed');
  answer = Response.json({});
  await sendMeasured('m1', []);
  assert.deepEqual(calls, [
    ['/api/v1/requests/m1/decide', { keep: true }],
    ['/api/v1/requests/m1/decide', { keep: false }],
    ['/api/v1/requests/m1/decide', { keep: false }],
    ['/api/v1/requests/m1/measured', { findings: [] }],
  ]);
});
