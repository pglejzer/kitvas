// The host's comments on the draft page: when they are read, when the pane is there, what is counted
// and where "Show" leads.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { CardList } from '../../../../client/studio/canvas/card-list.ts';
import type { CommentsIo } from '../../../../client/studio/comments/comments.ts';
import { type CommentParts, mountDraftComments } from '../../../../client/studio/draft/comments.ts';
import type { Editor } from '../../../../client/studio/edit/start.ts';
import { createStore } from '../../../../client/studio/edit/store.ts';
import type { StreamEvent, StreamHealth } from '../../../../client/studio/live/sse.ts';
import type { CommentView, SharingView } from '../../../../src/shared/values/share.ts';

/** Just enough of an element: attributes, the parts found by a selector and clicks. */
class Fake {
  hidden = false;
  title = '';
  textContent = '';
  clicks = 0;
  readonly attrs = new Map<string, string>();
  readonly parts = new Map<string, Fake>();
  readonly dataset: Record<string, string> = {};
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    for (const observer of observers) if (observer.node === this) observer.heard();
  }
  querySelector(selector: string): Fake | null {
    return this.parts.get(selector) ?? null;
  }
  click(): void {
    this.clicks += 1;
  }
}

const observers: { node: Fake; heard: () => void }[] = [];

const names = ['document', 'MutationObserver', 'fetch'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    // No block of texts: every word reads as its key.
    value: { getElementById: () => null },
  });
  Object.defineProperty(globalThis, 'MutationObserver', {
    configurable: true,
    value: class {
      private readonly heard: () => void;
      constructor(heard: () => void) {
        this.heard = heard;
      }
      observe(node: Fake): void {
        observers.push({ node, heard: this.heard });
      }
    },
  });
});
after(() => {
  names.forEach((name, index) => {
    const was = had[index];
    if (was) Object.defineProperty(globalThis, name, was);
    else Reflect.deleteProperty(globalThis, name);
  });
});

const comment = (id: string, fields: Partial<CommentView> = {}): CommentView => ({
  id,
  by: 'Ann',
  tone: 1,
  mine: false,
  at: '2026-12-23T10:00:00.000Z',
  text: 'Wider, please.',
  edited: false,
  element: null,
  gone: false,
  done: false,
  thumbs: { count: 0, mine: false },
  replies: [],
  ...fields,
});

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

type Sent = { method: string; path: string; body: unknown };

function setup(options: { comments?: CommentView[]; editor?: boolean; hold?: boolean } = {}) {
  observers.length = 0;
  const server = { comments: options.comments ?? [], ok: true };
  const sent: Sent[] = [];
  /** With `hold`, an answer waits until the test lets it go. */
  const waiting: (() => void)[] = [];
  globalThis.fetch = (async (path: unknown, init?: RequestInit) => {
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    sent.push({ method: init?.method ?? 'GET', path: String(path), body });
    if (options.hold) await new Promise<void>((resolve) => waiting.push(resolve));
    return new Response(JSON.stringify({ comments: server.comments }), {
      status: server.ok ? 200 : 400,
    });
  }) as typeof fetch;

  const main = new Fake();
  main.dataset.draft = 'shop';
  main.dataset.version = '2';
  const [slot, rail, bar, fold, railCount, barCount] = [0, 1, 2, 3, 4, 5].map(() => new Fake());
  if (!slot || !rail || !bar || !fold || !railCount || !barCount) throw new Error('no fakes');
  rail.hidden = true;
  bar.hidden = true;
  rail.parts.set('[data-count]', railCount);
  bar.parts.set('[data-count]', barCount);
  main.parts.set('[data-comments]', slot);
  main.parts.set('[data-rail-tab="comments"]', rail);
  main.parts.set('[data-bar-comments]', bar);
  main.parts.set('[data-fold="left"]', fold);

  const shown: (readonly CommentView[])[] = [];
  const marked: (readonly CommentView[] | null)[] = [];
  const may: string[] = [];
  const selected: (string | null)[] = [];
  let io: CommentsIo | undefined;
  let sharing: ((view: SharingView) => void) | undefined;
  let event: ((event: StreamEvent) => void) | undefined;
  let health: StreamHealth | undefined;
  const parts: CommentParts = {
    mount: (_slot, given) => {
      io = given;
      return {
        show: (comments) => void shown.push(comments),
        on: (element) => void selected.push(element),
        may: (what) => void may.push(what),
      };
    },
    marks: () => ({ show: (comments) => void marked.push(comments) }),
    sharing: (listener) => {
      sharing = listener;
    },
    events: (listener) => {
      event = listener;
      return () => {};
    },
    health: (listener) => {
      health = listener;
      return () => {};
    },
  };

  const gone: string[] = [];
  const store = createStore('shop');
  const bridge = {
    reveal: (id: string) => void gone.push(`reveal ${id}`),
    flash: (ids: readonly string[]) => void gone.push(`flash ${ids.join()}`),
  };
  const editor = options.editor
    ? ({ store, ctx: { store, bridge } } as unknown as Editor)
    : undefined;
  const posted: { type?: unknown }[] = [];
  const frame = {
    channel: 'c1',
    element: {
      contentWindow: { postMessage: (message: { type?: unknown }) => void posted.push(message) },
    },
  };
  const list = { frames: () => [frame], onChange: () => {} } as unknown as CardList;

  mountDraftComments(main as unknown as HTMLElement, { list, editor }, parts);

  return {
    server,
    sent,
    waiting,
    rail,
    bar,
    fold,
    railCount,
    barCount,
    shown,
    marked,
    may,
    selected,
    gone,
    posted,
    store,
    io: (): CommentsIo => io as CommentsIo,
    share: (on: boolean, slug = 'shop') => sharing?.({ on, slug } as unknown as SharingView),
    event: (name: string, data: object) => event?.({ event: name, data: JSON.stringify(data) }),
    opened: () => health?.opened(),
  };
}

const PATH = '/api/v1/drafts/shop/versions/2/comments';

test('the comments are read at the start and again at each event of this draft', async () => {
  const page = setup();
  await settle();
  assert.deepEqual(page.sent, [{ method: 'GET', path: PATH, body: undefined }]);
  const events = [
    () => page.event('comments', { slug: 'shop' }),
    () => page.event('build', { slug: 'shop', version: 2, state: 'succeeded', ms: 1 }),
    () => page.event('reset', {}),
    () => page.opened(),
  ];
  for (const [index, fire] of events.entries()) {
    fire();
    await settle();
    assert.equal(page.sent.length, index + 2);
  }
});

test("another draft's events read nothing", async () => {
  const page = setup();
  await settle();
  page.event('comments', { slug: 'other' });
  page.event('build', { slug: 'other', version: 1, state: 'succeeded', ms: 1 });
  page.event('source', { slug: 'shop' });
  await settle();
  assert.equal(page.sent.length, 1);
});

test('two events while a read runs ask for one more read, not two', async () => {
  const page = setup({ hold: true });
  page.event('comments', { slug: 'shop' });
  page.event('comments', { slug: 'shop' });
  assert.equal(page.sent.length, 1);
  page.waiting.shift()?.();
  await settle();
  assert.equal(page.sent.length, 2);
  page.waiting.shift()?.();
  await settle();
  assert.equal(page.sent.length, 2);
});

test('the pane is hidden with nothing shared and no comments, and shown with a sharing', async () => {
  const page = setup();
  await settle();
  assert.equal(page.rail.hidden, true);
  assert.equal(page.bar.hidden, true);
  page.share(true, 'other');
  assert.equal(page.rail.hidden, true);
  page.share(true);
  assert.equal(page.rail.hidden, false);
  assert.equal(page.bar.hidden, false);
  assert.equal(page.may.at(-1), 'write');
  page.share(false);
  assert.equal(page.rail.hidden, true);
  assert.equal(page.bar.hidden, true);
});

test('comments show the pane without a sharing, where one can answer but not write anew', async () => {
  const page = setup({ comments: [comment('a')] });
  await settle();
  assert.equal(page.rail.hidden, false);
  assert.equal(page.bar.hidden, false);
  assert.equal(page.may.at(-1), 'answer');
  assert.equal(page.shown.at(-1)?.length, 1);
});

test('a pane that goes while it is open folds the left panel', async () => {
  const page = setup();
  await settle();
  page.share(true);
  page.rail.setAttribute('aria-pressed', 'true');
  assert.equal(page.fold.clicks, 0);
  page.share(false);
  assert.equal(page.fold.clicks, 1);
});

test('the counts on the rail and the bar leave the done comments out', async () => {
  const page = setup({ comments: [comment('a'), comment('b', { done: true })] });
  await settle();
  assert.equal(page.railCount.textContent, '1');
  assert.equal(page.barCount.textContent, '1');
  assert.equal(page.rail.getAttribute('aria-label'), 'comments.title, comments.count');
  assert.equal(page.bar.getAttribute('aria-label'), 'comments.title, comments.count');
  page.server.comments = [comment('b', { done: true })];
  page.event('comments', { slug: 'shop' });
  await settle();
  assert.equal(page.railCount.textContent, '');
  assert.equal(page.rail.getAttribute('aria-label'), 'comments.title');
});

test('an act is posted and its answer shown; a refused one says false', async () => {
  const page = setup();
  await settle();
  const act = { do: 'delete', id: 'a' } as unknown as Parameters<CommentsIo['act']>[0];
  page.server.comments = [comment('z')];
  assert.equal(await page.io().act(act), true);
  assert.deepEqual(page.sent.at(-1), { method: 'POST', path: PATH, body: act });
  assert.equal(page.shown.at(-1)?.[0]?.id, 'z');
  page.server.ok = false;
  assert.equal(await page.io().act(act), false);
});

test('the marks are drawn only while the comments pane is on screen', async () => {
  const page = setup({ comments: [comment('a')] });
  await settle();
  assert.equal(page.marked.at(-1) ?? null, null);
  page.rail.setAttribute('aria-pressed', 'true');
  assert.equal(page.marked.at(-1)?.length, 1);
  page.rail.setAttribute('aria-pressed', 'false');
  assert.equal(page.marked.at(-1), null);
});

test('with the editor, Show selects and reveals, and the panel hears the selection while Edit is on', () => {
  const page = setup({ editor: true });
  page.io().go('sections/A:section');
  assert.deepEqual(page.store.get().selection, ['sections/A:section']);
  assert.deepEqual(page.gone, ['reveal sections/A:section', 'flash sections/A:section']);
  assert.equal(page.selected.at(-1) ?? null, null);
  page.store.set({ on: true, selection: ['sections/B:section'] });
  assert.equal(page.selected.at(-1), 'sections/B:section');
  page.store.set({ on: false });
  assert.equal(page.selected.at(-1), null);
});

test('without an editor, Show scrolls and flashes the element in every frame', () => {
  const page = setup();
  page.io().go('sections/A:section');
  assert.deepEqual(
    page.posted.map((message) => message.type),
    ['locate', 'flash'],
  );
});
