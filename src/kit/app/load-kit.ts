// Use case: read a kit, check it against the contract and collect its problems.

import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { KitvasError, themePathOf } from '../../shared/index.ts';
import { ADDITIONS_DIR, mergeAdditions, parseAdditions } from '../domain/additions.ts';
import { layColors, type ThemeSwaps } from '../domain/colors/swaps.ts';
import { type Kit, parseKit } from '../domain/contract.ts';
import { readCssVarMap } from '../domain/css-vars.ts';
import { GENERATED_ENTRY } from '../domain/generated-entry.ts';
import type { KitIssue } from '../domain/issues.ts';
import { kitIssues } from '../domain/rules.ts';
import { isProjectKit, isWrittenKit, sourceIssues } from '../domain/sources.ts';
import { type KitThemes, type LaidTokens, layTokens, type TokenLayers } from '../domain/themes.ts';
import { type FlatToken, flattenTokens } from '../domain/tokens.ts';
import type { KitStore } from '../ports/kit-store.ts';

export type LoadedKit = {
  /** The kit, with the project's additions after its own components. */
  kit: Kit;
  /** Absolute path of the kit folder. */
  dir: string;
  /** The kit's tokens, then the ones the project added (`addedTokens`). */
  tokens: FlatToken[];
  issues: KitIssue[];
  /**
   * sha256 of kit.json, the token file, the cssVars map and the theme files, and of the project's
   * additions.json, token and colour files when there are some: changes when the kit's data changes.
   */
  hash: string;
  /** From KitFiles.project: the folder whose code the kit is made from; undefined for built-in kits. */
  project: string | undefined;
  /** From KitFiles.workspace: the folder that holds `.kitvas/`; undefined for built-in kits. */
  workspace: string | undefined;
  /** tokens.cssVars.map read from its file: token path with dots -> native variable; {} when none. */
  cssVarMap: Record<string, string>;
  /** Names of the components merged from the project's additions (C7), in catalog order. */
  additions: string[];
  /** Absolute path of the kit's additions folder in the project; undefined when it has none. */
  additionsDir: string | undefined;
  /**
   * Absolute path of the module `@kit` names in builds and checks: the kit's own entry, or for a
   * built-in kit with additions the `generated/kit.ts` kitvas writes in its additions folder.
   */
  entry: string;
  /** The kit's themes, then the ones the project added (ADR 0083); an empty list for none. */
  themes: KitThemes;
  /** Per theme id, the tokens whose values differ from `tokens`; `[]` for the default theme. */
  themeTokens: Record<string, FlatToken[]>;
  /** Ids of the themes the kit lacks and the project adds. */
  projectThemes: string[];
  /** Dot paths of the tokens from the project's additions (`tokens.json`). */
  addedTokens: string[];
  /** Per theme the project designs, new values for the colours of the kit's styles; `{}` for none. */
  swaps: ThemeSwaps;
};

const fileMissing = (path: string, file: string): KitIssue => ({
  path,
  key: 'kitIssue.fileMissing',
  params: { file },
});

/** A theme's token file: `undefined` when it is missing, `null` when it is not JSON. */
function readThemeFile(store: KitStore, id: string, file: string): unknown {
  try {
    return store.readJson(id, file);
  } catch (error) {
    if (error instanceof KitvasError) return null;
    throw error;
  }
}

// The stores give the same value object while a file's text is the same (`json-cache.ts`), so what
// is computed from those objects is kept by their identity: an unchanged kit costs no zod and no
// token work, a changed file is a new object and gives a new result. Nothing returned is mutated.
const parsedKits = new WeakMap<object, Kit>();
const flattened = new WeakMap<object, ReturnType<typeof flattenTokens>>();
const laidTokens = new WeakMap<Kit, { input: TokenLayers; laid: LaidTokens }>();

function memoOf<T>(cache: WeakMap<object, T>, raw: unknown, make: () => T): T {
  if (typeof raw !== 'object' || raw === null) return make();
  let value = cache.get(raw);
  if (value === undefined) {
    value = make();
    cache.set(raw, value);
  }
  return value;
}

const sameValues = (a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
};

function layCached(input: TokenLayers): LaidTokens {
  const cached = laidTokens.get(input.kit);
  const known = cached?.input;
  if (
    cached !== undefined &&
    known !== undefined &&
    known.base === input.base &&
    known.baseTokens === input.baseTokens &&
    known.additionsAt === input.additionsAt &&
    sameValues(known.themeFiles, input.themeFiles) &&
    sameValues(known.additions, input.additions)
  ) {
    return cached.laid;
  }
  const laid = layTokens(input);
  laidTokens.set(input.kit, { input, laid });
  return laid;
}

/**
 * True when kitvas writes the kit's own `generated/kit.ts` (a kit of the project's `.kitvas/kits/`
 * with a source other than built-in), additions and all. Any other kit keeps its own entry, and
 * its additions get an entry of their own.
 */
export const ownsGeneratedEntry = (kit: Kit, project: string | undefined): boolean =>
  isProjectKit(kit) && project !== undefined;

/**
 * The kit without its hash, and what the hash is made of: `hashed` comes before a written kit's
 * own files, `hashedLast` after them.
 */
function readParts(store: KitStore, id: string) {
  const files = store.read(id);
  if (!files) throw new KitvasError('KIT_NOT_FOUND', { id });
  const own = memoOf(parsedKits, files.kitJson, () => parseKit(files.kitJson, id));
  const projectKit = isProjectKit(own);

  // The additions first: the kit's rules see them, the source rules only the kit's own imports.
  const stored = store.readAdditions?.(id);
  const added: KitIssue[] = [];
  let kit = own;
  let additions: string[] = [];
  if (stored?.json !== undefined) {
    const parsed = parseAdditions(stored.json);
    if ('at' in parsed) {
      added.push({
        path: 'additions',
        key: 'kitIssue.additionsInvalid',
        params: { kit: id, at: parsed.at },
      });
    } else {
      const merged = mergeAdditions(own, parsed.additions);
      kit = merged.kit;
      additions = merged.additions;
      added.push(...merged.issues);
    }
  }

  const issues = [...kitIssues(kit), ...sourceIssues(own), ...added];
  if (own.id !== id) {
    issues.push({ path: 'id', key: 'kitIssue.idMismatch', params: { id: own.id, folder: id } });
  }
  if (projectKit && own.runtime.entry !== GENERATED_ENTRY) {
    issues.push({
      path: 'runtime.entry',
      key: 'kitIssue.entryNotGenerated',
      params: { entry: own.runtime.entry, expected: GENERATED_ENTRY },
    });
  }
  // A project kit's entry is written by kitvas from the catalog, so it need not exist yet.
  if (!projectKit && !store.exists(id, own.runtime.entry)) {
    issues.push(fileMissing('runtime.entry', own.runtime.entry));
  }
  for (const file of own.runtime.styles.files) {
    if (!store.exists(id, file)) issues.push(fileMissing('runtime.styles.files', file));
  }

  const rawTokens = store.readJson(id, own.tokens.file);
  let baseTokens: FlatToken[] = [];
  if (rawTokens === undefined) {
    issues.push(fileMissing('tokens.file', own.tokens.file));
  } else {
    const flat = memoOf(flattened, rawTokens, () => flattenTokens(rawTokens));
    baseTokens = flat.tokens;
    issues.push(...flat.issues);
  }

  // Kits without a map keep the hash they had before maps existed.
  const hashed: unknown[] = [files.kitJson, rawTokens ?? null];
  let cssVarMap: Record<string, string> = {};
  const mapFile = own.tokens.cssVars?.map;
  if (mapFile !== undefined) {
    const rawMap = store.readJson(id, mapFile);
    hashed.push(rawMap ?? null);
    if (rawMap === undefined) {
      issues.push(fileMissing('tokens.cssVars.map', mapFile));
    } else {
      // The map is the kit's: it names the kit's own tokens only.
      const read = readCssVarMap(rawMap, baseTokens);
      cssVarMap = read.map;
      issues.push(...read.issues);
      // A theme path is read by the project's Tailwind; a kit without it has nothing to read it.
      if (
        own.runtime.styles?.tailwind === undefined &&
        Object.values(read.map).some((value) => themePathOf(value) !== undefined)
      ) {
        issues.push({
          path: 'tokens.cssVars.map',
          key: 'kitIssue.themePathNoTailwind',
          params: {},
        });
      }
    }
  }

  // The themes and the project's tokens (ADR 0083); a broken file of the additions is an issue
  // that names it, and the rest of the kit loads.
  const themeFiles = Object.fromEntries(
    (own.tokens.themes?.list ?? []).flatMap((theme): [string, unknown][] =>
      theme.file === undefined ? [] : [[theme.id, readThemeFile(store, id, theme.file)]],
    ),
  );
  const additionsAt = `.kitvas/${ADDITIONS_DIR}/${id}`;
  const laid = layCached({
    kit: own,
    base: rawTokens,
    baseTokens,
    themeFiles,
    additions: stored?.tokens ?? {},
    additionsAt,
  });
  const ownThemes = new Set((own.tokens.themes?.list ?? []).map((theme) => theme.id));
  const colors = layColors(stored?.colors ?? {}, laid.themes, ownThemes, additionsAt);
  issues.push(...laid.issues, ...colors.issues);

  // The project's additions change the kit its drafts see, and the theme files its sheet; a kit
  // without them keeps its hash. A missing theme file is left out of the JSON.
  const hashedLast: unknown[] = [];
  if (stored?.json !== undefined) hashedLast.push({ additions: stored.json });
  if (Object.keys(themeFiles).length > 0) hashedLast.push({ themes: themeFiles });
  if (stored?.tokens !== undefined) hashedLast.push({ tokens: stored.tokens });
  if (stored?.colors !== undefined) hashedLast.push({ colors: stored.colors });

  const ownEntry = join(files.dir, ...own.runtime.entry.split('/'));
  const entry =
    stored !== undefined && additions.length > 0 && !ownsGeneratedEntry(own, files.project)
      ? join(stored.dir, ...GENERATED_ENTRY.split('/'))
      : ownEntry;

  const read: Omit<LoadedKit, 'hash'> = {
    kit,
    dir: files.dir,
    tokens: laid.tokens,
    issues,
    project: files.project,
    workspace: files.workspace,
    cssVarMap,
    additions,
    additionsDir: stored?.dir,
    entry,
    themes: laid.themes,
    themeTokens: laid.themeTokens,
    projectThemes: laid.themes.list.map(({ id }) => id).filter((id) => !ownThemes.has(id)),
    addedTokens: laid.addedTokens,
    swaps: colors.swaps,
  };
  return { read, hashed, hashedLast };
}

/**
 * Reads a kit and the files it names inside its folder, and merges the project's additions after
 * its own components. Pure of the project: the checks against the project's files and packages are
 * `projectIssues`. It gives no hash and so leaves a written kit's components and originals unread:
 * for a caller that never compares the kit.
 */
export function readKit(store: KitStore, id: string): Omit<LoadedKit, 'hash'> {
  return readParts(store, id).read;
}

/** `readKit` with the kit's hash, taken from the files as they are now. */
export function loadKit(store: KitStore, id: string): LoadedKit {
  const { read, hashed, hashedLast } = readParts(store, id);
  if (isWrittenKit(read.kit)) {
    // The components are the kit's data: editing one makes verify.json stale. Pushed after the
    // tokens and the map, so the kits that have no such folder keep the hash they had.
    // A missing reference image is not checked here: it must not stop builds and drafts. The
    // `look` step of `kit verify` reports it at its example.
    hashed.push(store.readTree?.(id, 'components') ?? {});
    // The originals of a `code` kit are its data too, hashed after the components.
    if (read.kit.source.type === 'code') hashed.push(store.readTree?.(id, 'originals') ?? {});
  }
  hashed.push(...hashedLast);
  const hash = createHash('sha256').update(JSON.stringify(hashed)).digest('hex');
  return { ...read, hash };
}

/** Like loadKit, but a kit with any problem is refused. For callers that build from the kit. */
export function requireKit(store: KitStore, id: string): LoadedKit {
  const loaded = loadKit(store, id);
  const first = loaded.issues[0];
  if (first) throw new KitvasError('KIT_INVALID', { id, detail: first.path });
  return loaded;
}

/** The kit as its own kit.json says, without the project's additions. */
export function ownKit(loaded: LoadedKit): Kit {
  if (loaded.additions.length === 0) return loaded.kit;
  const added = new Set(loaded.additions);
  return {
    ...loaded.kit,
    components: loaded.kit.components.filter((component) => !added.has(component.name)),
  };
}
