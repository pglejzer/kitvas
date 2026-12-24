// The Sass pipeline: one embedded compiler for as long as the pipeline lives. It compiles the
// sheets of drafts and kits, and the `.scss` files components import (through `compileFile`,
// which the esbuild adapter's Sass plugin calls).

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadDep, pathTargets } from '../../shared/index.ts';
import type { BuildError } from '../domain/report.ts';
import type { CompileStyleText, StyleLookup } from '../ports/project-styles.ts';
import type { StylePipeline } from '../ports/style-pipeline.ts';
import { ownSheets } from './own-sheets.ts';
import { realPath, relativeFile } from './real-path.ts';

type Sass = typeof import('sass-embedded');
type Compiler = import('sass-embedded').AsyncCompiler;
type CompileResult = import('sass-embedded').CompileResult;

/** The CSS of one file and the files Sass read for it. */
export type ScssResult = { css: string; loaded: string[] };

/**
 * Where a load that is not beside its file is looked up: the project's import patterns
 * (`ProjectResolve.paths`) first, as in its scripts, then the folders of `loadPaths`, its
 * `node_modules`, for `@use "pkg/..."`.
 */
export type ScssLookup = StyleLookup & {
  /** A draft's `src/`: its sheets load files of this folder and nothing else (ADR 0175). */
  own?: string | undefined;
};

/** Rejects with a `ScssFailure`. */
export type ScssCompile = (file: string, lookup: ScssLookup) => Promise<ScssResult>;

/** Where Sass stopped: `file` absolute, `line` and `column` 1-based (0 when unknown). */
export type ScssFailure = Error & { file: string; line: number; column: number };

/** Compiles a text as the file `file` (absolute): its relative loads start from that folder. */
export type ScssTextCompile = (...given: Parameters<CompileStyleText>) => Promise<ScssResult>;

export type SassPipeline = StylePipeline & {
  compileFile: ScssCompile;
  compileText: ScssTextCompile;
};

const TIMEOUT_MS = 20_000;

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Sass did not answer in time.')), TIMEOUT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

type SassFailure = {
  sassMessage?: string;
  message?: string;
  span?: { url?: URL; start?: { line: number; column: number } };
};

/** `before`: the lines put before the text of `file`; an error in them has no line in the file. */
function toFailure(cause: unknown, file: string, before = ''): ScssFailure {
  const failure = cause as SassFailure;
  const url = failure.span?.url;
  const at = url?.protocol === 'file:' ? fileURLToPath(url) : file;
  const added = resolve(at) === resolve(file) ? before.split('\n').length - 1 : 0;
  return Object.assign(new Error(failure.sassMessage ?? failure.message ?? String(cause)), {
    file: at,
    line: Math.max((failure.span?.start?.line ?? -1) + 1 - added, 0),
    column: (failure.span?.start?.column ?? -1) + 1,
  });
}

function toError(cause: unknown, file: string, workingDir: string): BuildError {
  const failure = toFailure(cause, file);
  return {
    source: 'styles',
    file: relativeFile(workingDir, failure.file),
    line: failure.line,
    column: failure.column,
    message: failure.message,
  };
}

/** A load with a scheme (`sass:math`, `pkg:`, `https:`) is never a path of the project. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Importers that follow the project's import patterns. A pattern may have several targets, and
 * Sass asks the next importer when one finds no file, so the n-th importer answers with the n-th
 * target. Sass itself then looks for the partial, the extension and the index file.
 */
function pathImporters(
  paths: Record<string, string[]>,
): { findFileUrl(url: string): URL | null }[] {
  const most = Math.max(0, ...Object.values(paths).map((targets) => targets.length));
  return Array.from({ length: most }, (_, index) => ({
    findFileUrl(url: string): URL | null {
      const target = SCHEME.test(url) ? undefined : pathTargets(paths, url)[index];
      return target === undefined ? null : pathToFileURL(target);
    },
  }));
}

/** Compiles one file, with its loads looked up as `lookup` says. */
async function compileSheet(
  sass: Compiler,
  file: string,
  { paths, loadPaths, own }: ScssLookup,
): Promise<CompileResult> {
  if (own === undefined) {
    const importers = pathImporters(paths);
    return sass.compileAsync(file, { style: 'expanded', importers, loadPaths });
  }
  // As a text: Sass opens a file it is given, and what stands beside it, without asking an importer.
  return sass.compileStringAsync(await readFile(file, 'utf8'), {
    style: 'expanded',
    url: pathToFileURL(realPath(file)),
    importer: ownSheets(own),
  });
}

/** Where sheets stand that are not the project's own: a package's, and what kitvas keeps. */
const NOT_OWN = /[\\/](?:node_modules|\.kitvas)[\\/]/;

/** The lines the project's build puts before the sheet `file`; none before one not its own. */
const linesBefore = (file: string, { before }: StyleLookup): string =>
  before && !NOT_OWN.test(file) ? `${before}\n` : '';

/** What Sass gave, with the files it read. */
const resultOf = ({ css, loadedUrls }: CompileResult): ScssResult => ({
  css,
  loaded: loadedUrls.filter((url) => url.protocol === 'file:').map((url) => fileURLToPath(url)),
});

export function createSassPipeline({ roots }: { roots: string[] }): SassPipeline {
  let started: Promise<Compiler> | undefined;
  const compiler = (): Promise<Compiler> => {
    started ??= loadDep<Sass>('sass-embedded', roots).then((sass) => sass.initAsyncCompiler());
    return started;
  };

  const compileText: ScssTextCompile = async (text, file, syntax, lookup) => {
    const sass = await compiler();
    const before = syntax === 'css' ? '' : linesBefore(file, lookup);
    try {
      const result = await withTimeout(
        sass.compileStringAsync(before + text, {
          style: 'expanded',
          syntax,
          url: pathToFileURL(file),
          importers: pathImporters(lookup.paths),
          loadPaths: lookup.loadPaths,
        }),
      );
      return resultOf(result);
    } catch (cause) {
      throw toFailure(cause, file, before);
    }
  };

  return {
    async compile(files, workingDir, own) {
      const sass = await compiler();
      const parts: string[] = [];
      const errors: BuildError[] = [];
      for (const file of files) {
        try {
          const lookup = { paths: {}, loadPaths: [], own };
          const result = await withTimeout(compileSheet(sass, file, lookup));
          parts.push(result.css);
        } catch (cause) {
          errors.push(toError(cause, file, workingDir));
        }
      }
      return { css: parts.join('\n'), errors };
    },

    async compileFile(file, lookup) {
      if (linesBefore(file, lookup) !== '') {
        return compileText(await readFile(file, 'utf8'), file, 'scss', lookup);
      }
      const sass = await compiler();
      try {
        return resultOf(await withTimeout(compileSheet(sass, file, lookup)));
      } catch (cause) {
        throw toFailure(cause, file);
      }
    },

    compileText,

    async dispose() {
      if (started) await (await started).dispose();
    },
  };
}
