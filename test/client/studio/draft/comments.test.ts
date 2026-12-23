// The host's comments on the draft page: when they are read, when the pane is there, what is
// counted, what the numbers on the page hear and where "Show" leads.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { CardList } from '../../../../client/studio/canvas/card-list.ts';
import type { CommentsIo } from '../../../../client/studio/comments/comments.ts';
import { type CommentParts, mountDraftComments } from '../../../../client/studio/draft/comments.ts';
import type { Editor } from '../../../../client/studio/edit/start.ts';
import { createStore } from '../../../../client/studio/edit/store.ts';
import type { StreamEvent, StreamHealth } from '../../../../client/studio/live/sse.ts';
import type { CommentView, ElementRef, SharingView } from '../../../../src/shared/values/share.ts';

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
  }
  querySelector(selector: string): Fake | null {
    return this.parts.get(selector) ?? null;
  }
  click(): void {
    this.clicks += 1;
  }
}

/** What the page listens to on the document. */
const heardOnDocument = new Map<string, (event: unknown) => void>();

const names = ['document', 'fetch'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    // No block of texts: every word reads as its key.
    value: {
      getElementById: () => null,
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        heardOnDocument.set(type, listener);
      },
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
  heardOnDocument.clear();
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
  const numbered: (readonly CommentView[])[] = [];
  const may: string[] = [];
  const onPage: string[] = [];
  const added: unknown[] = [];
  const revealed: ElementRef[] = [];
  const selected: (ElementRef | null)[] = [];
  let pageIo: Parameters<CommentParts['page']>[0] | undefined;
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
        reveal: (element) => void revealed.push(element),
      };
    },
    page: (given) => {
      pageIo = given;
      return {
        show: (comments) => void numbered.push(comments),
        may: (what) => void onPage.push(what),
        add: (element, at) => void added.push({ element, at }),
      };
    },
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
    reveal: (id: string, item?: number) =>
      void gone.push(item === undefined ? `reveal ${id}` : `reveal ${id} ${item}`),
    flash: (ids: readonly string[]) => void gone.push(`flash ${ids.join()}`),
  };
  const editor = options.editor
    ? ({ store, ctx: { store, bridge } } as unknown as Editor)
    : undefined;
  const posted: { type?: unknown; item?: unknown }[] = [];
  const frame = {
    channel: 'c1',
    element: {
      contentWindow: {
        postMessage: (message: { type?: unknown; item?: unknown }) => void posted.push(message),
      },
    },
  };
  const list = { frames: () => [frame], onChange: () => {} } as unknown as CardList;
  const canvas = { zoom: () => 1, onZoom: () => () => {} };

  mountDraftComments(main as unknown as HTMLElement, { list, canvas, editor }, parts);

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
    numbered,
    may,
    onPage,
    added,
    revealed,
    pageIo: () => pageIo as Parameters<CommentParts['page']>[0],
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

test('the numbers stand with the pane closed, and both parts hear what one may do', async () => {
  const page = setup({ comments: [comment('a')] });
  await settle();
  assert.equal(page.numbered.at(-1)?.length, 1);
  assert.equal(page.onPage.at(-1), 'answer');
  page.share(true);
  assert.equal(page.may.at(-1), 'write');
  assert.equal(page.onPage.at(-1), 'write');
});

test('a press on a number opens a closed pane and reveals the element there', () => {
  const page = setup();
  page.pageIo().open({ id: 'Card:div' });
  assert.equal(page.bar.clicks, 1);
  page.rail.setAttribute('aria-pressed', 'true');
  page.pageIo().open({ id: 'Card:div', item: 1 });
  assert.equal(page.bar.clicks, 1);
  assert.deepEqual(page.revealed, [{ id: 'Card:div' }, { id: 'Card:div', item: 1 }]);
});

test("the editor's menu offers comments while this draft is shared, and its pick opens one", () => {
  const page = setup({ editor: true });
  assert.equal(page.store.get().commenting, false);
  page.share(true);
  assert.equal(page.store.get().commenting, true);
  const asked = { element: { id: 'Card:div', item: 2 }, at: { x: 10, y: 20 } };
  heardOnDocument.get('edit-comment')?.({ detail: asked });
  assert.deepEqual(page.added, [asked]);
  page.share(false);
  assert.equal(page.store.get().commenting, false);
});

test('with the editor, Show selects the copy and reveals it', () => {
  const page = setup({ editor: true });
  const id = 'sections/A:section';
  page.io().go({ id });
  assert.deepEqual(page.store.get().selection, [id]);
  assert.deepEqual(page.store.get().copies, []);
  assert.deepEqual(page.gone, [`reveal ${id}`, `flash ${id}`]);
  page.io().go({ id, item: 2 });
  assert.deepEqual(page.store.get().copies, [{ id, item: 2 }]);
  assert.equal(page.gone.at(-2), `reveal ${id} 2`);
});

test('the panel hears the selected element with its copy while Edit is on, each change once', () => {
  const page = setup({ editor: true });
  const id = 'sections/B:section';
  assert.deepEqual(page.selected, []);
  page.store.set({ on: true, selection: [id], copies: [{ id, item: 1 }] });
  page.store.set({ hovered: null });
  assert.deepEqual(page.selected, [{ id, item: 1 }]);
  page.store.set({ on: false });
  assert.deepEqual(page.selected, [{ id, item: 1 }, null]);
});

test('without an editor, Show scrolls to the copy and flashes the element in every frame', () => {
  const page = setup();
  page.io().go({ id: 'sections/A:section', item: 2 });
  assert.deepEqual(
    page.posted.map((message) => message.type),
    ['locate', 'flash'],
  );
  assert.equal(page.posted[0]?.item, 2);
});
