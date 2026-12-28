// The live loop's eyes (spec 4a, "code is the canvas"): one recursive watch over `.kitvas/drafts/`.
// A change to what a version's build reads becomes a `source` event once its draft has been quiet
// for 100 ms, and a build request. A change of the board file is told in that event too and asks
// for no build. The editor's own writes are told from anyone else's by the ETags the edit API
// registers right before it writes (`expect`, its `beforeWrite` hook), with the tab that asked;
// once the watch reported each of those files, the draft is looked at without the quiet time.
// A change the system did not name makes it look at the newest version of each opened draft itself.

import { type FSWatcher, watch } from 'node:fs';
import { isSlug } from '../../drafts/index.ts';
import { BOARD_FILE } from '../../shared/index.ts';
import { SOURCE_PATH, type SourceEvent } from '../api/edit/edit-schemas.ts';
import { type IdleClock, SYSTEM_CLOCK } from '../server/idle-stop.ts';

/** A draft is looked at once nothing changed in it for this long. */
export const QUIET_MS = 100;
/** A draft that never goes quiet is still looked at this long after its first change. */
export const MAX_WAIT_MS = 1_000;
/** How long an ETag the editor registered marks a write as the editor's. */
export const EXPECT_MS = 5_000;
/** A file another program holds open is read again this many times before it is left alone. */
const READ_TRIES = 3;
/** How long the real watch waits before it tries again: the folder is missing, or the watch broke. */
const RETRY_MS = 2_000;

/**
 * Starts watching; `onChange` gets each changed path relative to the watched folder, with either
 * slash, or `undefined` for a change the system did not name. The function it returns stops the
 * watch.
 */
export type WatchPort = (
  onChange: (path: string | undefined) => void,
  onError: (error: unknown) => void,
) => { close(): void };

/** A reported path inside a version folder: `path` is relative to it, `''` for the folder itself. */
export type Change = { slug: string; version: number; path: string };

const VERSION = /^v([1-9][0-9]{0,5})$/;
/** Written by every build from the layout: watching them would build forever. */
const GENERATED = new Set(['src/tsx/index.tsx', 'src/scss/index.scss']);
/** The edit API's atomic write puts its new text here first, then renames it over the file. */
const TEMPORARY = '.kitvas-tmp';
const LAYOUT = 'md/layout.md';
/** What `seen` holds for a file that was there and is gone: no ETag is empty. */
const GONE = '';

/**
 * What a reported path means: a change a build of its version reads (its `src/` except the two
 * generated entries, its layout, or the version folder itself) or its board file, which no build
 * reads; `undefined` for anything else, such as the build's own output, a temporary file or
 * `draft.json`.
 */
export function changeOf(reported: string): Change | undefined {
  const parts = reported.split(/[\\/]+/).filter((part) => part !== '' && part !== '.');
  const [slug, folder, ...rest] = parts;
  if (slug === undefined || !isSlug(slug)) return undefined;
  const number = VERSION.exec(folder ?? '')?.[1];
  if (number === undefined) return undefined;
  const version = Number(number);
  const path = rest.join('/');
  if (path === '') return { slug, version, path };
  if (path.endsWith(TEMPORARY) || GENERATED.has(path)) return undefined;
  if (path === LAYOUT || path === BOARD_FILE || path.startsWith('src/')) {
    return { slug, version, path };
  }
  return undefined;
}

export type SourceWatcherDeps = {
  watch: WatchPort;
  /** A file of a draft by its path inside the draft; `undefined` when it is missing. */
  read(slug: string, relPath: string): string | undefined;
  /**
   * The newest version of a draft and the files in it, by their paths inside the version;
   * `undefined` when the draft cannot be read.
   */
  latest(slug: string): { version: number; paths: string[] } | undefined;
  /** The ETag of a text, the same function the edit API uses. */
  etag(text: string): string;
  publish(event: SourceEvent): void;
  /** Asks for a build of the draft; `version` is the newest version the change was in. */
  build(slug: string, version: number): void;
  clock?: IdleClock | undefined;
  onError?: ((error: unknown) => void) | undefined;
};

export type SourceWatcher = {
  /**
   * These files of this version are about to be written with these ETags, by the editor: by a
   * request of `tab`, when it named one.
   */
  expect(slug: string, version: number, etags: Record<string, string>, tab?: string): void;
  /**
   * A page of this draft opened: what its newest version holds now is seen, and a change without a
   * name looks at it.
   */
  opened(slug: string): void;
  close(): void;
};

/** `ready`: an editor's write it holds is all on disk; what the watch still reports holds it back no more. */
type Batch = {
  paths: Map<number, Set<string>>;
  since: number;
  cancel: () => void;
  ready: boolean;
  /** A change without a name came: the newest version is listed when the batch is flushed. */
  unnamed: boolean;
};
type Expected = {
  slug: string;
  version: number;
  etags: Record<string, string>;
  at: number;
  /** The files of `etags` the watch reports, not yet reported. */
  waiting: Set<string>;
  /** The tab whose request it is. */
  tab: string | undefined;
};
type Read = { etag: string } | 'missing' | 'busy';

const codeOf = (error: unknown): string | undefined =>
  typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : undefined;

export function createSourceWatcher(deps: SourceWatcherDeps): SourceWatcher {
  const clock = deps.clock ?? SYSTEM_CLOCK;
  /** Changes waiting for their draft's quiet time, by draft. */
  const batches = new Map<string, Batch>();
  /** ETags of the files looked at, by `<slug>/v<n>` and path: a write of the same text is none. */
  const seen = new Map<string, Map<string, string>>();
  /** The newest version each draft had a change in. */
  const newest = new Map<string, number>();
  /** Failed reads of a file, by `<slug>/v<n>/<path>`. */
  const tries = new Map<string, number>();
  /** Drafts a page opened: looked at after a change without a name. */
  const watched = new Set<string>();
  let expected: Expected[] = [];
  let closed = false;

  const forget = (): void => {
    const now = clock.now();
    expected = expected.filter((item) => now - item.at <= EXPECT_MS);
  };

  /** The newest write the editor registered that gives `path` this ETag: the one that wrote it. */
  function writerOf(
    slug: string,
    version: number,
    path: string,
    etag: string,
  ): Expected | undefined {
    return expected.findLast(
      (item) => item.slug === slug && item.version === version && item.etags[path] === etag,
    );
  }

  /** The watch reported `path`: true when that completes a write the editor registered. */
  function written(slug: string, version: number, path: string): boolean {
    let all = false;
    for (const item of expected) {
      if (item.slug !== slug || item.version !== version || !item.waiting.delete(path)) continue;
      all ||= item.waiting.size === 0;
    }
    return all;
  }

  /** The draft's batch, made when there is none, its quiet time started again. */
  function batchOf(slug: string, now = false): Batch {
    const at = clock.now();
    const batch: Batch = batches.get(slug) ?? {
      paths: new Map<number, Set<string>>(),
      since: at,
      cancel: () => undefined,
      ready: false,
      unnamed: false,
    };
    batches.set(slug, batch);
    batch.cancel();
    // The editor's write is all on disk: its rename is the last step of each file. Windows still
    // reports a replaced file once more and its folder: they are no reason to wait again.
    batch.ready ||= now;
    const wait = batch.ready ? 0 : Math.max(0, Math.min(QUIET_MS, batch.since + MAX_WAIT_MS - at));
    batch.cancel = clock.after(wait, () => flush(slug));
    return batch;
  }

  function note(slug: string, version: number, path: string, now = false): void {
    const { paths } = batchOf(slug, now);
    paths.set(version, (paths.get(version) ?? new Set<string>()).add(path));
  }

  /** The newest version of a draft and those of its files that `changeOf` takes. */
  function listed(slug: string): { version: number; paths: string[] } | undefined {
    const found = deps.latest(slug);
    if (!found) return undefined;
    const { version, paths } = found;
    return { version, paths: paths.filter((path) => changeOf(`${slug}/v${version}/${path}`)) };
  }

  /** The ETags seen in one version folder, by path. */
  function knownIn(folder: string): Map<string, string> {
    const known = seen.get(folder) ?? new Map<string, string>();
    seen.set(folder, known);
    return known;
  }

  function readEtag(slug: string, relPath: string): Read {
    try {
      const text = deps.read(slug, relPath);
      return text === undefined ? 'missing' : { etag: deps.etag(text) };
    } catch (error) {
      // A folder is no file. Anything else is most likely a file another program holds open.
      return codeOf(error) === 'EISDIR' ? 'missing' : 'busy';
    }
  }

  /** Reads it again soon, a few times at most. */
  function retry(slug: string, version: number, path: string): void {
    const key = `${slug}/v${version}/${path}`;
    const count = (tries.get(key) ?? 0) + 1;
    if (count > READ_TRIES) {
      tries.delete(key);
      return;
    }
    tries.set(key, count);
    note(slug, version, path);
  }

  /** Publishes what changed in one version; `true` when the draft needs a build. */
  function settle(slug: string, version: number, paths: Set<string>): boolean {
    const folder = `${slug}/v${version}`;
    const known = knownIn(folder);
    // The board file is read by no build: alone, it starts none, in a version not seen yet too.
    const built = [...paths].some((path) => path !== BOARD_FILE);
    const fresh = built && version > (newest.get(slug) ?? 0);
    if (fresh) newest.set(slug, version);
    const files: Record<string, string> = {};
    let board: string | undefined;
    let changed = false;
    for (const path of paths) {
      if (path === '') continue;
      const read = readEtag(slug, `v${version}/${path}`);
      if (read === 'busy') {
        retry(slug, version, path);
        continue;
      }
      tries.delete(`${folder}/${path}`);
      if (read === 'missing') {
        // Kept as gone: the file made again is a change even when it holds the old text. A board
        // file that is gone is told with the empty ETag, as the edit API names a file it removed.
        if (known.get(path)) {
          known.set(path, GONE);
          if (path === BOARD_FILE) board = GONE;
          else changed = true;
        }
        continue;
      }
      const { etag } = read;
      if (known.get(path) === etag) continue;
      const first = !known.has(path);
      known.set(path, etag);
      // A new version starts as a copy of the one before: only what differs from it is a change.
      // The editor's own write always counts, even when it puts the old text back (an undo).
      if (first && version > 1 && !writerOf(slug, version, path, etag)) {
        const before = readEtag(slug, `v${version - 1}/${path}`);
        if (typeof before === 'object' && before.etag === etag) continue;
      }
      if (path === BOARD_FILE) {
        board = etag;
        continue;
      }
      changed = true;
      if (SOURCE_PATH.test(path)) files[path] = etag;
    }
    const named = Object.entries(files);
    if (board !== undefined) named.push([BOARD_FILE, board]);
    if (named.length > 0) {
      const writers = named.map(([path, etag]) => writerOf(slug, version, path, etag));
      const ours = writers.every((writer) => writer !== undefined);
      // The tab is told when the requests of one tab wrote all of it.
      const tabs = new Set(writers.map((writer) => writer?.tab));
      const tab = tabs.size === 1 ? writers[0]?.tab : undefined;
      deps.publish({
        slug,
        version,
        files,
        by: ours ? 'editor' : 'other',
        ...(board === undefined ? {} : { board }),
        ...(tab === undefined ? {} : { tab }),
      });
    }
    // A new version folder has no build yet, even when nothing in it differs from the one before.
    return changed || fresh;
  }

  function flush(slug: string): void {
    const batch = batches.get(slug);
    batches.delete(slug);
    if (!batch || closed) return;
    forget();
    try {
      const found = batch.unnamed ? listed(slug) : undefined;
      if (found) {
        const { version, paths } = found;
        // A file that is gone is in no list: what was seen is looked at too.
        const known = seen.get(`${slug}/v${version}`)?.keys() ?? [];
        batch.paths.set(
          version,
          new Set([...(batch.paths.get(version) ?? []), ...paths, ...known]),
        );
      }
      let build = 0;
      for (const version of [...batch.paths.keys()].sort((a, b) => a - b)) {
        if (settle(slug, version, batch.paths.get(version) ?? new Set<string>())) build = version;
      }
      if (build > 0) deps.build(slug, build);
    } catch (error) {
      deps.onError?.(error);
    }
  }

  const handle = deps.watch(
    (reported) => {
      if (closed) return;
      if (reported === undefined) {
        for (const slug of watched) batchOf(slug).unnamed = true;
        return;
      }
      const change = changeOf(reported);
      if (change) {
        const { slug, version, path } = change;
        note(slug, version, path, written(slug, version, path));
        // A new version is moved in whole, so its folder may be all the system names: its files are
        // listed, or the first one removed from it would be no change.
        if (path === '') batchOf(slug).unnamed = true;
      }
    },
    (error) => deps.onError?.(error),
  );

  return {
    expect(slug, version, etags, tab) {
      if (closed) return;
      forget();
      // Only what the watch reports is waited for.
      const read = Object.keys(etags).filter((path) => changeOf(`${slug}/v${version}/${path}`));
      expected.push({
        slug,
        version,
        etags: { ...etags },
        at: clock.now(),
        waiting: new Set(read),
        tab,
      });
      // Looked at even when the watch misses them, as it may in a folder that was just made.
      for (const path of read) note(slug, version, path);
    },
    opened(slug) {
      watched.add(slug);
      const found = listed(slug);
      if (!found) return;
      const { version, paths } = found;
      // Not a new version: looking at it again builds nothing by itself.
      newest.set(slug, Math.max(version, newest.get(slug) ?? 0));
      const known = knownIn(`${slug}/v${version}`);
      for (const path of paths) {
        if (known.has(path)) continue;
        const read = readEtag(slug, `v${version}/${path}`);
        if (typeof read === 'object') known.set(path, read.etag);
      }
    },
    close() {
      if (closed) return;
      closed = true;
      for (const batch of batches.values()) batch.cancel();
      batches.clear();
      handle.close();
    },
  };
}

/**
 * The real watch: `node:fs` over `root`, recursive. `.kitvas/drafts/` is made with the first draft,
 * so a missing folder is tried again every 2 s, and so is a watch that broke (the folder was
 * removed).
 */
export function fsWatchPort(root: string, clock: IdleClock = SYSTEM_CLOCK): WatchPort {
  return (onChange, onError) => {
    let watcher: FSWatcher | undefined;
    let cancel: (() => void) | undefined;
    let closed = false;
    const later = (): void => {
      watcher?.close();
      watcher = undefined;
      if (!closed && cancel === undefined) cancel = clock.after(RETRY_MS, start);
    };
    function start(): void {
      cancel = undefined;
      if (closed) return;
      try {
        // Not persistent: the servers keep the studio alive; the watch alone must not.
        watcher = watch(root, { recursive: true, persistent: false }, (_event, name) => {
          // No name: the system dropped changes (its buffer overflowed).
          onChange(name ?? undefined);
        });
        watcher.on('error', (error: unknown) => {
          onError(error);
          later();
        });
      } catch (error) {
        if (codeOf(error) !== 'ENOENT') onError(error);
        later();
      }
    }
    start();
    return {
      close() {
        closed = true;
        cancel?.();
        cancel = undefined;
        watcher?.close();
        watcher = undefined;
      },
    };
  };
}
