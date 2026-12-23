// The one draft that is shared, as the door is handed it. It holds the draft itself, not its name: a
// draft deleted, or made anew under the name, answers nothing. Whatever goes wrong while it reads is
// the same "not there" to a guest.

import { realpathSync } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import {
  type DraftStore,
  linksNow,
  loadDraft,
  readOptions,
  readVersionBoard,
  versionFolder,
  versionInfo,
} from '../../drafts/index.ts';
import { CONTENT_TYPES, ownPath, type Translate } from '../../shared/index.ts';
import type { SharedThing, Show } from '../../shared/values/share.ts';
import type { SharedDraft } from '../door/shared-draft.ts';
import type { BuildMemory } from '../frame/build-memory.ts';
import { frameFileMap, type Served } from '../frame/frame-files.ts';
import { pageWithChoice } from '../frame/frame-page.ts';
import { SCRIPT_TYPE, type StudioAssets } from '../pages/asset-routes.ts';
import { FONT_FACES, FONT_FILES, FONT_TYPE } from '../pages/fonts.ts';
import { MAX_VIEW, MIN_VIEW } from '../views/widths.ts';
import type { Comments } from './comments/comments.ts';
import { guestPage } from './pages/guest-page.ts';
import { joinPage } from './pages/join-page.ts';

export type OneDraftDeps = {
  drafts: DraftStore;
  t: Translate;
  assets: StudioAssets;
  /** The studio's sheet alone: a guest has no view settings. */
  skin: string;
  memory: BuildMemory | undefined;
  comments: Comments;
};

export type OneDraft = SharedDraft & {
  /** Whether the draft is still the one that was shared. */
  there(): boolean;
  /** A build ended: the files of the versions are looked up again. */
  built(): void;
};

/** What a guest's page loads: never the check's shots. */
const SHARED: Served = { dirs: ['html', 'js', 'css', 'img'], types: CONTENT_TYPES };

const PACKED = ['.js', '.css'];

/**
 * The folders of a module's path, which the bundler notes in comments, in the keys of wrapped
 * modules and in `fileName`: they can name the host's account and folders.
 */
const FOLDERS =
  /(^ *(?:\/\/ |\/\* |"(?=[^"\n]*"\())|fileName: ")(?:(?:\.\.\/)+|(?:[A-Za-z]:)?\/)(?:[^"\n*]*\/)?/gm;

const pack = promisify(gzip);
const packed = (bytes: Buffer | string): Promise<Buffer> => pack(bytes, { level: 6 });

type Kept = { size: number; mtimeMs: number; bytes: Promise<Buffer> };

export async function oneDraft(deps: OneDraftDeps, slug: string): Promise<OneDraft> {
  const { drafts, t, skin } = deps;
  const { title, createdAt } = loadDraft(drafts, slug);
  const comments = deps.comments.of(slug, createdAt);
  const font = await deps.assets.font(FONT_FACES[0].file);
  /** The real path of each file of a version's build, by its name there. */
  const lists = new Map<number, Map<string, string>>();
  const files = new Map<string, Kept>();
  let guestScript: Promise<Buffer> | undefined;

  const there = (): boolean => {
    try {
      return loadDraft(drafts, slug).createdAt === createdAt;
    } catch {
      // Gone, or it cannot be read: in doubt it is not the one that was shared.
      return false;
    }
  };

  /** Walks the folder once until the next build: a guest may ask as often as they like. */
  function filesOf(version: number): Map<string, string> {
    const kept = lists.get(version);
    if (kept) return kept;
    const build = ownPath(join(drafts.dir(slug), versionFolder(version), 'build'));
    const root = realpathSync.native(build);
    const names = [...frameFileMap(build, SHARED).keys()];
    const list = new Map(names.map((name) => [name, join(root, ...name.split('/'))]));
    lists.set(version, list);
    return list;
  }

  const read = async (file: string): Promise<Buffer> =>
    deps.memory?.read(file) ?? (await readFile(file));

  /**
   * Read once for the file as it lies on disk, into one buffer for all who ask: a slow guest holds
   * no copy of their own. A script or a sheet is kept packed; the vendor script outlives most builds.
   */
  async function keptFile(file: string, zipped: boolean): Promise<Buffer> {
    const { size, mtimeMs } = await stat(file);
    const kept = files.get(file);
    if (kept && kept.size === size && kept.mtimeMs === mtimeMs) return kept.bytes;
    const raw = read(file);
    const bytes = zipped
      ? raw.then((text) =>
          packed(text.toString('utf8').replace(FOLDERS, (_, before: string) => before)),
        )
      : raw;
    files.set(file, { size, mtimeMs, bytes });
    bytes.catch(() => files.delete(file));
    return bytes;
  }

  return {
    title,
    there,
    built: () => lists.clear(),
    stateLabel(ask: Show) {
      if (!there()) return null;
      try {
        const { built, states } = versionInfo(drafts, slug, ask.version);
        const options = readOptions(drafts, slug, versionFolder(ask.version));
        const known = Object.entries(ask.choice).every(([id, value]) =>
          options.some((one) => one.id === id && one.values.some((other) => other.id === value)),
        );
        if (!built || !known || ask.width < MIN_VIEW || ask.width > MAX_VIEW) return null;
        return states.states.find((state) => state.id === ask.state)?.label ?? null;
      } catch {
        // No such version, or a file of it that does not read.
        return null;
      }
    },
    async file(version, name, query) {
      try {
        if (!there()) return null;
        const file = filesOf(version).get(name);
        const ending = extname(name).toLowerCase();
        const type = CONTENT_TYPES[ending];
        if (file === undefined || type === undefined) return null;
        // A link put on the way since the list was made leads somewhere else than the list says.
        if ((await realpath(file)) !== file) return null;
        if (PACKED.includes(ending))
          return { body: await keptFile(file, true), type, packed: true };
        // Whole at once: a file held open for a slow guest could not be replaced on Windows.
        if (ending !== '.html') return { body: await keptFile(file, false), type };
        const options = readOptions(drafts, slug, versionFolder(version));
        return { body: pageWithChoice(await readFile(file, 'utf8'), options, query), type };
      } catch {
        // A link, a file that went away, a folder in the middle of a build: not there.
        return null;
      }
    },
    things(version) {
      if (!there()) return [];
      return readVersionBoard(drafts, slug, versionFolder(version)).things.map(
        // Picked one by one: the rest of a thing names the project's files.
        ({ name, box, card, x, y, fit, held }): SharedThing => ({
          name,
          box,
          card,
          x,
          y,
          ...(fit === undefined ? {} : { fit }),
          ...(held === undefined ? {} : { held }),
        }),
      );
    },
    links(version) {
      if (!there()) return [];
      const ids = linksNow(drafts, slug, version).map((link) => link.current);
      return [...new Set(ids.filter((id) => id !== null))];
    },
    guestPage: (input) => guestPage({ t, skin }, { title, ...input }),
    joinPage: (input) => joinPage({ t, skin, font }, input),
    async asset(name) {
      if (name === 'guest.js') {
        // Once is enough: a studio bundles a script once for as long as it runs.
        if (guestScript === undefined) {
          guestScript = deps.assets.script('guest').then(packed);
          // A failed one is not kept: the next request tries again.
          guestScript.catch(() => {
            guestScript = undefined;
          });
        }
        return { body: await guestScript, type: SCRIPT_TYPE, packed: true };
      }
      const file = FONT_FILES.find((one) => name === `fonts/${one}`);
      return file === undefined ? null : { body: await deps.assets.font(file), type: FONT_TYPE };
    },
    comments: {
      view: (version) => (there() ? comments.view(version) : () => []),
      act: (who, act, version) => there() && comments.act(who, act, version),
      call: (who, name) => {
        if (there()) comments.call(who, name);
      },
      onChange: comments.onChange,
    },
  };
}
