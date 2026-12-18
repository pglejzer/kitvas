// Use case: `kit compile` of an `npm` or `repo` kit, written again from the types of its package or
// folder. The components, helpers and shared style props are the description's; everything else of
// kit.json stays as it is.

import type { Described } from '../../compile/index.ts';
import { type DeclaredResolve, isRecord, KitvasError } from '../../shared/index.ts';
import { parseKit, parseKitResolve, parseKitSource } from '../domain/contract.ts';
import { describedEntry } from '../domain/described/entry.ts';
import type { CompileKitDeps } from './compile-kit.ts';
import { syncGeneratedEntry } from './generated.ts';
import { loadKit } from './load-kit.ts';

export type DescribedReport = {
  source: Described['source'];
  components: number;
  /** Only the components with open places. */
  open: { name: string; open: string[] }[];
  helpers: number;
  styleProps: number;
  skipped: Described['skipped'];
  /** The components kit.json held before this compile that the source no longer holds, in their old order. */
  removed: string[];
  /** Modules of the request that did not resolve. */
  missing: string[];
};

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

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

/**
 * Writes kit.json of the `npm` or `repo` kit `id` from the description of its source; undefined for
 * a kit of another source. A package's component its run does not export is skipped. KIT_NOT_FOUND;
 * USAGE with `names`; KIT_SOURCE_INVALID for a source no front end reads and for one that gave no
 * component, before anything is written.
 */
export async function compileDescribedKit(
  deps: Pick<CompileKitDeps, 'kits' | 'kitWriter' | 'compiler'> & { bundler: RuntimeExports },
  id: string,
  names: string[] | undefined,
): Promise<DescribedReport | undefined> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const source = parseKitSource(files.kitJson, id);
  const { project } = files;
  if (project === undefined || (source.type !== 'npm' && source.type !== 'repo')) return undefined;
  if (names !== undefined) throw new KitvasError('USAGE', { detail: NO_USAGE });

  const resolve = parseKitResolve(files.kitJson);
  const read = await deps.compiler.describe(
    project,
    source.type === 'npm'
      ? { type: 'npm', package: source.package }
      : { type: 'repo', path: source.path },
    resolve,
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
  const rawSource = recordOf(raw.source);
  const before = Array.isArray(raw.components)
    ? raw.components.map((one) => recordOf(one).name)
    : [];
  const components = described.components.map(describedEntry);
  const next = {
    ...raw,
    source:
      described.source.type === 'npm'
        ? { ...rawSource, version: described.source.version }
        : rawSource,
    runtime: {
      ...runtime,
      styles: { ...styles, imports: kept.length === 0 ? described.styles : kept },
    },
    helpers: described.helpers.map((one) => ({ ...one, kind: 'hook' })),
    styleProps: described.styleProps,
    components,
  };
  parseKit(next, id);

  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (deps.kitWriter.readText(id, 'kit.json') !== text)
    deps.kitWriter.writeText(id, 'kit.json', text);
  syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));

  const now = new Set(components.map((one) => one.name));
  return {
    source: described.source,
    components: components.length,
    open: described.components
      .filter((one) => one.open.length > 0)
      .map((one) => ({ name: one.name, open: one.open })),
    helpers: described.helpers.length,
    styleProps: described.styleProps.length,
    skipped: described.skipped,
    removed: before.filter((name): name is string => typeof name === 'string' && !now.has(name)),
    missing,
  };
}
