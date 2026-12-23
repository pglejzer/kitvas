// A build taken into the page a frame already shows (ADR 0058). After an edit the studio asks for
// the new build with `swap`. The frame loads the new sheet beside the old one, without applying
// it, and runs the new bundle as one more script of the same document. That bundle's entry finds
// the runtime that already runs the page (`running`) and only hands itself over. Then, in one
// step, the old render leaves, the new sheet takes over and the new render shows: the document,
// its scroll and every overlay stay, and nothing is painted in between.
//
// A build whose draft script is the one the render came from changed only styles (ADR 0102): the
// frame then takes the new sheet alone, runs no script and keeps the render, with its state.
//
// A build whose script runs on the vendor part and the entry of the one shown changed only the
// draft's own code (ADR 0103): the frame runs it, and React Refresh draws the render again in
// place, each component with its state while its hooks stay the same. Anything else, and a refresh
// that fails, takes the bundle whole.
//
// The steps and their rules are in `createSwap`, over injected ports, so they are tested without a
// browser; `pagePorts` is the DOM around them.

import { isRecord } from '../../../src/shared/values/guards.ts';
import type { DraftOption, OptionChoice } from '../../../src/shared/values/options.ts';
import type { Scroll, SwapStep } from '../../channel/protocol.ts';
import { idle } from './busy.ts';
import type { ThemeAttributes } from './theme-attributes.ts';

/** A draft rendered into `#root` by one bundle's own React. */
export type Mounted = {
  /** Renders one state with the values of the options; when it returns, they are in the DOM. */
  render(state: string, choice: OptionChoice): void;
  /** Takes the draft out of the page; when it returns, `#root` is empty. */
  unmount(): void;
};

/** What a bundle's entry hands the frame runtime (`src/render/domain/mount.ts`). */
export type Bundle = {
  states: string[];
  /** The version's options; `[]` for none. */
  options: DraftOption[];
  /** What each theme sets on the root and the body (ADR 0114); left out by a build with none. */
  themes?: ThemeAttributes;
  initial: string;
  /** Makes a fresh root on `#root`. */
  mount(): Mounted;
  /** A stamp of the frame runtime the bundle was built with; it changes whenever the runtime does. */
  runtime: string;
};

/**
 * A sheet or a bundle that has not come after this long is given up: the limit is only for a file
 * that never comes, since loading the page anew is slower than any swap and loses the scroll. The
 * two together stay under the time the studio waits for an answer (`SWAP_ANSWER_MS`,
 * `client/studio/edit/sync`), so a frame that fails says so before the studio stops listening.
 */
export const SWAP_TIMEOUT_MS = 10_000;

/**
 * The builds one document takes in place. Each brings the draft's own modules again, and what an
 * unmounted render leaves behind stays in memory until the page is loaded again. After this many
 * the frame answers `failed`, so the page is loaded again and all of it is freed. A build that
 * brings only a sheet does not count.
 */
export const MAX_SWAPS = 40;

type Hand = (bundle: Bundle) => void;
type Scope = { __KITVAS_FRAME__?: Hand };

/** The way to hand a bundle to the runtime that already runs this document; none in a fresh one. */
export function running(scope: Scope = globalThis as Scope): Hand | undefined {
  const hand = scope.__KITVAS_FRAME__;
  return typeof hand === 'function' ? hand : undefined;
}

/** The first runtime of a document leaves `hand` for the bundles that run in it later. */
export function register(hand: Hand, scope: Scope = globalThis as Scope): void {
  scope.__KITVAS_FRAME__ = hand;
}

/**
 * What a draft script says of itself in its first lines (`src/render/domain/parts.ts`): its name,
 * the key of the vendor part it runs on, a stamp of its entry and its element ids. `whole` when a
 * module of it could not be read for Fast Refresh: it is never refreshed into a render.
 */
export type Ran = { name: string; key: string; entry: string; ids: unknown; whole: boolean };

/** What a draft script set, checked; `undefined` for anything else. */
function readRan(value: unknown): Ran | undefined {
  if (!isRecord(value)) return undefined;
  const { name, key, entry, ids, whole } = value;
  if (typeof name !== 'string' || typeof key !== 'string' || typeof entry !== 'string') {
    return undefined;
  }
  return { name, key, entry, ids, whole: whole === true };
}

/** A sheet loaded beside the one in use, which does not apply yet. */
export type Staged = {
  /** `true` once it has loaded, `false` when it cannot. */
  loaded: Promise<boolean>;
  /** It applies from now on, and the sheets it replaces leave. */
  use(): void;
  /** Takes it away unless it is in use; the page keeps the sheet it has. */
  drop(): void;
};

/** What a swap needs of the page; `pagePorts` is the real one, a test passes fakes. */
export type SwapPage = {
  /** Resolves once no gesture runs; settled already when none does (`busy.ts`). */
  idle(): Promise<void>;
  /** Starts loading the sheet of build `live`. */
  sheet(live: number): Staged;
  /** Runs the bundle of build `live`; settles when the script ran, or could not be loaded. */
  script(live: number): Promise<void>;
  /** What the last draft script that ran in this document said of itself; none before one did. */
  ran(): Ran | undefined;
  /** From now on the page's JSX runtime reads the element ids of `ran`. */
  show(ran: Ran): void;
  /** Calls `fn` once after `ms`; the function it returns cancels that call. */
  after(ms: number, fn: () => void): () => void;
};

export type SwapDeps = {
  page: SwapPage;
  /** The stamp of the runtime that runs this document. */
  runtime: string;
  /**
   * Puts `bundle` in the place of the render shown, and calls `sheet.use()` between the two. It
   * throws when it cannot.
   */
  take(bundle: Bundle, sheet: Staged): void;
  /**
   * Calls `sheet.use()` and has React draw the render shown again with the draft code that ran
   * last, each component keeping its state while its hooks stay the same (ADR 0103). It throws when
   * it cannot; the bundle is then taken whole.
   */
  refresh(sheet: Staged): void;
  /**
   * Calls `sheet.use()` and draws again what the page draws; the render stays. It throws when it
   * cannot.
   */
  restyle(sheet: Staged): void;
  /** How far the page is scrolled now. */
  scroll(): Scroll;
  /** Tells the studio where the swap of build `live` is; `failed` carries the page's scroll. */
  answer(live: number, step: SwapStep | 'ready', scroll?: Scroll): void;
};

export type Swap = {
  /**
   * The studio asked for build `live`; `script` names its draft script, when the studio knows it.
   * One asked for while another is taken replaces it.
   */
  ask(live: number, script?: string): void;
  /** A bundle that ran in this document handed itself over. */
  hand(bundle: Bundle): void;
};

/** How one build ended; `null` when a newer one was asked for meanwhile, so it has no answer. */
type Ended = SwapStep | 'ready' | null;

/** A build the studio asked for. */
type Asked = { live: number; script: string | undefined };

/**
 * Whether `promise` is settled already. The reaction of a settled promise is queued at once, so
 * it runs before the one queued after it here.
 */
function settled(promise: Promise<void>): Promise<boolean> {
  const seen = { done: false };
  const mark = (): void => {
    seen.done = true;
  };
  promise.then(mark, mark);
  return Promise.resolve().then(() => seen.done);
}

export function createSwap({
  page,
  runtime,
  take,
  refresh,
  restyle,
  scroll,
  answer,
}: SwapDeps): Swap {
  /** A build is being taken. */
  let busy = false;
  /** The build asked for while another was being taken: it comes next. */
  let next: Asked | null = null;
  /** The swap waits for a gesture to end. */
  let holding = false;
  /** Where the bundle of the script that runs now goes. */
  let receive: Hand | null = null;
  let taken = 0;
  /** The draft script the render shown came from: the page's own, then each one taken. */
  let shown = page.ran();

  const replaced = (): boolean => next !== null;

  /** `work`, or `late` when it has not settled in time. */
  function inTime<T>(work: Promise<T>, late: T): Promise<T> {
    return new Promise((resolve) => {
      const cancel = page.after(SWAP_TIMEOUT_MS, () => resolve(late));
      const end = (value: T): void => {
        cancel();
        resolve(value);
      };
      work.then(end, () => end(late));
    });
  }

  /** The bundle the script of build `live` hands over; `null` when it ran and handed none. */
  function bundleOf(live: number): Promise<Bundle | null> {
    return new Promise((resolve) => {
      const end = (bundle: Bundle | null): void => {
        if (receive === end) receive = null;
        resolve(bundle);
      };
      receive = end;
      // The entry hands the bundle over while its script runs: none by its end means none at all.
      const ran = (): void => end(null);
      page.script(live).then(ran, ran);
    });
  }

  /** Waits for the gesture that runs now and tells the studio of it; `false` when none runs. */
  async function gesture(live: number): Promise<boolean> {
    const free = page.idle();
    if (await settled(free)) return false;
    answer(live, 'held');
    holding = true;
    await free;
    holding = false;
    return true;
  }

  /** What the script of build `live` handed over, checked; `null` when a newer build was asked. */
  async function bundleFor(live: number): Promise<Bundle | 'failed' | null> {
    const bundle = await inTime(bundleOf(live), null);
    // A script that ends later than that hands its bundle to nobody.
    receive = null;
    if (replaced()) return null;
    // Another runtime made that bundle: this page's overlays and messages are not its own.
    return bundle?.runtime === runtime ? bundle : 'failed';
  }

  /**
   * Puts `bundle` in the place of the render shown. Refreshed into it when its script `ran` runs on
   * the vendor part and the entry of the one shown and both could be read for it; else, or when
   * the refresh fails, taken whole.
   */
  function put(bundle: Bundle, ran: Ran | undefined, sheet: Staged): void {
    // The element ids are those of the script whose code draws from now on.
    if (ran) page.show(ran);
    const same =
      ran !== undefined &&
      shown !== undefined &&
      !ran.whole &&
      !shown.whole &&
      ran.key === shown.key &&
      ran.entry === shown.entry;
    if (same) {
      try {
        refresh(sheet);
        return;
      } catch {
        // React could not draw the new code in place: the render is made again from the bundle.
      }
    }
    take(bundle, sheet);
  }

  /**
   * The steps from a loaded sheet to the new render, or to the new sheet alone when `restyled`.
   * The caller drops a sheet that was not used.
   */
  async function stage(live: number, sheet: Staged, restyled: boolean): Promise<Ended> {
    if (!(await inTime(sheet.loaded, false))) return 'failed';
    if (replaced()) return null;
    // Only the styles changed: no script runs, and the render stays with its state.
    const bundle = restyled ? undefined : await bundleFor(live);
    if (bundle === null || bundle === 'failed') return bundle;
    // What the bundle's script said of itself, read before another script can run.
    const ran = bundle ? page.ran() : undefined;
    // A gesture that began while the build loaded.
    if (await gesture(live)) return 'free';
    try {
      if (bundle) put(bundle, ran, sheet);
      else restyle(sheet);
    } catch {
      return 'failed';
    }
    if (bundle) {
      taken += 1;
      shown = ran;
    }
    return 'ready';
  }

  async function attempt({ live, script }: Asked): Promise<Ended> {
    // Nothing is loaded, and no page is given up, under a gesture.
    if (await gesture(live)) return 'free';
    const restyled = script !== undefined && script === shown?.name;
    if (!restyled && taken >= MAX_SWAPS) return 'failed';
    const sheet = page.sheet(live);
    const ended = await stage(live, sheet, restyled);
    if (ended !== 'ready') sheet.drop();
    return ended;
  }

  async function run(first: Asked): Promise<void> {
    busy = true;
    let asked = first;
    for (;;) {
      const ended = await attempt(asked).catch((): Ended => 'failed');
      const newer = next;
      next = null;
      if (ended === 'free') {
        // A gesture ended, and it may have made a change of its own. The studio decides what the
        // page takes now: the newest build it asked for is the one that is free.
        busy = false;
        answer(newer?.live ?? asked.live, 'free');
        return;
      }
      if (newer === null) {
        busy = false;
        if (ended === 'failed') answer(asked.live, ended, scroll());
        else if (ended !== null) answer(asked.live, ended);
        return;
      }
      asked = newer;
    }
  }

  return {
    ask(live, script) {
      const asked = { live, script };
      if (!busy) {
        void run(asked);
        return;
      }
      next = asked;
      // The studio stops waiting for this one too until the gesture ends.
      if (holding) answer(live, 'held');
    },
    hand(bundle) {
      // A bundle nobody waits for is dropped: its script ran for nothing.
      receive?.(bundle);
    },
  };
}

const SHEET = '../css/index.css';
const SCRIPT = '../js/index.js';

/** Whether two addresses name one file, whatever their queries and hashes say. */
export function sameFile(one: string, other: string): boolean {
  try {
    const a = new URL(one);
    const b = new URL(other);
    return a.origin === b.origin && a.pathname === b.pathname;
  } catch {
    return false;
  }
}

function stageSheet(live: number): Staged {
  const href = new URL(`${SHEET}?live=${live}`, location.href).href;
  /** The page's sheet and every copy of it, in the document's order. */
  const sheets = (): HTMLLinkElement[] =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].filter((one) =>
      sameFile(one.href, href),
    );
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  // Readable by the frame's own scripts: the forced-state twins are made from its rules
  // (`live/force.ts`), with no copy of it.
  link.crossOrigin = 'anonymous';
  // Loaded now, applied only when the new render is there to show with it.
  link.media = 'not all';
  const loaded = new Promise<boolean>((resolve) => {
    link.addEventListener('load', () => resolve(true), { once: true });
    link.addEventListener('error', () => resolve(false), { once: true });
  });
  link.href = href;
  // Right after the sheet in use, so its place among the page's other styles stays.
  const [current] = sheets();
  if (current) current.after(link);
  else document.head.append(link);
  let used = false;
  return {
    loaded,
    use() {
      used = true;
      link.media = 'all';
      for (const old of sheets()) if (old !== link) old.remove();
    },
    drop() {
      if (!used) link.remove();
    },
  };
}

function runScript(live: number): Promise<void> {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    const end = (): void => {
      script.remove();
      resolve();
    };
    script.addEventListener('load', end, { once: true });
    script.addEventListener('error', end, { once: true });
    script.src = `${SCRIPT}?live=${live}`;
    document.head.append(script);
  });
}

/** The page's own sheet and script, loaded the way its HTML names them (`../css`, `../js`). */
export function pagePorts(): SwapPage {
  return {
    idle,
    sheet: stageSheet,
    script: runScript,
    // Set by the second line of a draft script (`src/render/domain/parts.ts`).
    ran: () => readRan((globalThis as { __KITVAS_SCRIPT__?: unknown }).__KITVAS_SCRIPT__),
    show: (ran) => {
      (globalThis as { __KITVAS_IDS__?: unknown }).__KITVAS_IDS__ = ran.ids;
    },
    after: (ms, fn) => {
      const timer = setTimeout(fn, ms);
      return () => clearTimeout(timer);
    },
  };
}
