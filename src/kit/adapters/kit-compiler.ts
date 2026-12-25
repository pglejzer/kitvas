// The compiler over the project on disk (ADR 0112): the installed package and the packages it
// depends on read as text, the Angular parser loaded only when a front end asks for it, and each
// compiled view and carried script parsed once more, so a view that does not parse, or whose
// carried class leads to a script that does not, is left out with all that draw it.

import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import {
  type AngularParser,
  type Compiled,
  compilePackage,
  describeSource,
  type PackageSource,
  type Parsers,
  peersOf,
  readsVue,
  readVueFolder,
  vueModules,
  vueStyles,
  vueWords,
} from '../../compile/index.ts';
import {
  defaultDepRoots,
  isRecord,
  KitvasError,
  loadDep,
  loadVueCompiler,
  packageDirFrom,
  pathTargets,
  readGlobalNames,
  readProjectResolve,
  resolveDep,
} from '../../shared/index.ts';
import { dropFailed } from '../domain/compiled-entry.ts';
import { majorVersion, packageOf } from '../domain/sources.ts';
import type { KitCompiler } from '../ports/kit-compiler.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import { createProjectFiles } from './project-files.ts';
import { createTypeReader } from './type-reader.ts';

type Esbuild = typeof import('esbuild');

const PARSERS: Parsers = {
  angular: () => loadDep<AngularParser>('@angular/compiler', defaultDepRoots()),
};

/** A compiled view: `components/<Name>.tsx`. */
const VIEW = /^components\/([^./]+)\.tsx$/;

/** A `.vue` file that is no test and no story. */
const OWN_VUE = /(?<!\.(?:spec|test|stories))\.vue$/;

/** One installed package as text; nothing outside its folder is read. */
function folderSource(dir: string, name: string, version: string): PackageSource {
  const root = resolve(dir);
  const inside = (path: string): string | undefined => {
    const file = resolve(root, path);
    return file === root || file.startsWith(root + sep) ? file : undefined;
  };
  return {
    name,
    version,
    list(folder) {
      const at = inside(folder);
      if (at === undefined) return [];
      try {
        return readdirSync(at).sort();
      } catch {
        return [];
      }
    },
    read(path) {
      const file = inside(path);
      if (file === undefined) return undefined;
      try {
        return readFileSync(file, 'utf8');
      } catch {
        return undefined;
      }
    },
  };
}

/** The installed package `name` of the project and its folder; undefined when not installed. */
function installed(
  project: string,
  files: ProjectSetup,
  name: string,
): { source: PackageSource; dir: string } | undefined {
  // packageVersion takes only a real package name, so no name can lead out of node_modules.
  const version = files.packageVersion(name);
  const dir = version === undefined ? undefined : packageDirFrom(project, name);
  return dir === undefined || version === undefined
    ? undefined
    : { source: folderSource(dir, name, version), dir };
}

/** esbuild's own error with its place (`1:11: Expected …`), else the failure's message. */
function parseError(error: unknown): string {
  const first = isRecord(error) && Array.isArray(error.errors) ? error.errors[0] : undefined;
  if (isRecord(first) && typeof first.text === 'string') {
    const place = isRecord(first.location) ? first.location : undefined;
    const at = place === undefined ? '' : `${place.line}:${place.column}: `;
    return at + first.text;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * The carried class of a view, `<Name>.carried.js`, whose imports lead to the carried code under
 * `components/carried/`.
 */
const CLASS = /^components\/([^./]+)\.carried\.js$/;

/** The carried file a carried file's import names, by its path from the kit's folder. */
const importsOf = (path: string, text: string): string[] =>
  [...text.matchAll(/^import [^'"]*from '(\.{1,2}\/[^']+)';$/gm)].map(([, spec = '']) =>
    posix.normalize(posix.join(posix.dirname(path), spec)),
  );

/**
 * Each view that does not parse, with the parser's message, and each whose carried class leads to
 * carried code that does not parse. esbuild loads on the first call.
 */
export async function brokenViews(compiled: Compiled): Promise<Map<string, string>> {
  const broken = new Map<string, string>();
  const { transform } = await loadDep<Esbuild>('esbuild', defaultDepRoots());
  const carried = new Map<string, string>();
  const unread = new Map<string, string>();
  for (const file of compiled.files) {
    const name = VIEW.exec(file.path)?.[1];
    const script = file.path.startsWith('components/') && file.path.endsWith('.js');
    if (name === undefined && !script) continue;
    if (script) carried.set(file.path, file.text);
    try {
      await transform(file.text, { loader: script ? 'js' : 'tsx', logLevel: 'silent' });
    } catch (error) {
      if (name === undefined) unread.set(file.path, parseError(error));
      else broken.set(name, parseError(error));
    }
  }
  if (unread.size === 0) return broken;
  const reaching = (path: string, seen: Set<string>): string | undefined => {
    if (seen.has(path)) return undefined;
    seen.add(path);
    const why = unread.get(path);
    if (why !== undefined) return `${path}: ${why}`;
    for (const next of importsOf(path, carried.get(path) ?? '')) {
      const found = reaching(next, seen);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  for (const path of carried.keys()) {
    const name = CLASS.exec(path)?.[1];
    const why = name === undefined ? undefined : reaching(path, new Set());
    if (name !== undefined && why !== undefined && !broken.has(name)) broken.set(name, why);
  }
  return broken;
}

export function createKitCompiler(): KitCompiler {
  return {
    async compile(project, pkg, values, drawn) {
      const files = createProjectFiles(project);
      const main = installed(project, files, pkg);
      if (main === undefined) throw new KitvasError('KIT_PACKAGE_MISSING', { name: pkg });
      const bases = files.packageDependencies(pkg).flatMap((name) => {
        const base = installed(project, files, name);
        return base === undefined ? [] : [base.source];
      });
      const compiled = await compilePackage({
        source: main.source,
        bases,
        parsers: PARSERS,
        values,
        drawn,
      });
      if (compiled === undefined) return undefined;
      return { ...dropFailed(compiled, await brokenViews(compiled)), dir: main.dir };
    },
    async describe(project, source, resolve, neighbours, workspace) {
      const read = createTypeReader({ roots: defaultDepRoots() })(project, resolve, workspace);
      if (source.type === 'repo') {
        const folder = folderSource(join(project, source.path), source.path, '0.0.0');
        return describeSource({ source: folder, kind: 'repo', read, neighbours: [] });
      }
      const files = createProjectFiles(project);
      const main = installed(project, files, source.package);
      if (main === undefined)
        throw new KitvasError('KIT_PACKAGE_MISSING', { name: source.package });
      const beside = neighbours.flatMap((name) => installed(project, files, name)?.source ?? []);
      return describeSource({ source: main.source, kind: 'npm', read, neighbours: beside });
    },
    vue(project, pkg) {
      const files = createProjectFiles(project);
      const source = installed(project, files, pkg)?.source;
      if (source === undefined || !readsVue(source)) return undefined;
      const { name, version } = source;
      const peers = peersOf(source).flatMap(
        (peer) => installed(project, files, peer)?.source ?? [],
      );
      return {
        source: { name, version },
        modules: vueModules(source),
        styles: vueStyles(source, peers),
        words: vueWords(source),
      };
    },
    async vueFolder(project, folder, kitFolder) {
      const files = createProjectFiles(project);
      const paths = files
        .walk(folder, { skip: ['node_modules', '.*'], cap: Infinity })
        .filter((path) => OWN_VUE.test(path))
        .map((path) => posix.join(folder, path));
      if (paths.length === 0) return undefined;
      const version = files.packageVersion('vue');
      if (version === undefined) throw new KitvasError('KIT_PACKAGE_MISSING', { name: 'vue' });
      // Code of another major does not run here: an agent writes that folder's kit.
      if (majorVersion(version) !== 3) return undefined;
      const compiler = await loadVueCompiler(project);
      const { paths: patterns } = readProjectResolve(resolve(project), undefined);
      return readVueFolder({
        compiler,
        project: resolve(project).split(sep).join('/'),
        kitFolder,
        paths,
        read: (path) => {
          const bytes = files.readBytes(path);
          return bytes && new TextDecoder().decode(bytes);
        },
        aliased: (specifier) => pathTargets(patterns, specifier),
        names: readGlobalNames(resolve(project)),
      });
    },
    sheetFile(project, specifier) {
      const name = packageOf(specifier);
      const dir = packageDirFrom(project, name);
      if (dir === undefined) return specifier;
      try {
        // The resolver follows links, so the package's folder is held to the same place.
        const inside = relative(realpathSync(dir), resolveDep(specifier, [project]));
        return `node_modules/${name}/${inside.replaceAll('\\', '/')}`;
      } catch {
        return `node_modules/${specifier}`;
      }
    },
  };
}
