// Use case: `kit compile` of an `npm` or `repo` kit, written again from the types of its package or
// folder. The components, helpers and shared style props are the description's; everything else of
// kit.json stays as it is.

import { type Described, type DescribedExample, liftHooks, same } from '../../compile/index.ts';
import { type DeclaredResolve, isRecord, KitvasError, TAILWIND_SHEET } from '../../shared/index.ts';
import { type KitSource, parseKit, parseKitResolve, parseKitSource } from '../domain/contract.ts';
import { describedEntry } from '../domain/described/entry.ts';
import { rootBase } from '../domain/described/root-base.ts';
import { packageOf, usesProjectTailwind } from '../domain/sources.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import type { ReadProjectRoot, RootFacts } from '../ports/project-root.ts';
import type { CompileKitDeps } from './compile-kit.ts';
import { declaredPackages } from './detect.ts';
import { syncGeneratedEntry } from './generated.ts';
import { loadKit } from './load-kit.ts';

/** What the compile took from the project's root file, and what it found no value for. */
export type RootReport = {
  /** The root file read; null when the project has none. */
  file: string | null;
  /** The providers written from the root, by name. */
  providers: string[];
  /** The style imports written from the root. */
  imports: string[];
  /** The Tailwind entry written. */
  tailwind: string | null;
  /** The props of those providers that hold no fixed value, and a Tailwind entry not found. */
  open: string[];
};

export type DescribedReport = {
  source: Extract<KitSource, { type: 'npm' | 'repo' }>;
  components: number;
  /** Only the components with open places. */
  open: { name: string; open: string[] }[];
  helpers: number;
  styleProps: number;
  /** The written kit has no style import, no Tailwind entry and no base. */
  unstyled: boolean;
  /** Custom properties the package's sheets read that no sheet of the kit sets. */
  unset: number;
  skipped: Described['skipped'];
  /** The components kit.json held before this compile that the source no longer holds, in their old order. */
  removed: string[];
  /** Modules of the request that did not resolve. */
  missing: string[];
  root: RootReport;
};

/** An example as kit.json holds it: its hook calls as leading lines. */
export const lifted = (one: DescribedExample): DescribedExample => ({
  ...one,
  code: liftHooks(one.code, one.imports),
});

const NOT_REACT =
  'kitvas reads React sources only: a package with react in its dependencies, or a folder of .js, .jsx, .ts or .tsx modules.';
const NO_USAGE =
  'kit compile --names applies to a package compiled into copies, not to a kit read from types.';

/** The names a package's modules export at run time: the bundler's `exportNames`, as `kit exports` reads them. */
export type RuntimeExports = {
  exportNames(input: {
    workingDir: string;
    modules: string[];
    project: string;
    resolve: DeclaredResolve | undefined;
  }): Promise<{ names: string[]; errors: readonly unknown[] }>;
};

const NOT_AT_RUN_TIME = 'not exported at run time';

const refuse = (detail: string): KitvasError => new KitvasError('KIT_SOURCE_INVALID', { detail });

/**
 * The components of a package's description whose import its run exports, and the others skipped;
 * all of them when the run could not be read, which `kit verify`'s imports step then names.
 */
async function exportedAtRunTime(
  bundler: RuntimeExports,
  project: string,
  resolve: DeclaredResolve | undefined,
  described: Described,
): Promise<Pick<Described, 'components' | 'skipped'>> {
  const { components, skipped } = described;
  const read = await bundler.exportNames({
    workingDir: project,
    modules: [...new Set(components.map((one) => one.import.from))],
    project,
    resolve,
  });
  if (read.errors.length > 0) return { components, skipped };
  const names = new Set(read.names);
  return {
    components: components.filter((one) => names.has(one.import.name)),
    skipped: [
      ...skipped,
      ...components
        .filter((one) => !names.has(one.import.name))
        .map((one) => ({ name: one.name, why: NOT_AT_RUN_TIME })),
    ],
  };
}

/** A JSON value as a record; `{}` for anything else. */
export const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

const SOURCES = 'src';
const FILES_MAX = 20_000;

/**
 * The project's style files Tailwind builds: the root's own imports, or, with no root, the `.css`
 * files under `src/`. Project paths. For a package, only a sheet that names it in an `@import`,
 * `@plugin`, `@source` or `@config`.
 */
function tailwindSheets(
  disk: ProjectSetup,
  facts: RootFacts | undefined,
  pkg: string | undefined,
): string[] {
  const decoder = new TextDecoder();
  const names =
    pkg === undefined
      ? undefined
      : new RegExp(
          `@(?:import|plugin|source|config)\\s+["'][^"']*${pkg.replace(/[.*+?^${}()|[\]\\]/g, (char) => `\\${char}`)}`,
        );
  const builds = (path: string): boolean => {
    const bytes = disk.readBytes(path);
    if (bytes === undefined) return false;
    const text = decoder.decode(bytes);
    return TAILWIND_SHEET.test(text) && (names === undefined || names.test(text));
  };
  const candidates =
    facts?.styles ??
    disk
      .walk(SOURCES, { skip: ['node_modules', '.*'], cap: FILES_MAX })
      .filter((path) => path.endsWith('.css'))
      .map((path) => `${SOURCES}/${path}`);
  return candidates.filter(builds);
}

/**
 * Writes kit.json of the `npm` or `repo` kit `id` from the description of its source; undefined for
 * a kit of another source. A package's component its run does not export is skipped. KIT_NOT_FOUND;
 * USAGE with `names`; KIT_SOURCE_INVALID for a source no front end reads and for one that gave no
 * component, before anything is written.
 */
export async function compileDescribedKit(
  deps: Pick<CompileKitDeps, 'kits' | 'kitWriter' | 'compiler'> & {
    bundler: RuntimeExports;
    root: ReadProjectRoot;
    projectFiles(project: string): ProjectSetup;
  },
  id: string,
  names: string[] | undefined,
): Promise<{ report: DescribedReport; described: Described } | undefined> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const source = parseKitSource(files.kitJson, id);
  const { project, workspace } = files;
  if (project === undefined || workspace === undefined) return undefined;
  if (source.type !== 'npm' && source.type !== 'repo') return undefined;
  if (names !== undefined) throw new KitvasError('USAGE', { detail: NO_USAGE });

  const resolve = parseKitResolve(files.kitJson);
  const disk = deps.projectFiles(project);
  // The packages that may give an npm source the theme sheet its own sheets lack.
  const neighbours =
    source.type === 'npm'
      ? [
          ...new Set([...disk.packageDependencies(source.package), ...declaredPackages(disk)]),
        ].filter((name) => name !== source.package)
      : [];
  const read = await deps.compiler.describe(
    project,
    source.type === 'npm'
      ? { type: 'npm', package: source.package }
      : { type: 'repo', path: source.path },
    resolve,
    neighbours,
    workspace,
  );
  if (read === undefined) throw refuse(NOT_REACT);
  // A package's types may declare a component its code never exports: its import would fail.
  const described =
    source.type === 'npm'
      ? { ...read, ...(await exportedAtRunTime(deps.bundler, project, resolve, read)) }
      : read;
  const { missing } = described;
  if (described.components.length === 0) {
    throw refuse(
      missing.length > 0
        ? `none of its components could be read, because these modules did not resolve: ${missing.join(', ')}.`
        : 'no module of the source exports a component.',
    );
  }

  const raw = recordOf(files.kitJson);
  const runtime = recordOf(raw.runtime);
  const styles = recordOf(runtime.styles);
  const kept = Array.isArray(styles.imports) ? styles.imports : [];
  // A provider equal to a candidate as the compiler offers it is the trial's pick, not the kit's own.
  const own = (Array.isArray(runtime.providers) ? runtime.providers : []).filter(
    (one) => !described.providers.some((candidate) => same(one, candidate)),
  );
  const packages = Array.isArray(runtime.packages)
    ? runtime.packages
        .map((one) => recordOf(one).name)
        .filter((name): name is string => typeof name === 'string')
    : [];
  // The root gives only what the kit does not hold yet.
  const facts = await deps.root(project, workspace);
  const tailwindStyled =
    styles.tailwind === undefined &&
    usesProjectTailwind(source, (name) => disk.packageDependencies(name));
  const base = rootBase({
    facts: facts && {
      ...facts,
      elements: own.length === 0 ? facts.elements : [],
      styles: kept.length === 0 ? facts.styles : [],
    },
    source,
    packages: [...packages, ...declaredPackages(disk)],
    tailwind: tailwindStyled
      ? tailwindSheets(disk, facts, source.type === 'npm' ? source.package : undefined)
      : undefined,
  });
  const rawSource = recordOf(raw.source);
  const before = Array.isArray(raw.components)
    ? raw.components.map((one) => recordOf(one).name)
    : [];
  const components = described.components.map((one) =>
    describedEntry({ ...one, example: one.example && lifted(one.example) }),
  );
  const imports = kept.length === 0 ? [...new Set([...base.imports, ...described.styles])] : kept;
  // A sheet or a helper of a package the kit does not list yet brings that package, as installed;
  // a project path's first folder is no installed package, and the kit's own package is its source.
  const listed = new Set(packages);
  const ownPackage = source.type === 'npm' ? source.package : undefined;
  const added = [
    ...new Set([
      ...described.styles.filter((one) => imports.includes(one)).map(packageOf),
      ...described.helpers
        .map((helper) => packageOf(helper.import.from))
        .filter((name) => name !== ownPackage),
    ]),
  ].flatMap((name) => {
    const version = listed.has(name) ? undefined : disk.packageVersion(name);
    return version === undefined ? [] : [{ name, version }];
  });
  const next = {
    ...raw,
    source:
      described.source.type === 'npm'
        ? { ...rawSource, version: described.source.version }
        : rawSource,
    runtime: {
      ...runtime,
      ...(added.length === 0
        ? {}
        : { packages: [...(Array.isArray(runtime.packages) ? runtime.packages : []), ...added] }),
      providers: base.providers.length === 0 ? own : base.providers,
      styles: {
        ...styles,
        imports,
        ...(base.tailwind === undefined ? {} : { tailwind: base.tailwind }),
      },
    },
    helpers: described.helpers,
    styleProps: described.styleProps,
    components,
  };
  parseKit(next, id);

  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (deps.kitWriter.readText(id, 'kit.json') !== text)
    deps.kitWriter.writeText(id, 'kit.json', text);
  syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));

  const now = new Set(components.map((one) => one.name));
  const report: DescribedReport = {
    unstyled:
      imports.length === 0 &&
      styles.tailwind === undefined &&
      base.tailwind === undefined &&
      recordOf(raw.tokens).cssVars === undefined,
    unset: described.unset,
    source: described.source.type === 'npm' ? described.source : source,
    components: components.length,
    open: described.components
      .filter((one) => one.open.length > 0)
      .map((one) => ({ name: one.name, open: one.open })),
    helpers: described.helpers.length,
    styleProps: described.styleProps.length,
    skipped: described.skipped,
    removed: before.filter((name): name is string => typeof name === 'string' && !now.has(name)),
    missing,
    root: {
      file: facts?.file ?? null,
      providers: base.providers.map((one) => one.import.name),
      imports: base.imports,
      tailwind: base.tailwind?.entry ?? null,
      open: base.open,
    },
  };
  // The trial goes on with the description as written.
  return { report, described };
}
