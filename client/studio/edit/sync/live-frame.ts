// The live loop on the draft page (plan 13, task E). `source` events keep the editor's ETags and
// change list current and notice when Claude started a new version or someone else changed the
// board, which the edit state is read again for; a finished build is shown in every width card,
// so the editor carries on (selection, history, panels) while the page itself never reloads. A
// card whose frame already shows that version takes the build in place (`swap`, ADR 0058): its
// document, scroll and overlays stay. Any other card, and one that cannot take it, loads its
// frame again at that version. Each card is on its own channel, and `builds` goes up once, when
// all of them show the build. The decisions are in `createLiveFrame`, over injected ports, so
// they are tested without a browser; `watchSources` wires them to the page.

import { thingOf as asThing, BOARD_FILE } from '../../../../src/shared/values/board.ts';
import type {
  BuildEvent,
  EditState,
  SourceEvent,
} from '../../../../src/studio/api/edit/edit-schemas.ts';
import type { Scroll, SwapStep } from '../../../channel/protocol.ts';
import { type Frame, frameMessage, sendSwap } from '../../frames.ts';
import { buildOf, sourceOf } from '../../live/job-events.ts';
import { onStudioEvent } from '../../live/live.ts';
import type { StreamEvent } from '../../live/sse.ts';
import { type Answer, getEditState } from '../api.ts';
import { boardView } from '../board/board-access.ts';
import { takesBuild } from '../board/builds.ts';
import type { EditorContext } from '../context.ts';
import type { ChangeEntry, EditorState } from '../store.ts';
import { text } from '../texts.ts';
import { frameAddress, pageAddress, samePage, withHashOf, withScrollAt } from './frame-address.ts';
import { frameOrder, takesNow } from './frame-order.ts';
import { ownWrite } from './tab.ts';

/** A build that ended while another change was on its way waits this long for the next build. */
export const WAIT_FOR_NEXT_MS = 3_000;

/**
 * A card asked to take a build in place has this long to answer. After it the frame is loaded
 * again: a frame runtime older than the swap never answers.
 */
export const SWAP_ANSWER_MS = 5_000;

/** The page's side of the loop, replaceable in tests. */
export type LiveFrameIo = {
  getEditState(slug: string): Promise<Answer<EditState>>;
  /** Calls `fn` once after `ms`; the function it returns cancels that call. */
  after(ms: number, fn: () => void): () => void;
  now(): number;
  /** The page's address now. */
  page(): string;
  /** Puts another address into the page's history entry, without loading it. */
  replacePage(href: string): void;
  /** The current frame's address as the studio frames it now: after a restart its key is new. */
  servedFrame(): Promise<string | undefined>;
  /** The change list's text for a change Claude made. */
  claudeLabel(): string;
  /**
   * Asks a card's frame to take build `live` into the page it shows (`sendSwap`). `script` names
   * the build's draft script (ADR 0102); none when the files on disk hold one no event named.
   */
  swap(frame: Frame, live: number, script: string | undefined): void;
  /**
   * The thing a card's frame draws, `null` for a page card. With it (and `things`) a build of the
   * same version reaches only the frames whose own files changed (plan 30, `board/builds.ts`);
   * without it every card takes every build.
   */
  thingOf?(frame: Frame): string | null;
  /** The part of a card's frame showing on the canvas, in pixels squared; none: all on screen. */
  visible?(frame: Frame): number;
  /** The names of the things on the board. */
  things?(): string[];
};

export type LiveFrameDeps = Pick<EditorContext, 'slug' | 'store' | 'bridge'> & {
  /** `main.draft-page`: `data-state` is the state shown, `data-version` the version framed. */
  main: Pick<HTMLElement, 'dataset'>;
};

export type LiveFrame = {
  /** Every event of the page's stream. */
  hear(event: StreamEvent): void;
  /**
   * A card's frame said `ready`; the edit card's when none is named. `live` is the build a swap
   * put into its page, absent when the frame loaded.
   */
  ready(frame?: Frame, live?: number): void;
  /**
   * A card's frame answered a swap whose build is not in its page. `scroll` is where it was
   * scrolled, sent with `failed`: the page loaded again opens there.
   */
  swapped(frame: Frame, live: number, step: SwapStep, scroll?: Scroll): void;
};

/** A swap a card was asked for: the build, and where its frame goes when it cannot take it. */
type Asked = { live: number; version: number; address: string; script: string | undefined };

/** Whether a file a build reads has another ETag now than then: the board file is none. */
const codeDiffers = (now: Record<string, string>, then: Record<string, string>): boolean =>
  Object.keys({ ...then, ...now }).some((file) => file !== BOARD_FILE && now[file] !== then[file]);

export function createLiveFrame(deps: LiveFrameDeps, io: LiveFrameIo): LiveFrame {
  const { slug, store, bridge, main } = deps;
  /** The `source` events that named a file since the last `build` event: each asked for a build. */
  let sources = 0;
  /** A finished build that waits for the next one, so the frame loads once, not twice. */
  let waiting: { version: number; cancel: () => void } | null = null;
  let loads = 0;
  /** The cards that do not show the build yet: sent to a new address, or asked to take it. */
  let loading = new Set<Frame>();
  /** The cards asked to take the build in place, each with the way to stop waiting for it. */
  const swapping = new Map<Frame, Asked & { cancel: () => void }>();
  /** The cards off screen that wait for their turn, and the cards asked that have not answered. */
  let queue: (Asked & { frame: Frame })[] = [];
  const active = new Set<Frame>();
  /** The newest version an event named. */
  let heard = 0;
  /** A newer version was heard while an edit was on its way. */
  let recheck = false;
  /** The board ETag an event named while an edit was on its way: its answer may bring it. */
  let boardHeard: string | undefined;
  /** The ETags when the edit on its way began. */
  let began: Record<string, string> = {};
  /** The files that changed since the last load: the frames that draw them take the next build. */
  const changed = new Set<string>();
  let reads = 0;
  /** The draft script of the newest build that succeeded: the one on disk (ADR 0102). */
  let script: string | undefined;

  async function readState(): Promise<void> {
    const mine = ++reads;
    const answer = await io.getEditState(slug);
    if (mine !== reads || !answer.ok) return;
    const { version, etags, things } = answer.body;
    const before = store.get().edit?.version ?? version;
    // A session that ended takes its undo steps along, as "Save version" does.
    const ended = version > before ? { undo: [], redo: [] } : {};
    // The board as the state says it, under its ETag: the figures follow it (`board-edit.ts`).
    const board = { etag: etags[BOARD_FILE] ?? '', things: things.map(asThing) };
    store.set({ edit: answer.body, etags, board, ...ended });
  }

  /** A version newer than the editor's: Claude started one, which ends the session. */
  function newer(version: number): void {
    heard = Math.max(heard, version);
    // The first edit of a session also lands in a newer version; its answer moves the editor.
    if (store.get().busy) {
      recheck = true;
      return;
    }
    void readState();
  }

  store.subscribe((state, previous) => {
    if (state.busy && !previous.busy) began = state.etags;
    if (state.busy || !previous.busy) return;
    // The edit wrote no code (refused, a conflict, nothing to change, the board alone): no build of
    // it is to come, so the build held behind it shows now. One that wrote keeps it waiting.
    if (waiting && !codeDiffers(state.etags, began)) load(waiting.version);
    // What was heard meanwhile may have come with the answer: a newer version, the board.
    const behind = recheck && (state.edit?.version ?? 0) < heard;
    const board = boardHeard !== undefined && (state.etags[BOARD_FILE] ?? '') !== boardHeard;
    recheck = false;
    boardHeard = undefined;
    if (behind || board) void readState();
  });

  const claudeChange = (files: string[]): ChangeEntry => ({
    by: 'claude',
    id: null,
    label: io.claudeLabel(),
    files,
    offKit: false,
    at: io.now(),
  });

  function onSource(source: SourceEvent): void {
    const names = Object.keys(source.files);
    // The board file alone asks for no build.
    if (names.length > 0) sources += 1;
    const state = store.get();
    const shown = state.edit?.version;
    if (shown === undefined || source.version < shown) return;
    for (const name of names) changed.add(name);
    const patch: Partial<EditorState> = {};
    // ETags of another version are not the ones the editor's requests name.
    if (
      source.version === shown &&
      names.some((path) => state.etags[path] !== source.files[path])
    ) {
      patch.etags = { ...state.etags, ...source.files };
    }
    // Another tab's write is another writer's here: this page gets no answer for it.
    if (!ownWrite(source) && names.length > 0) {
      patch.changes = [...state.changes, claudeChange(names)];
    }
    if (Object.keys(patch).length > 0) store.set(patch);
    if (source.version > shown) {
      newer(source.version);
    } else if (source.board !== undefined && source.board !== (state.etags[BOARD_FILE] ?? '')) {
      // A board the page does not hold (`''`: no board file): its things are in the state. The
      // answer of an edit on its way may bring it (the person's own write, heard first), so it is
      // read after that.
      if (state.busy) boardHeard = source.board;
      else void readState();
    }
  }

  function stopWaiting(): void {
    waiting?.cancel();
    waiting = null;
  }

  function waitForNext(version: number): void {
    stopWaiting();
    const cancel = io.after(WAIT_FOR_NEXT_MS, () => {
      waiting = null;
      load(version);
    });
    waiting = { version, cancel };
  }

  /** Loads a card's frame at `address`: a new document, which says `ready` when it is there. */
  function navigate(frame: Frame, address: string): void {
    frame.ready = false;
    frame.element.src = address;
  }

  /** No answer is waited for from this card's swap; what it was asked for, if anything. */
  function forget(frame: Frame): Asked | undefined {
    const asked = swapping.get(frame);
    asked?.cancel();
    swapping.delete(frame);
    return asked;
  }

  /**
   * A card that cannot take its build in place loads it. Not when its frame was sent to another
   * page meanwhile (an older version in the timeline): that page says `ready` on its own.
   */
  function plainly(frame: Frame, asked: Asked, scroll?: Scroll): void {
    if (!samePage(frame.element.src, asked.address)) return;
    navigate(frame, scroll ? withScrollAt(asked.address, scroll) : asked.address);
  }

  function ask(frame: Frame, asked: Asked): void {
    forget(frame);
    const cancel = io.after(SWAP_ANSWER_MS, () => {
      swapping.delete(frame);
      plainly(frame, asked);
      release(frame);
    });
    swapping.set(frame, { ...asked, cancel });
    io.swap(frame, asked.live, asked.script);
  }

  /** A card takes its build: in place when it can, else it loads the address. */
  function launch(item: Asked & { frame: Frame }): void {
    const { frame, ...asked } = item;
    active.add(frame);
    if (frame.ready && samePage(frame.element.src, asked.address)) {
      ask(frame, asked);
      return;
    }
    navigate(frame, asked.address);
    // A page that never says `ready` holds the cards off screen no longer than a swap would.
    io.after(SWAP_ANSWER_MS, () => {
      if (asked.live === loads) release(frame);
    });
  }

  /** A card answered (or failed to): when no asked card is left, the next one off screen goes. */
  function release(frame: Frame): void {
    if (!active.delete(frame) || active.size > 0) return;
    const next = queue.shift();
    if (next) launch(next);
  }

  /**
   * Shows the build of `version` in every card; the page itself stays. A card that answers and
   * already shows that page takes the build in place, every other one loads its frame again.
   * `from` gives a card's address to start from, its own by default; each card keeps its channel.
   */
  function load(version: number, from?: (frame: Frame) => string | undefined): void {
    stopWaiting();
    loads += 1;
    const live = loads;
    const next = { version, state: main.dataset.state, live, page: io.page() };
    // Only the frames whose files changed take a build of the version they show; a new version
    // (the first edit of a session), a reset and a change that names no file reach all of them.
    const { thingOf } = io;
    const takes =
      thingOf !== undefined && from === undefined && main.dataset.version === String(version)
        ? takesBuild([...changed], io.things?.() ?? [])
        : null;
    changed.clear();
    const moves: [Frame, string][] = [];
    for (const frame of bridge.frames()) {
      if (takes !== null && thingOf !== undefined && !takes(thingOf(frame))) continue;
      const address = frameAddress(from?.(frame) ?? frame.element.src, next);
      if (address !== undefined) moves.push([frame, address]);
    }
    if (moves.length === 0) return;
    if (main.dataset.version !== String(version)) {
      // The first edit of a session started this version: the address names it from now on.
      main.dataset.version = String(version);
      io.replacePage(pageAddress(io.page(), version));
    }
    // An answer to an older build is no longer waited for.
    for (const frame of [...swapping.keys()]) forget(frame);
    loading = new Set(moves.map(([frame]) => frame));
    // The card looked at and the visible ones take the build now; the others one after another,
    // so their work never runs while those take theirs. A newer build drops the queue.
    active.clear();
    const items = moves.map(([frame, address]) => ({
      frame,
      address,
      live,
      version,
      script,
      selected: frame === bridge.frame,
      area: io.visible?.(frame) ?? 1,
    }));
    const ordered = frameOrder(items);
    queue = ordered.filter((item) => !takesNow(item));
    for (const item of ordered.filter(takesNow)) launch(item);
    // Every card off screen and none the selection's: the first of them goes at once.
    const first = active.size === 0 ? queue.shift() : undefined;
    if (first) launch(first);
  }

  function onBuild(build: BuildEvent): void {
    const state = store.get();
    // Another change is on its way when more than one asked for a build, or an edit is.
    const more = sources > 1 || state.busy;
    sources = 0;
    if (state.edit && build.version > state.edit.version) newer(build.version);
    if (!state.on) {
      // Not editing: the page loads itself again (`live.ts`).
      stopWaiting();
      return;
    }
    if (build.state === 'failed') {
      // The last good build is still there; one that waited for this build shows now.
      if (waiting) load(waiting.version);
      return;
    }
    script = build.script;
    if (more) waitForNext(build.version);
    else load(build.version);
  }

  /** Events were missed, or the studio started again (then the frame's key is new). */
  async function onReset(): Promise<void> {
    sources = 0;
    // A build may have ended unheard: its script is not the one known.
    script = undefined;
    if (!store.get().on) return;
    await readState();
    const version = store.get().edit?.version;
    if (version === undefined) return;
    const served = await io.servedFrame();
    // Every card shows the address served now, each with its own channel.
    load(version, (frame) =>
      served === undefined ? undefined : withHashOf(served, frame.element.src),
    );
  }

  return {
    hear(event) {
      if (event.event === 'reset') {
        void onReset();
        return;
      }
      const source = sourceOf(event);
      if (source) {
        if (source.slug === slug) onSource(source);
        return;
      }
      const build = buildOf(event);
      if (build && build.slug === slug) onBuild(build);
    },
    ready(frame = bridge.frame, live) {
      const asked = swapping.get(frame);
      // The answer to an older swap, or to one no longer waited for: not the build asked for.
      if (live !== undefined && live !== asked?.live) return;
      // Without a build number the frame loaded: it shows the build on disk, however it came.
      forget(frame);
      if (!loading.delete(frame)) return;
      // A card removed meanwhile never says `ready`; the others need not wait for it.
      const cards = bridge.frames();
      for (const one of [...loading]) {
        if (cards.includes(one)) continue;
        loading.delete(one);
        active.delete(one);
        forget(one);
      }
      queue = queue.filter((item) => cards.includes(item.frame));
      release(frame);
      if (loading.size > 0) return;
      store.set({ builds: store.get().builds + 1 });
      const { on, selection } = store.get();
      if (!on) return;
      // The page in the frame is a new render: edit mode, the outlines and the tree again.
      bridge.send({ type: 'edit', on: true });
      if (selection.length > 0) bridge.send({ type: 'select', ids: selection });
      bridge.send({ type: 'tree', request: bridge.nextRequest() });
    },
    swapped(frame, live, step, scroll) {
      const asked = swapping.get(frame);
      // The answer to an older swap, or to one no longer waited for.
      if (!asked || asked.live !== live) return;
      if (step === 'held') {
        // A gesture runs in the card. It says `free` when that ends, however long it takes.
        asked.cancel();
        release(frame);
        return;
      }
      forget(frame);
      release(frame);
      if (step === 'failed') {
        plainly(frame, asked, scroll);
        return;
      }
      // `free`: the gesture ended. A change it made is on its way, and that build is the one to
      // show; without one this build is asked for again.
      if (sources > 0 || store.get().busy) waitForNext(asked.version);
      else ask(frame, asked);
    },
  };
}

/** The draft page's frame address as the studio serves it now, read from a fresh page. */
async function servedFrame(): Promise<string | undefined> {
  try {
    const response = await fetch(location.href, {
      credentials: 'same-origin',
      headers: { accept: 'text/html' },
    });
    if (!response.ok) return undefined;
    // Inert markup: a template's content runs and applies nothing.
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    const frame = template.content.querySelector('iframe[data-frame="current"]');
    return frame?.getAttribute('src') ?? undefined;
  } catch {
    return undefined;
  }
}

const pageIo: LiveFrameIo = {
  getEditState,
  after: (ms, fn) => {
    const timer = setTimeout(fn, ms);
    return () => clearTimeout(timer);
  },
  now: () => Date.now(),
  page: () => location.href,
  replacePage: (href) => history.replaceState(history.state, '', href),
  servedFrame,
  claudeLabel: () => text('live.changed'),
  swap: sendSwap,
  visible: (frame) => {
    const canvas = document.querySelector('[data-canvas="scroll"]')?.getBoundingClientRect();
    if (!canvas) return 1;
    const box = frame.element.getBoundingClientRect();
    const width = Math.min(canvas.right, box.right) - Math.max(canvas.left, box.left);
    const height = Math.min(canvas.bottom, box.bottom) - Math.max(canvas.top, box.top);
    return width > 0 && height > 0 ? width * height : 0;
  },
  // The board is mounted by the draft page; a page without one draws page cards only.
  thingOf: (frame) => boardView()?.byFrame(frame)?.thing.name ?? null,
  things: () =>
    boardView()
      ?.things()
      .map((view) => view.thing.name) ?? [],
};

export function watchSources(ctx: EditorContext): void {
  const live = createLiveFrame(ctx, pageIo);
  onStudioEvent((event) => live.hear(event));
  window.addEventListener('message', (event) => {
    const heard = frameMessage(ctx.bridge.frames(), event);
    if (!heard) return;
    const { frame, message } = heard;
    if (message.type === 'ready') live.ready(frame, message.live);
    else if (message.type === 'swap')
      live.swapped(frame, message.live, message.step, message.scroll);
  });
}
