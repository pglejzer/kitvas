// The compiler over the project on disk (ADR 0112): the installed package and the packages it
// depends on read as text, the Angular parser loaded only when a front end asks for it, and each
// compiled view parsed once more, so one that does not parse is left out with all that draw it.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import {
  type AngularParser,
  type Compiled,
  compilePackage,
  type PackageSource,
  type Parsers,
} from '../../compile/index.ts';
import {
  defaultDepRoots,
  isRecord,
  KitvasError,
  loadDep,
  packageDirFrom,
} from '../../shared/index.ts';
import { dropFailed } from '../domain/compiled-entry.ts';
import type { KitCompiler } from '../ports/kit-compiler.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import { createProjectFiles } from './project-files.ts';

type Esbuild = typeof import('esbuild');

const PARSERS: Parsers = {
  angular: () => loadDep<AngularParser>('@angular/compiler', defaultDepRoots()),
};

/** A compiled view: `components/<Name>.tsx`. */
const VIEW = /^components\/([^./]+)\.tsx$/;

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
        const entries = readdirSync(at, { withFileTypes: true });
        return entries
          .filter((entry) => entry.isFile())
          .map((entry) => entry.name)
          .sort();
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

/** Each view that does not parse, with the parser's message. esbuild loads on the first call. */
export async function brokenViews(compiled: Compiled): Promise<Map<string, string>> {
  const broken = new Map<string, string>();
  const { transform } = await loadDep<Esbuild>('esbuild', defaultDepRoots());
  for (const file of compiled.files) {
    const name = VIEW.exec(file.path)?.[1];
    if (name === undefined) continue;
    try {
      await transform(file.text, { loader: 'tsx', logLevel: 'silent' });
    } catch (error) {
      broken.set(name, parseError(error));
    }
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
  };
}
