// Use case: `kit new`, the skeleton of a project kit that the learner agent then fills.

import { join, relative } from 'node:path';
import { KitvasError } from '../../shared/index.ts';
import { type Kit, KitSchema, type KitSource } from '../domain/contract.ts';
import { GENERATED_ENTRY, generatedEntry } from '../domain/generated-entry.ts';
import {
  isPackageSpecifier,
  majorVersion,
  packageOf,
  REACT_PACKAGES,
  type SourceFlag,
  usesProjectTailwind,
} from '../domain/sources.ts';
import type { KitCompiler } from '../ports/kit-compiler.ts';
import type { KitStore } from '../ports/kit-store.ts';
import type { KitWriter, TextFile } from '../ports/kit-writer.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import {
  type CompileKitDeps,
  type CompileReport,
  compileInstalled,
  compileKit,
} from './compile-kit.ts';
import { EMPTY_TOKENS, type NewBase, packageBase, withBase, withSheets } from './new-base.ts';
import {
  checkFolder,
  codeFolder,
  copyImages,
  type ImagePlan,
  resolveWrittenSource,
  type SkippedImage,
} from './new-written-kit.ts';
import { type CompileVueDeps, compileVueKit, type VueReport } from './vue/compile-vue.ts';
import { type CodeSource, readVueSource } from './vue/vue-source.ts';

export type NewKitDeps = {
  /** Both layers: an id taken by a built-in or a project kit is refused. */
  kits: KitStore;
  kitWriter: KitWriter;
  /** The project the source lies in (`sourcePlace`). */
  files: ProjectSetup;
  /** The project's kit folder, `<project>/.kitvas/kits`. */
  kitsDir: string;
};

type ProjectSource = Exclude<KitSource, { type: 'builtin' }>;

export type NewKit = {
  id: string;
  path: string;
  source: ProjectSource;
  /** Screenshots of an `images` source that were not copied; [] for every other source. */
  skipped: SkippedImage[];
};

/** The where of KIT_EXISTS for a kit that ships with kitvas. */
const BUILT_IN = 'built-in';

function refuseTaken(deps: NewKitDeps, id: string): void {
  if (!deps.kits.exists(id, 'kit.json')) return;
  let where = join(deps.kitsDir, id);
  try {
    const files = deps.kits.read(id);
    if (files) where = files.project === undefined ? BUILT_IN : files.dir;
  } catch (error) {
    // A kit.json that is not JSON: only a project folder can hold one, and `where` says so already.
    if (!(error instanceof KitvasError)) throw error;
  }
  throw new KitvasError('KIT_EXISTS', { id, where });
}

type ProjectFlag = SourceFlag & { type: 'npm' | 'repo' };

/** The installed package a specifier names. KIT_SOURCE_INVALID, KIT_PACKAGE_MISSING. */
function installedPackage(
  files: ProjectSetup,
  specifier: string,
): { name: string; version: string } {
  if (!isPackageSpecifier(specifier)) {
    throw new KitvasError('KIT_SOURCE_INVALID', {
      detail: `"${specifier}" is not an npm package name`,
    });
  }
  const name = packageOf(specifier);
  const version = files.packageVersion(name);
  if (version === undefined) throw new KitvasError('KIT_PACKAGE_MISSING', { name });
  return { name, version };
}

function resolveSource(
  files: ProjectSetup,
  from: ProjectFlag,
  root: string | undefined,
): ProjectSource {
  if (from.type === 'npm') {
    const { name, version } = installedPackage(files, from.value);
    return { type: 'npm', package: name, version };
  }
  checkFolder(files, from.value);
  return { type: 'repo', ...(root === undefined ? {} : { root }), path: from.value };
}

/**
 * kitvas builds with the project's Tailwind 3 or 4, so Tailwind 2 or older is refused. A project's
 * own folder is styled with the project's Tailwind; a package only when it depends on Tailwind.
 */
function refuseOldTailwind(files: ProjectSetup, source: ProjectSource): void {
  const version = files.packageVersion('tailwindcss');
  const major = version === undefined ? undefined : majorVersion(version);
  if (major === undefined || major >= 3) return;
  // Only the project's own folder and npm packages are styled with the project's Tailwind; a
  // written kit has its own CSS Modules.
  if (source.type !== 'repo' && source.type !== 'npm') return;
  if (!usesProjectTailwind(source, (name) => files.packageDependencies(name))) return;
  throw new KitvasError('KIT_SOURCE_INVALID', {
    detail: `the project has Tailwind CSS ${version}; kitvas builds with Tailwind 3 or 4`,
  });
}

function skeleton(id: string, source: ProjectSource, files: ProjectSetup): Kit {
  const packages: Kit['runtime']['packages'] = [];
  if (source.type === 'npm') packages.push({ name: source.package, version: source.version });
  for (const name of REACT_PACKAGES) {
    const version = files.packageVersion(name);
    if (version !== undefined && !packages.some((entry) => entry.name === name)) {
      packages.push({ name, version });
    }
  }
  return {
    schemaVersion: 1,
    id,
    name: id,
    // The installed version of an npm package or a compiled one.
    version: ('version' in source ? source.version : undefined) ?? '0.0.0',
    source,
    framework: 'react',
    runtime: {
      packages,
      entry: GENERATED_ENTRY,
      styles: { files: [], generated: 'none', imports: [] },
      providers: [],
      clientOnly: false,
    },
    tokens: { file: 'json/tokens.json', format: 'dtcg-2025.10' },
    helpers: [],
    styleProps: [],
    // The contract needs at least one component: `kit check` says so until the learner adds them.
    components: [],
    gaps: [],
  };
}

/** A kit id the contract takes and no kit has. KIT_INVALID, KIT_EXISTS. */
function refuseId(deps: NewKitDeps, id: string): void {
  const checked = KitSchema.shape.id.safeParse(id);
  if (!checked.success) {
    throw new KitvasError('KIT_INVALID', {
      id,
      detail: `id: ${checked.error.issues[0]?.message ?? ''}`,
    });
  }
  refuseTaken(deps, id);
}

/**
 * Writes the skeleton: the base's files (an empty token file when it has none), the entry, then
 * kit.json, which makes the folder a kit.
 */
function writeSkeleton(
  deps: NewKitDeps,
  kit: Kit,
  images: ImagePlan | undefined,
  files: TextFile[] = [EMPTY_TOKENS],
): void {
  for (const file of files) deps.kitWriter.writeText(kit.id, file.path, file.text);
  if (images) copyImages(deps.kitWriter, deps.files, kit.id, images);
  deps.kitWriter.writeText(kit.id, GENERATED_ENTRY, generatedEntry(kit).text);
  // kit.json goes last: until it exists, the folder is not a kit.
  deps.kitWriter.writeText(kit.id, 'kit.json', `${JSON.stringify(kit, null, 2)}\n`);
}

/**
 * Creates `<project>/.kitvas/kits/<id>/` with kit.json, an empty json/tokens.json and
 * generated/kit.ts. Refuses an id that is taken (KIT_EXISTS), a package that is not installed
 * (KIT_PACKAGE_MISSING) and a folder that does not exist or leads outside the project, or a source
 * styled with Tailwind 2 or older (KIT_SOURCE_INVALID). What it writes is not validated: it is a skeleton.
 * A folder is a path of the project of `deps.files`, whose `root` the kit keeps when it is not the
 * folder kitvas runs in.
 */
export function newKit(deps: NewKitDeps, id: string, from: SourceFlag, root?: string): NewKit {
  refuseId(deps, id);
  let source: ProjectSource;
  let images: ImagePlan | undefined;
  if (from.type === 'npm' || from.type === 'repo') {
    source = resolveSource(deps.files, { ...from, type: from.type }, root);
    refuseOldTailwind(deps.files, source);
  } else {
    ({ source, images } = resolveWrittenSource(deps.files, from, root));
  }

  writeSkeleton(deps, skeleton(id, source, deps.files), images);
  return { id, path: join(deps.kitsDir, id), source, skipped: images?.skipped ?? [] };
}

/** The source `code:npm:<package>` or `code:<folder>` names. KIT_SOURCE_INVALID, KIT_PACKAGE_MISSING. */
function vueSource(files: ProjectSetup, from: SourceFlag, root: string | undefined): CodeSource {
  if (from.package) {
    const { name, version } = installedPackage(files, from.value);
    return { type: 'code', package: name, version, styles: [], urls: [] };
  }
  checkFolder(files, from.value);
  return { ...codeFolder(from.value, root), runs: 'vue' };
}

/**
 * `kit new --from code:npm:<package>` of a Vue package, or `code:<folder>` of a folder with `.vue`
 * files (`root` as `newKit` takes it): its kit, compiled at once; undefined for any other package
 * or folder. Refuses as `newCompiledKit` and `newKit` do, a source whose modules could not be read
 * too (KIT_SOURCE_INVALID), before any file is written.
 */
export async function newVueKit(
  deps: NewKitDeps & Omit<CompileVueDeps, 'projectFiles'> & { project: string },
  id: string,
  from: SourceFlag,
  root?: string,
): Promise<(NewKit & { described: VueReport }) | undefined> {
  refuseId(deps, id);
  const source = vueSource(deps.files, from, root);
  const read = await readVueSource(deps, deps.project, join(deps.kitsDir, id), source);
  if (read === undefined) return undefined;
  refuseOldTailwind(deps.files, read.from);
  writeSkeleton(deps, skeleton(id, source, deps.files), undefined);
  const described = await compileVueKit(
    { ...deps, projectFiles: () => deps.files },
    id,
    undefined,
    read,
  );
  return described && { id, path: join(deps.kitsDir, id), source, skipped: [], described };
}

export type NewCompiledKitDeps = NewKitDeps &
  Pick<CompileKitDeps, 'compiler' | 'reference'> & { project: string };

/**
 * `kit new --from code:npm:<package>`: the kit of an installed package, compiled at once (ADR
 * 0112). Refuses a taken id (KIT_EXISTS), no package name (KIT_SOURCE_INVALID), a package that is
 * not installed (KIT_PACKAGE_MISSING) and one no front end reads (KIT_SOURCE_INVALID), each
 * before any file is written. The kit gets the base of the package's theme sheet before the
 * compile, so the package's run draws with it (`new-base.ts`).
 */
export async function newCompiledKit(
  deps: NewCompiledKitDeps,
  id: string,
  from: SourceFlag,
): Promise<NewKit & { compiled: CompileReport; base: NewBase }> {
  refuseId(deps, id);
  const { name, version } = installedPackage(deps.files, from.value);
  // Compiled once, before the folder exists: a package no front end reads leaves nothing behind.
  const compiled = await compileInstalled(deps.compiler, deps.project, name, () => undefined);
  const kitFolder = relative(deps.project, join(deps.kitsDir, id)).replaceAll('\\', '/');
  const base = withSheets(
    packageBase(deps.files, name, kitFolder),
    compiled.styles.map((sheet) => deps.compiler.sheetFile(deps.project, sheet)),
  );
  const source: ProjectSource = {
    type: 'code',
    package: name,
    version,
    styles: base.sourceStyles,
    urls: [],
  };
  writeSkeleton(deps, withBase(skeleton(id, source, deps.files), base), undefined, base.files);
  // The first pass is the answer above; a pass with the package's drawing is the compiler's own.
  const once: KitCompiler = {
    compile: (project, pkg, values, drawn) =>
      drawn === undefined
        ? Promise.resolve(compiled)
        : deps.compiler.compile(project, pkg, values, drawn),
    describe: (...asked) => deps.compiler.describe(...asked),
    vue: (...asked) => deps.compiler.vue(...asked),
    vueFolder: (...asked) => deps.compiler.vueFolder(...asked),
    sheetFile: (...asked) => deps.compiler.sheetFile(...asked),
  };
  const { kits, kitWriter, reference, files } = deps;
  const report = await compileKit(
    { kits, kitWriter, compiler: once, reference, projectFiles: () => files },
    id,
  );
  return {
    id,
    path: join(deps.kitsDir, id),
    source,
    skipped: [],
    compiled: report,
    base: base.report,
  };
}
