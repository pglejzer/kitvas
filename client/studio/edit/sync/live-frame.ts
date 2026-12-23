// The live loop on the draft page (plan 13, task E). `source` events keep the editor's ETags and
// change list current and notice when Claude started a new version or someone else changed the
// board, which the edit state is read again for; a finished build is shown in every width card,
// so the editor carries on (selection, history, panels) while the page itself never reloads. How a
// card takes a build, in place or loaded again, is `live/swap/frame-swaps.ts`; here is which build
// the cards take, which cards, and when. Each card is on its own channel, and `builds` goes up
// once, when all of them show the build. The decisions are in `createLiveFrame`, over injected
// ports, so they are tested without a browser; `watchSources` wires them to the page
// (`page-io.ts`).

import { thingOf as asThing, BOARD_FILE } from '../../../../src/shared/values/board.ts';
import type {
  BuildEvent,
  EditState,
  SourceEvent,
} from '../../../../src/studio/api/edit/edit-schemas.ts';
import type { Scroll, SwapStep } from '../../../channel/protocol.ts';
import { type Frame, frameMessage } from '../../frames.ts';
import { buildOf, sourceOf } from '../../live/job-events.ts';
import { onStudioEvent } from '../../live/live.ts';
import type { StreamEvent } from '../../live/sse.ts';
import { frameAddress } from '../../live/swap/frame-address.ts';
import { createFrameSwaps, type SwapIo } from '../../live/swap/frame-swaps.ts';
import type { Answer } from '../api.ts';
import { takesBuild } from '../board/builds.ts';
import type { EditorContext } from '../context.ts';
import type { ChangeEntry, EditorState } from '../store.ts';
import { pageAddress, withHashOf } from './frame-address.ts';
import { pageIo } from './page-io.ts';
import { ownWrite } from './tab.ts';

/** A build that ended while another change was on its way waits this long for the next build. */
export const WAIT_FOR_NEXT_MS = 3_000;

/** The page's side of the loop, replaceable in tests. */
export type LiveFrameIo = Pick<SwapIo, 'after' | 'swap' | 'leave' | 'visible'> & {
  getEditState(slug: string): Promise<Answer<EditState>>;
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
   * The thing a card's frame draws, `null` for a page card. With it (and `things`) a build of the
   * same version reaches only the frames whose own files changed (plan 30, `board/builds.ts`);
   * without it every card takes every build.
   */
  thingOf?(frame: Frame): string | null;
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
   * A card's frame answered a `leave`, or a swap whose build is not in its page. `scroll` is where
   * it was scrolled, sent with `failed`: the page loaded again opens there.
   */
  swapped(frame: Frame, live: number, step: SwapStep, scroll?: Scroll): void;
};

/** Whether a file a build reads has another ETag now than then: the board file is none. */
const codeDiffers = (now: Record<string, string>, then: Record<string, string>): boolean =>
  Object.keys({ ...then, ...now }).some((file) => file !== BOARD_FILE && now[file] !== then[file]);

export function createLiveFrame(deps: LiveFrameDeps, io: LiveFrameIo): LiveFrame {
  const { slug, store, bridge, main } = deps;
  /** The `source` events that named a file since the last `build` event: each asked for a build. */
  let sources = 0;
  /** A finished build that waits for the next one, so the frame loads once, not twice. */
  let waiting: { version: number; cancel: () => void } | null = null;
  /** The cards the last load was for, and the address it started a card from. */
  let takes: (frame: Frame) => boolean = () => true;
  let from: ((frame: Frame) => string | undefined) | undefined;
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

  /** The page in every frame is a new render: edit mode, the outlines and the tree again. */
  function shown(): void {
    store.set({ builds: store.get().builds + 1 });
    const { on, selection } = store.get();
    if (!on) return;
    bridge.send({ type: 'edit', on: true });
    if (selection.length > 0) bridge.send({ type: 'select', ids: selection });
    bridge.send({ type: 'tree', request: bridge.nextRequest() });
  }

  const swaps = createFrameSwaps({
    ...io,
    frames: () => bridge.frames(),
    address: (frame, build) =>
      frameAddress(from?.(frame) ?? frame.element.src, {
        ...build,
        state: main.dataset.state,
        page: io.page(),
      }),
    takes: (frame) => takes(frame),
    shown,
    replaced(version) {
      const coming = sources > 0 || store.get().busy;
      if (coming) waitForNext(version);
      return coming;
    },
  });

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

  /**
   * Shows the build of `version` in every card; the page itself stays. `start` gives a card's
   * address to start from, its own by default; each card keeps its channel.
   */
  function load(version: number, start?: (frame: Frame) => string | undefined): void {
    stopWaiting();
    from = start;
    // Only the frames whose files changed take a build of the version they show; a new version
    // (the first edit of a session), a reset and a change that names no file reach all of them.
    const { thingOf } = io;
    const same = main.dataset.version === String(version);
    if (thingOf !== undefined && start === undefined && same) {
      const own = takesBuild([...changed], io.things?.() ?? []);
      takes = (frame) => own(thingOf(frame));
    } else takes = () => true;
    changed.clear();
    if (!same) {
      // The first edit of a session started this version: the address names it from now on.
      main.dataset.version = String(version);
      io.replacePage(pageAddress(io.page(), version));
    }
    swaps.take({ version, script });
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
    ready: (frame = bridge.frame, live) => swaps.ready(frame, live),
    swapped: swaps.swapped,
  };
}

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
