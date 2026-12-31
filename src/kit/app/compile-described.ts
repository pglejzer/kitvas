// Use case: `kit compile` of an `npm` or `repo` kit, written again from the types of its package or
// folder. The components, helpers and shared style props are the description's, except what a
// component of kit.json holds at a place the description leaves open and its `a11y`; everything
// else of kit.json stays as it is. With names only the entries of their families are written again.

import {
  type Described,
  type DescribedExample,
  familyOf,
  liftHooks,
  same,
} from '../../compile/index.ts';
import { type DeclaredResolve, isRecord, KitvasError, TAILWIND_SHEET } from '../../shared/index.ts';
import { type KitSource, parseKit, parseKitResolve, parseKitSource } from '../domain/contract.ts';
import { describedEntry, filledPlaces } from '../domain/described/entry.ts';
import { type RootAround, rootAround, rootBase } from '../domain/described/root-base.ts';
import { openGaps } from '../domain/fragments.ts';
import { packageOf, usesProjectTailwind } from '../domain/sources.ts';
import type { KitFiles } from '../ports/kit-store.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import type { ReadProjectRoot, RootFacts } from '../ports/project-root.ts';
import { assertNames, type CompileKitDeps } from './compile-kit.ts';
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
  /** Only the components with open places; with names, of those that take part. */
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

/** What a compile with names writes again. */
export type Named = {
  /** The components that take part: the named ones and the other members of their families. */
  taking: ReadonlySet<string>;
  /** The entries kit.json held of those components before this compile, by name. */
  held: ReadonlyMap<string, unknown>;
};

/** What a compile from types wrote, for the trial of its examples. */
export type Written = {
  report: DescribedReport;
  described: Described;
  named: Named | undefined;
  /** The root's providers the trial may put around the examples; none when the kit has its own. */
  around: RootAround[];
};

/** The open places once the trial ended: a category its drawing named (`categorised`) is no longer open. */
export const openAfter = (
  open: DescribedReport['open'],
  categorised: readonly string[],
): DescribedReport['open'] =>
  open
    .map((one) => ({
      name: one.name,
      open: categorised.includes(one.name)
        ? one.open.filter((place) => place !== 'category')
        : one.open,
    }))
    .filter((one) => one.open.length > 0);

/** An example as kit.json holds it: its hook calls as leading lines. */
export const lifted = (one: DescribedExample): DescribedExample => ({
  ...one,
  code: liftHooks(one.code, one.imports),
});

const NOT_REACT =
  'kitvas reads React sources only: a package with react in its dependencies, or a folder of .js, .jsx, .ts or .tsx modules.';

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

/** What takes part in a compile with `names`, and what kit.json `held` of it. */
function namedOf(
  { components }: Described,
  names: string[],
  held: ReadonlyMap<string, unknown>,
): Named {
  const all = components.map((one) => one.name);
  const families = new Set(names.map((name) => familyOf(name, all)));
  const taking = new Set(all.filter((name) => families.has(familyOf(name, all))));
  return { taking, held: new Map([...held].filter(([name]) => taking.has(name))) };
}

/**
 * Writes kit.json of the `npm` or `repo` kit `id` from the description of its source; undefined for
 * a kit of another source. A package's component its run does not export is skipped. With `names`
 * the source is still read whole, and only the entries of the named components' families are
 * written, one the kit lacks last. KIT_NOT_FOUND; KIT_SOURCE_INVALID for a source no front end reads
 * and for one that gave no component, KIT_COMPONENT_NOT_FOUND for a name it gave none of, before
 * anything is written.
 */
export async function compileDescribedKit(
  deps: Pick<CompileKitDeps, 'kits' | 'kitWriter' | 'compiler'> & {
    bundler: RuntimeExports;
    root: ReadProjectRoot;
    projectFiles(project: string): ProjectSetup;
  },
  id: string,
  names: string[] | undefined,
): Promise<Written | undefined> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const source = parseKitSource(files.kitJson, id);
  const { project, workspace } = files;
  if (project === undefined || workspace === undefined) return undefined;
  if (source.type !== 'npm' && source.type !== 'repo') return undefined;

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
  return writeDescribed(deps, { ...files, project, workspace }, source, described, names);
}

/**
 * Writes kit.json of a kit from the description of its source, as `compileDescribedKit` says;
 * `persons` names the entries the description does not hold that stay after its own, as a person
 * or an agent wrote them.
 */
export async function writeDescribed(
  deps: Pick<CompileKitDeps, 'kits' | 'kitWriter'> & {
    root: ReadProjectRoot;
    projectFiles(project: string): ProjectSetup;
  },
  files: KitFiles & { project: string; workspace: string },
  source: DescribedReport['source'],
  described: Described,
  names: string[] | undefined,
  persons: ReadonlySet<string> = new Set(),
): Promise<Written> {
  const { id, project, workspace } = files;
  const disk = deps.projectFiles(project);
  const { missing } = described;
  if (described.components.length === 0) {
    throw refuse(
      missing.length > 0
        ? `none of its components could be read, because these modules did not resolve: ${missing.join(', ')}.`
        : 'no module of the source exports a component.',
    );
  }
  if (names !== undefined) assertNames(described.components, id, names);

  const raw = recordOf(files.kitJson);
  const entries: unknown[] = Array.isArray(raw.components) ? raw.components : [];
  const held = new Map(entries.map((one) => [String(recordOf(one).name), one]));
  const named = names && namedOf(described, names, held);
  const runtime = recordOf(raw.runtime);
  const styles = recordOf(runtime.styles);
  const kept = Array.isArray(styles.imports) ? styles.imports : [];
  const packages = Array.isArray(runtime.packages)
    ? runtime.packages
        .map((one) => recordOf(one).name)
        .filter((name): name is string => typeof name === 'string')
    : [];
  // The root gives only what the kit does not hold yet, and nothing with names.
  const facts = named === undefined ? await deps.root(project, workspace, 'react') : undefined;
  const known = [...packages, ...declaredPackages(disk)];
  // A provider equal to a candidate as the compiler offers it is the trial's pick, not the kit's
  // own; so is one as the root holds it, while every one the kit holds is.
  const unpicked = (Array.isArray(runtime.providers) ? runtime.providers : []).filter(
    (one) => !described.providers.some((candidate) => same(one, candidate)),
  );
  const rooted = rootAround({ facts, source, packages: known });
  const own = unpicked.every((one) => rooted.some(({ provider }) => same(one, provider)))
    ? []
    : unpicked;
  const tailwindStyled =
    named === undefined &&
    styles.tailwind === undefined &&
    usesProjectTailwind(source, (name) => disk.packageDependencies(name));
  const base = rootBase({
    facts: facts && {
      ...facts,
      elements: own.length === 0 ? facts.elements : [],
      styles: kept.length === 0 ? facts.styles : [],
    },
    source,
    packages: known,
    // On every page of the project's own components; a package knows nothing of them.
    own:
      source.type === 'repo'
        ? (facts?.styles ?? []).filter((path) => disk.readBytes(path) !== undefined)
        : [],
    tailwind: tailwindStyled
      ? tailwindSheets(disk, facts, source.type === 'npm' ? source.package : undefined)
      : undefined,
  });
  const rawSource = recordOf(raw.source);
  const taking =
    named === undefined
      ? described.components
      : described.components.filter((one) => named.taking.has(one.name));
  const fresh = taking.map((one) =>
    describedEntry({ ...one, example: one.example && lifted(one.example) }, held.get(one.name)),
  );
  const components: unknown[] =
    named === undefined
      ? [...fresh, ...entries.filter((one) => persons.has(String(recordOf(one).name)))]
      : [
          ...entries.map((one) => fresh.find((each) => each.name === recordOf(one).name) ?? one),
          ...fresh.filter((one) => !held.has(one.name)),
        ];
  const imports =
    named === undefined && kept.length === 0
      ? [...new Set([...base.imports, ...described.styles])]
      : kept;
  // The package the components run, and one a sheet, a helper or a passed-on component is of, is
  // listed as installed; a project path's first folder is no installed package.
  const listed = new Set(packages);
  const added = [
    ...new Set([
      ...(source.type === 'npm' ? [source.package] : []),
      ...[...base.imports, ...described.styles]
        .filter((one) => imports.includes(one))
        .map(packageOf),
      ...described.helpers.map((helper) => packageOf(helper.import.from)),
      // The package a component is passed on from: the trial may offer one of its components.
      ...described.components.flatMap((one) => (one.outer ?? []).map((held) => held.import.from)),
    ]),
  ].flatMap((name) => {
    const version = listed.has(name) ? undefined : disk.packageVersion(name);
    return version === undefined ? [] : [{ name, version }];
  });
  const whole = {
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
  };
  const next = {
    ...raw,
    ...(named === undefined ? whole : {}),
    components,
    ...('gaps' in raw ? { gaps: openGaps(raw.gaps, components) } : {}),
  };
  parseKit(next, id);

  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (deps.kitWriter.readText(id, 'kit.json') !== text)
    deps.kitWriter.writeText(id, 'kit.json', text);
  syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));

  const now = new Set(components.map((one) => recordOf(one).name));
  const report: DescribedReport = {
    unstyled:
      imports.length === 0 &&
      styles.tailwind === undefined &&
      base.tailwind === undefined &&
      recordOf(raw.tokens).cssVars === undefined,
    unset: described.unset,
    source: described.source.type === 'npm' ? described.source : source,
    components: described.components.length,
    open: taking
      .map((one) => {
        const filled = filledPlaces(one, held.get(one.name));
        return { name: one.name, open: one.open.filter((place) => !filled.includes(place)) };
      })
      .filter((one) => one.open.length > 0),
    helpers: described.helpers.length,
    styleProps: described.styleProps.length,
    skipped: described.skipped,
    removed: entries
      .map((one) => recordOf(one).name)
      .filter((name): name is string => typeof name === 'string' && !now.has(name)),
    missing,
    root: {
      file: facts?.file ?? null,
      providers: base.providers.map((one) => one.import.name),
      imports: base.imports,
      tailwind: base.tailwind?.entry ?? null,
      open: base.open,
    },
  };
  // The trial goes on with the description as written: a component the kit does not offer would
  // break the catalog's build in another's example.
  const written = described.components.filter((one) => now.has(one.name));
  return { report, described: { ...described, components: written }, named, around: base.around };
}
