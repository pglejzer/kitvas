// Use case: `kit compile`, a package `code` kit written again from its package (ADR 0112). The
// files a run changes are written, a behaviour or values file an agent filled is kept, and kit.json
// gets the compiled entries and sheets beside the base tailor's own.

import { relative } from 'node:path';
import { type Compiled, type Drawn, type IrState, SKELETON } from '../../compile/index.ts';
import { isRecord, KitvasError } from '../../shared/index.ts';
import {
  compiledEntry,
  type Failed,
  fileOwner,
  isPublic,
  type KitCompiled,
  memberNames,
  styleLists,
  valueCounts,
} from '../domain/compiled-entry.ts';
import { exampleKey, parseKit, parseKitSource } from '../domain/contract.ts';
import { openGaps } from '../domain/fragments.ts';
import {
  drawnOf,
  PACKAGE_SHEET,
  PACKAGE_STYLES,
  parseReference,
  REFERENCE_FILE,
  type ReferenceRecord,
  requestOf,
  withReference,
} from '../domain/reference.ts';
import { carriedPackages, withPackages } from '../domain/sources.ts';
import type { KitCompiler } from '../ports/kit-compiler.ts';
import type { KitFiles, KitStore } from '../ports/kit-store.ts';
import type { KitWriter } from '../ports/kit-writer.ts';
import type { PackageReference, ReferenceRun } from '../ports/package-reference.ts';
import { syncGeneratedEntry } from './generated.ts';
import { loadKit } from './load-kit.ts';
import { type BaseFiles, PAGE, writtenBase } from './new-base.ts';
import { projectProviderCalls, type SourceFiles } from './project-calls.ts';

export type CompileKitDeps = {
  kits: KitStore;
  kitWriter: KitWriter;
  compiler: KitCompiler;
  /** The package's own render; without it the run did not happen. */
  reference?: PackageReference | undefined;
};

/**
 * What `compileKit` needs besides: the project's own files, read for its calls of the package's
 * provider functions.
 */
export type CompileWriteDeps = CompileKitDeps & { projectFiles(project: string): SourceFiles };

/** What the package's own render gave this compile, for people. */
export type ReferenceReport =
  | { state: 'ran'; drawn: number; refused: { key: string; why: string }[] }
  | { state: 'kept'; why: string; drawn: number }
  | { state: 'not-run'; why: string };

export type CompileReport = {
  package: string;
  version: string;
  /** The components the package offers, by state. */
  counts: { done: number; behaviour: number; look: number; notCompiled: number };
  /** The mean compiled share of the components with an entry. */
  share: number;
  /** The components `counts` counts, one by one, in the compiler's order. */
  components: { name: string; state: IrState; share: number; entry: boolean }[];
  /** Kit paths written this run. */
  changed: string[];
  /** Kit paths removed this run, sorted: what the compile no longer gives. */
  removed: string[];
  notCompiled: { name: string; why: string }[];
  failed: Failed[];
  skipped: { name: string; why: string }[];
  /** Examples the cap left out, by component. */
  leftOut: { name: string; titles: string[] }[];
  /**
   * The components the package offers that draw only when opened and that nothing opens: their
   * parts are drawn where they stand.
   */
  inPlace: string[];
  reference: ReferenceReport;
  /**
   * The components the package offers whose copy now holds a fact of its own render, apart from
   * `counts`: of those written, a file the pass with its drawing changed that the kit took.
   */
  measured: number;
};

/** The run with no `reference` dep: kitvas has no browser to start the package in. */
export const NO_BROWSER: ReferenceRun = { state: 'not-run', why: 'no browser' };

const ONLY_PACKAGE = 'kitvas compiles the kit of an installed package only.';
const NO_FRONT_END =
  'kitvas compiles Angular and Vue packages so far. A folder of your project still works: code:<folder>.';

const refuse = (detail: string): KitvasError => new KitvasError('KIT_SOURCE_INVALID', { detail });

const COUNTED = {
  done: 'done',
  behaviour: 'behaviour',
  look: 'look',
  'not-compiled': 'notCompiled',
} as const;

/** A behaviour file still as the compiler left it: no agent has written its members. */
export const isSkeleton = (text: string): boolean => text.startsWith(SKELETON);

/**
 * A package `code` kit of the project, compiled in memory; `drawn` what the package drew of each
 * example, for a compile after a run. KIT_NOT_FOUND, KIT_SOURCE_INVALID.
 */
export async function compilePackageKit(
  deps: CompileKitDeps,
  id: string,
  drawn?: (component: string, index: number) => Drawn | undefined,
): Promise<{ files: KitFiles; project: string; compiled: KitCompiled }> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const source = parseKitSource(files.kitJson, id);
  const { project } = files;
  if (project === undefined || source.type !== 'code' || source.package === undefined) {
    throw refuse(ONLY_PACKAGE);
  }
  const values = (name: string): string | undefined =>
    deps.kitWriter.readText(id, `components/${name}.values.json`);
  const compiled = await compileInstalled(deps.compiler, project, source.package, values, drawn);
  return { files, project, compiled };
}

/** The compiler's answer for an installed package; KIT_SOURCE_INVALID when no front end reads it. */
export async function compileInstalled(
  compiler: KitCompiler,
  project: string,
  pkg: string,
  values: (name: string) => string | undefined,
  drawn?: (component: string, index: number) => Drawn | undefined,
): Promise<KitCompiled> {
  const compiled = await compiler.compile(project, pkg, values, drawn);
  if (compiled === undefined) throw refuse(NO_FRONT_END);
  return compiled;
}

/** The kit folder as a path from the project's root: `.kitvas/kits/<id>`. */
export const kitFolderOf = (files: KitFiles, project: string): string =>
  relative(project, files.dir).replaceAll('\\', '/');

/** `names` and every component they draw, however far down. */
function withUses(compiled: Compiled, names: readonly string[]): Set<string> {
  const byName = new Map(compiled.components.map((one) => [one.name, one]));
  const chosen = new Set<string>();
  const stack = [...names];
  for (let name = stack.pop(); name !== undefined; name = stack.pop()) {
    if (chosen.has(name)) continue;
    chosen.add(name);
    stack.push(...(byName.get(name)?.uses ?? []));
  }
  return chosen;
}

/**
 * An agent's file is kept: a behaviour file without the skeleton's line, or with it and the
 * members the fresh skeleton names (written in part); values not all fill markers.
 */
function filled(path: string, text: string, fresh: string): boolean {
  if (path.endsWith('.behaviour.ts')) {
    return !isSkeleton(text) || memberNames(text).join() === memberNames(fresh).join();
  }
  if (!path.endsWith('.values.json')) return false;
  const counts = valueCounts(text);
  return counts === undefined || counts.open < counts.members;
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

/** The first line of a view the compiler wrote: a view without it is the person's or an agent's. */
export const COMPILED_LINE = '// Compiled from';

/** KIT_COMPONENT_NOT_FOUND for the first of `names` that is none of `all`. */
export function assertNames(all: { name: string }[], id: string, names: readonly string[]): void {
  const known = new Set(all.map((one) => one.name));
  const name = names.find((each) => !known.has(each));
  if (name !== undefined) throw new KitvasError('KIT_COMPONENT_NOT_FOUND', { id, name });
}

/**
 * The kit files a whole compile no longer gives: all files of a compiled entry the package no
 * longer offers, and the originals of a compiled component that it no longer gives. A component
 * is compiled when its view starts with the compiled line; the rest is never touched.
 */
function staleFiles(
  deps: CompileKitDeps,
  id: string,
  raw: Record<string, unknown>,
  compiled: KitCompiled,
  fresh: ReadonlySet<string>,
): { files: string[]; gone: Set<string> } {
  const given = new Set(compiled.files.map((file) => file.path));
  const isCompiled = (name: string): boolean =>
    deps.kitWriter.readText(id, `components/${name}.tsx`)?.startsWith(COMPILED_LINE) === true;
  const existing = Array.isArray(raw.components) ? raw.components : [];
  const gone = new Set(
    existing.flatMap((entry) => {
      const name = isRecord(entry) ? entry.name : undefined;
      return typeof name === 'string' && !fresh.has(name) && isCompiled(name) ? [name] : [];
    }),
  );
  const tree = {
    ...deps.kits.readTree?.(id, 'components'),
    ...deps.kits.readTree?.(id, 'originals'),
  };
  const files = Object.keys(tree).filter((path) => {
    const owner = fileOwner(path);
    if (owner === undefined) return false;
    if (gone.has(owner)) return true;
    if (given.has(path) || !isCompiled(owner)) return false;
    if (path.startsWith('originals/')) return true;
    // A behaviour or a values file no agent filled is the compiler's own, as an original is.
    const skeleton = path.endsWith('.behaviour.ts') || path.endsWith('.values.json');
    return skeleton && !filled(path, deps.kitWriter.readText(id, path) ?? '', '');
  });
  return { files, gone };
}

/** `list` with `path` when the kit `has` it, where it stood or else last, and without it when not. */
const listed = (list: string[], path: string, has: boolean): string[] =>
  has ? (list.includes(path) ? list : [...list, path]) : list.filter((each) => each !== path);

/**
 * kit.json with the compiled entries and sheets; the base tailor's own entries keep their place.
 * `gone` entries are dropped, and `source.version` moves only for a whole compile. `own` is what
 * the package's run gave the kit's styles: whether its code wrote sheets of its own, listed before
 * the compiled ones, and the base of its theme with its page sheet, for a kit that had none.
 */
function nextKitJson(
  raw: Record<string, unknown>,
  compiled: Compiled,
  entries: { name: string }[],
  kitFolder: string,
  whole: { gone: ReadonlySet<string> } | undefined,
  own: { written: boolean; base: BaseFiles | undefined; found: { name: string }[] },
): Record<string, unknown> {
  const fresh = new Map(entries.map((entry) => [entry.name, entry]));
  const nameOf = (entry: unknown): unknown => (isRecord(entry) ? entry.name : undefined);
  const existing = (Array.isArray(raw.components) ? raw.components : []).filter(
    (entry) => !whole?.gone.has(String(nameOf(entry))),
  );
  const kept = existing.map((entry) => {
    const name = nameOf(entry);
    return typeof name === 'string' ? (fresh.get(name) ?? entry) : entry;
  });
  const had = new Set(existing.map(nameOf));
  const source = recordOf(raw.source);
  const runtime = recordOf(raw.runtime);
  const styles = recordOf(runtime.styles);
  const withOwn = (list: string[], folder: string): string[] => {
    const sheets = listed(list, `${folder}${PACKAGE_STYLES}`, own.written);
    return own.base === undefined ? sheets : listed(sheets, `${folder}${PAGE}`, true);
  };
  const lists = styleLists(
    {
      files: withOwn(strings(styles.files), ''),
      styles: withOwn(strings(source.styles), `${kitFolder}/`),
    },
    compiled.sheets,
    kitFolder,
  );
  const tokens =
    own.base === undefined
      ? {}
      : { tokens: { ...recordOf(raw.tokens), cssVars: own.base.cssVars } };
  const components = [...kept, ...entries.filter((entry) => !had.has(entry.name))];
  return {
    ...raw,
    ...tokens,
    source: {
      ...source,
      ...(whole === undefined ? {} : { version: compiled.source.version }),
      styles: lists.styles,
    },
    runtime: {
      ...runtime,
      packages: withPackages(runtime.packages, own.found),
      styles: { ...styles, files: lists.files },
    },
    components,
    ...('gaps' in raw ? { gaps: openGaps(raw.gaps, components) } : {}),
  };
}

/** What the run gave, counted from its record: the whole run, also for a compile with names. */
export function referenceReport(run: ReferenceRun, record?: ReferenceRecord): ReferenceReport {
  const entries = Object.entries(record?.examples ?? {});
  const drawn = entries.filter(([, entry]) => entry.by === 'package').length;
  if (run.state === 'ran') {
    const refused = entries.flatMap(([key, entry]) =>
      entry.by === 'compiler' ? [{ key, why: entry.why }] : [],
    );
    return { state: 'ran', drawn, refused };
  }
  return record === undefined
    ? { state: 'not-run', why: run.why }
    : { state: 'kept', why: run.why, drawn };
}

/**
 * The record a compile with names writes: the chosen components' entries from this run, every
 * other one as the kit's record has it, in the kit's order; undefined when none is left.
 */
export function namedRecord(
  compiled: Pick<KitCompiled, 'source'> & { components: { name: string; examples: unknown[] }[] },
  chosen: { has(name: string): boolean },
  fresh: ReferenceRecord | undefined,
  kit: ReferenceRecord | undefined,
): ReferenceRecord | undefined {
  const examples: ReferenceRecord['examples'] = {};
  for (const one of compiled.components) {
    for (const index of one.examples.keys()) {
      const key = exampleKey(one.name, index);
      const entry = (chosen.has(one.name) ? fresh : kit)?.examples[key];
      if (entry !== undefined) examples[key] = entry;
    }
  }
  if (Object.keys(examples).length === 0) return undefined;
  const { package: name, version } = compiled.source;
  return { source: { package: name, version }, examples };
}

function report(
  compiled: KitCompiled,
  kitFolder: string,
  files: { changed: string[]; removed: string[]; took: Set<string> },
  reference: ReferenceReport,
): CompileReport {
  const offered = compiled.components.filter(isPublic);
  const counts = { done: 0, behaviour: 0, look: 0, notCompiled: 0 };
  for (const one of offered) counts[COUNTED[one.state]] += 1;
  const components = offered.map((one) => ({
    name: one.name,
    state: one.state,
    share: one.share,
    entry: compiledEntry(compiled, one, kitFolder) !== undefined,
  }));
  const withEntry = components.filter((one) => one.entry);
  const total = withEntry.reduce((sum, one) => sum + one.share, 0);
  return {
    package: compiled.source.package,
    version: compiled.source.version,
    counts,
    share: withEntry.length === 0 ? 0 : total / withEntry.length,
    components,
    changed: files.changed,
    removed: files.removed.sort(),
    notCompiled: offered
      .filter((one) => one.state === 'not-compiled')
      .map((one) => ({ name: one.name, why: one.why ?? '' })),
    failed: compiled.failed,
    skipped: compiled.skipped,
    leftOut: offered
      .filter((one) => one.leftOut.length > 0)
      .map((one) => ({ name: one.name, titles: one.leftOut })),
    inPlace: offered.filter((one) => one.inPlace === true).map((one) => one.name),
    reference,
    measured: offered.filter((one) => files.took.has(one.name)).length,
  };
}

/**
 * Compiles the installed package of kit `id` and writes its files and kit.json, each only when its
 * text changed; when the package's own render drew a component whole, the answer of a second
 * pass with what it drew is written. With `names`, only those components and the ones they draw
 * are written; the answer still counts the whole package. KIT_NOT_FOUND; KIT_SOURCE_INVALID for a
 * kit that is no package `code` kit, and for a package no front end reads, before anything is
 * written.
 */
export async function compileKit(
  deps: CompileWriteDeps,
  id: string,
  names?: readonly string[],
): Promise<CompileReport> {
  const { files, project, compiled: fresh } = await compilePackageKit(deps, id);
  if (names !== undefined) assertNames([...fresh.components, ...fresh.failed], id, names);
  const raw = recordOf(files.kitJson);
  const kitFolder = kitFolderOf(files, project);
  const styles = strings(recordOf(raw.source).styles);
  const disk = deps.projectFiles(project);
  const calls = projectProviderCalls(disk, project, fresh.source.package);
  // Always every example, in the kit's order, so generated ids stay the same between runs.
  const runOn = (sheets: string[]): Promise<ReferenceRun> =>
    deps.reference === undefined
      ? Promise.resolve(NO_BROWSER)
      : deps.reference.run(requestOf(fresh, project, sheets, calls));
  const once = await runOn(styles);
  // A kit with no theme of its own takes the one the package's code wrote into the page.
  const themed = once.state !== 'ran' || recordOf(raw.tokens).cssVars !== undefined;
  const base = themed ? undefined : writtenBase(once.written);
  const changed: string[] = [];
  for (const file of base?.files ?? []) {
    if (deps.kitWriter.readText(id, file.path) === file.text) continue;
    deps.kitWriter.writeText(id, file.path, file.text);
    changed.push(file.path);
  }
  // Then the package draws its originals again on the page that theme gives the kit, where the
  // judge and the copies stand.
  const run = base === undefined ? once : await runOn([...styles, `${kitFolder}/${PAGE}`]);
  const kitRecord = parseReference(deps.kitWriter.readText(id, REFERENCE_FILE));
  const read = (path: string): string | undefined => deps.kitWriter.readText(id, path);
  const kit = { record: kitRecord, read };
  const first = withReference(fresh, run, kit);
  // The package drew a component whole: the compiler reads its facts at rest in a second pass,
  // from what the kit now holds of the run. The run is not asked again.
  const drawn = drawnOf(first.compiled, first.record);
  const referenced =
    drawn === undefined
      ? first
      : withReference((await compilePackageKit(deps, id, drawn)).compiled, run, kit);
  const { compiled } = referenced;
  const all = new Set(compiled.components.map((one) => one.name));
  const chosen = names === undefined ? all : withUses(compiled, names);

  const entries = compiled.components.flatMap((one) => {
    const entry = chosen.has(one.name) ? compiledEntry(compiled, one, kitFolder) : undefined;
    return entry === undefined ? [] : [entry];
  });
  const stale =
    names === undefined
      ? staleFiles(deps, id, raw, compiled, new Set(entries.map((entry) => entry.name)))
      : undefined;
  const record =
    names === undefined
      ? referenced.record
      : namedRecord(compiled, chosen, referenced.record, kitRecord);
  // With nothing of the package's kept, the sheets its code wrote leave with its record.
  const ownSheet = record === undefined ? undefined : referenced.written;
  const found = carriedPackages(compiled.files, (name) => disk.packageVersion(name));
  const own = { written: ownSheet !== undefined, base, found };
  const next = nextKitJson(raw, compiled, entries, kitFolder, stale, own);
  // A kit with no component is no kit yet (the contract wants one): its entry waits for the first.
  const hasComponents = Array.isArray(next.components) && next.components.length > 0;
  // The contract refuses before a file is written, so a refused kit.json leaves nothing behind.
  if (hasComponents) parseKit(next, id);
  const removed = [...(stale?.files ?? [])];
  for (const path of removed) deps.kitWriter.remove(id, path);

  const took = new Set<string>();
  const unmeasured = new Map(first.compiled.files.map((file) => [file.path, file.text]));
  for (const file of compiled.files) {
    const owner = fileOwner(file.path);
    if (owner !== undefined && all.has(owner) && !chosen.has(owner)) continue;
    const current = deps.kitWriter.readText(id, file.path);
    // A behaviour skeleton as the first pass writes it is the compiler's own too: one written
    // before a run gave facts takes them. A measured skeleton whose facts change in a later
    // release is kept, as any skeleton with the members the fresh one names is.
    const firstPass = file.path.endsWith('.behaviour.ts') && current === unmeasured.get(file.path);
    const keep = current !== undefined && !firstPass && filled(file.path, current, file.text);
    if (owner !== undefined && !keep && file.text !== unmeasured.get(file.path)) took.add(owner);
    if (current === file.text || keep) continue;
    deps.kitWriter.writeText(id, file.path, file.text);
    changed.push(file.path);
  }

  // Nothing of the package's is kept: its record and sheet are the compile's own and leave. The
  // sheet of what its code wrote leaves whenever a run gave none.
  const leaving = [
    ...(record === undefined ? [REFERENCE_FILE, PACKAGE_SHEET] : []),
    ...(ownSheet === undefined ? [PACKAGE_STYLES] : []),
  ];
  for (const path of leaving) {
    if (read(path) === undefined) continue;
    deps.kitWriter.remove(id, path);
    removed.push(path);
  }
  const { sheet } = referenced;
  const kept = [
    ...(record === undefined
      ? []
      : [{ path: REFERENCE_FILE, text: `${JSON.stringify(record, null, 2)}\n` }]),
    ...(record === undefined || sheet === undefined ? [] : [{ path: PACKAGE_SHEET, text: sheet }]),
    ...(ownSheet === undefined ? [] : [{ path: PACKAGE_STYLES, text: ownSheet }]),
  ];
  for (const file of kept) {
    if (read(file.path) === file.text) continue;
    deps.kitWriter.writeText(id, file.path, file.text);
    changed.push(file.path);
  }

  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (deps.kitWriter.readText(id, 'kit.json') !== text)
    deps.kitWriter.writeText(id, 'kit.json', text);
  if (hasComponents) {
    syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
  }
  const written = { changed, removed, took };
  return report(compiled, kitFolder, written, referenceReport(run, referenced.record));
}
