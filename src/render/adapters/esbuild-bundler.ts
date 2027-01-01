// The bundler: esbuild, with kitvas's JSX dev runtime in place of React's. Styles the bundled
// modules import come out as one CSS file: plain CSS, CSS Modules, SCSS through the Sass plugin.
// A draft builds into two parts (ADR 0102, `vendor-part.ts`); every other caller gets one bundle.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { BuildContext, BuildOptions, BuildResult, Loader, Message, Plugin } from 'esbuild';
import {
  type DeclaredResolve,
  loadDep,
  ownPath,
  type ProjectResolve,
  packageDirFrom,
  pathInside,
  readProjectResolve,
  readPublicEnv,
  resolveDep,
} from '../../shared/index.ts';
import type { BuildError } from '../domain/report.ts';
import type { BundleInput, BundleOutput, BundleSession, SessionBundler } from '../ports/bundler.ts';
import { exportedNames, exportsProbe, probeEntries } from './exports-probe.ts';
import { escapeRegExp, missingPackagePlugin, missingPackages } from './missing-package.ts';
import { nextPlugin } from './next-names.ts';
import { projectPackagesPlugin } from './project-packages.ts';
import { realPath } from './real-path.ts';
import { routerPlugin } from './router-names.ts';
import type { SassPipeline, ScssCompile, ScssLookup } from './sass-pipeline.ts';
import { SCSS_PLUGIN, scssLookup, scssPlugin } from './scss-plugin.ts';
import { draftPartPlugin, vendorSource } from './vendor-part.ts';
import { OWN_JSX, vueNames } from './vue-names.ts';

type Esbuild = typeof import('esbuild');

/** The options of a page's bundle, answered in memory. */
type PageOptions = BuildOptions & { write: false };

export type EsbuildBundlerOptions = {
  /** Where packages are looked up, first match wins. */
  roots: string[];
  /** Absolute path of kitvas's JSX dev runtime. */
  jsxRuntime: string;
  /**
   * Compiles a `.scss` file a module imports, without it a bundle error, and the Sass of a `.vue`
   * file, without it read by the project's own.
   */
  sass?: Pick<SassPipeline, 'compileFile' | 'compileText'> | undefined;
};

/** Import source esbuild writes into the code; the alias below points it at `jsxRuntime`. */
const JSX_SOURCE = 'kitvas-jsx';

/** The name of the vendor part's entry in esbuild's messages. */
const VENDOR_ENTRY = 'kitvas-vendor.tsx';

/** What a session names as its entry; `sessionEntry` answers it. */
const SESSION_ENTRY = 'kitvas-session-entry';

/** Fonts and images that styles refer to, inlined: the frame's CSP allows `data:` for both. */
const ASSETS = [
  '.woff2',
  '.woff',
  '.ttf',
  '.otf',
  '.eot',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.avif',
];

const LOADERS: Record<string, Loader> = {
  '.module.css': 'local-css',
  ...Object.fromEntries(ASSETS.map((extension): [string, Loader] => [extension, 'dataurl'])),
};

/**
 * Project code written for Vite or webpack reads these; in an IIFE they would not exist. A project's
 * public variables are in both, as its own bundler puts them (ADR 0095).
 */
function defineFor(project: string | undefined, production = false): Record<string, string> {
  const env = project === undefined ? {} : readPublicEnv(project);
  const mode = production ? 'production' : 'development';
  return {
    'process.env.NODE_ENV': `"${mode}"`,
    'process.env': JSON.stringify({ NODE_ENV: mode, ...env }),
    'import.meta.env': JSON.stringify({
      MODE: mode,
      DEV: !production,
      PROD: production,
      SSR: false,
      ...env,
    }),
  };
}

/**
 * The entry of a session: the options of a kept build are fixed, so the text is asked for at each
 * build. It has the name and the folder it has as `stdin`, so the bytes are the same.
 */
function sessionEntry({ workingDir, entry }: BundleInput, source: () => string): Plugin {
  const resolveDir = realPath(workingDir);
  const path = join(resolveDir, entry.name);
  return {
    name: SESSION_ENTRY,
    setup(build) {
      build.onResolve({ filter: new RegExp(`^${SESSION_ENTRY}$`) }, () => ({ path }));
      build.onLoad({ filter: new RegExp(`^${escapeRegExp(path)}$`) }, () => ({
        contents: source(),
        loader: 'tsx',
        resolveDir,
      }));
    },
  };
}

/** The packages a bundle that failed did not find; a failure of any other kind is thrown again. */
function missingOf(cause: unknown): string[] {
  const missing = missingPackages((cause as { errors?: Message[] }).errors ?? []);
  if (missing.length === 0) throw cause;
  return missing;
}

/** The start of esbuild's helper that makes the object of a module's exports. */
const MODULE_OBJECT = /var __export = \((\w+), all\) => \{/;

/**
 * esbuild leaves out the mark by which a module that `import()` gives says it is one, and a library
 * that looks for it, as Vue does for a component loaded later, takes the module for its `default`.
 */
const markModules = (js: string): string =>
  js.replace(
    MODULE_OBJECT,
    (start, object) => `${start} __defProp(${object}, Symbol.toStringTag, { value: 'Module' });`,
  );

/** The key esbuild names a wrapped module's function by: the path of its file. */
const MODULE_PATH = /(__(?:commonJS|esm)\(\{\s*)"(?:[^"\\]|\\.)*"/g;

/** The script and the CSS of a bundle, or its errors. A published script holds no file's path. */
async function outputOf(
  bundled: Promise<BuildResult<PageOptions>>,
  production?: true,
): Promise<BundleOutput> {
  try {
    const result = await bundled;
    const output = (extension: string): string =>
      result.outputFiles.find((file) => file.path.endsWith(extension))?.text ?? '';
    const marked = markModules(output('.js'));
    const js = production ? marked.replace(MODULE_PATH, (_, start) => `${start}""`) : marked;
    return { js, css: output('.css'), errors: [] };
  } catch (cause) {
    return { js: '', css: '', errors: toErrors(cause) };
  }
}

/** esbuild rejects with an error that carries `errors`. Anything else is a real failure. */
function toErrors(cause: unknown): BuildError[] {
  const messages = (cause as { errors?: Message[] }).errors;
  if (!Array.isArray(messages)) throw cause;
  return messages.map(
    (message): BuildError => ({
      source: message.pluginName === SCSS_PLUGIN ? 'styles' : 'bundle',
      file: (message.location?.file ?? '').split('\\').join('/'),
      line: message.location?.line ?? 0,
      column: (message.location?.column ?? -1) + 1,
      message: message.text,
    }),
  );
}

export function createEsbuildBundler({
  roots,
  jsxRuntime,
  sass: styles,
}: EsbuildBundlerOptions): SessionBundler {
  let loaded: Promise<Esbuild> | undefined;
  const esbuild = (): Promise<Esbuild> => {
    loaded ??= loadDep<Esbuild>('esbuild', roots);
    return loaded;
  };
  const packageDir = (name: string): string => dirname(resolveDep(`${name}/package.json`, roots));

  /** The dev runtime, and `createElement` for the bare source (a `key` after a spread). */
  const jsxAlias = (vue?: BundleInput['vue']): Record<string, string> => ({
    [`${JSX_SOURCE}/jsx-dev-runtime`]: vue === 'own' ? OWN_JSX : jsxRuntime,
    [JSX_SOURCE]: vue === 'own' ? OWN_JSX : join(dirname(jsxRuntime), 'create-element.ts'),
  });

  /**
   * One copy of React for the draft, the kit and the runtime: the project's when it has React
   * (hooks of its design system need the same copy), else kitvas's.
   */
  const reactDirs = (project: string | undefined): Record<string, string> => {
    const react = project === undefined ? undefined : packageDirFrom(project, 'react');
    if (project !== undefined && react !== undefined) {
      // react-dom sits beside react, in the same node_modules.
      const dom = packageDirFrom(project, 'react-dom') ?? join(react, '..', 'react-dom');
      return { react, 'react-dom': dom };
    }
    return { react: packageDir('react'), 'react-dom': packageDir('react-dom') };
  };

  /** How the project finds its files (ADR 0092), and where its Sass looks a load up. */
  const projectLookup = (
    project: string | undefined,
    declared: DeclaredResolve | undefined,
  ): { found: ProjectResolve | undefined; lookup: ScssLookup } => {
    if (project === undefined) return { found: undefined, lookup: { paths: {}, loadPaths: [] } };
    const found = readProjectResolve(project, declared);
    return { found, lookup: scssLookup(project, found) };
  };

  /**
   * kitvas's own tsconfig for a project, written at `file`: it extends the project's config (the
   * options esbuild reads from one), holds every import pattern of the project and overrides the
   * JSX options, so a project set to classic JSX still compiles to `jsxDEV`. `undefined`, and no
   * file, for a project with no config and no patterns. A `production` build gets React's own JSX.
   */
  const writeTsconfig = (
    found: ProjectResolve | undefined,
    file: string,
    production?: true,
  ): string | undefined => {
    if (found === undefined) return undefined;
    const hasPaths = Object.keys(found.paths).length > 0;
    if (found.config === undefined && !hasPaths) return undefined;
    mkdirSync(dirname(ownPath(file)), { recursive: true });
    const config = {
      ...(found.config === undefined ? {} : { extends: found.config }),
      compilerOptions: {
        jsx: production ? 'react-jsx' : 'react-jsxdev',
        jsxImportSource: production ? 'react' : JSX_SOURCE,
        ...(hasPaths ? { paths: found.paths } : {}),
      },
    };
    writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
    return file;
  };

  /**
   * How a page is bundled into one classic script, all but its entry, for the packages known to be
   * missing; `plugins` run before the Sass one. `draft`: the files are a draft's own, so its sheets
   * compile with `draft.sass`, and it has no `.vue` file, whose parts could lead outside it.
   */
  const optionsOf = (
    { workingDir, alias, project, resolve, script, vue, production }: BundleInput,
    plugins: Plugin[],
    draft: { sass: ScssCompile | undefined } | undefined,
  ): ((missing: readonly string[]) => PageOptions) => {
    const sass = draft === undefined ? styles?.compileFile : draft.sass;
    const { found, lookup } = projectLookup(project, resolve);
    // A file of its own: a studio that builds this draft at the same moment keeps its own.
    const tsconfig = writeTsconfig(
      found,
      join(
        workingDir,
        'build',
        'json',
        production ? 'tsconfig.page.json' : 'tsconfig.esbuild.json',
      ),
      production,
    );
    const elsewhere =
      project !== undefined && pathInside(realPath(project), realPath(workingDir)) === undefined;
    const files =
      draft === undefined ? { workingDir, lookup, sass: styles?.compileText } : undefined;
    const names = vueNames(project, vue, files);
    return (missing) => ({
      // Given none, esbuild would take the nearest tsconfig.json on the way up, a draft's own first,
      // whose `paths` and `extends` lead anywhere.
      ...(tsconfig === undefined ? { tsconfigRaw: '{}' } : { tsconfig }),
      absWorkingDir: workingDir,
      bundle: true,
      format: 'iife',
      write: false,
      outfile: 'index.js',
      jsx: 'automatic',
      jsxDev: !production,
      jsxImportSource: production ? 'react' : JSX_SOURCE,
      alias: {
        ...alias,
        ...jsxAlias(vue),
        ...reactDirs(project),
        ...names.alias,
      },
      loader: LOADERS,
      plugins: [
        ...plugins,
        ...names.plugins,
        nextPlugin,
        routerPlugin,
        ...(sass ? [scssPlugin({ compile: sass, lookup, workingDir })] : []),
        ...(elsewhere ? [projectPackagesPlugin(project)] : []),
        ...(missing.length > 0 ? [missingPackagePlugin(missing)] : []),
      ],
      define: { ...defineFor(project, production), ...names.define },
      ...(script === undefined ? {} : { globalName: script.globalName, minify: true }),
      logLevel: 'silent',
    });
  };

  /** One classic script of `entry` and what it imports, in a build of its own. */
  const run = async (
    input: BundleInput,
    plugins: Plugin[],
    draft?: { sass: ScssCompile | undefined },
  ): Promise<BundleOutput> => {
    const { build } = await esbuild();
    const options = optionsOf(input, plugins, draft);
    const stdin = {
      contents: input.entry.source,
      sourcefile: input.entry.name,
      // In the system's own spelling, as esbuild takes the working folder: from a linked one
      // the entry's name would climb out of it and match no element id.
      resolveDir: realPath(input.workingDir),
      loader: 'tsx' as const,
    };
    const bundle = (missing: readonly string[]): Promise<BuildResult<PageOptions>> =>
      build({ ...options(missing), stdin });
    // The plugin is asked about the packages the first build did not find, and only those.
    const built = bundle([]).catch((cause: unknown) => bundle(missingOf(cause)));
    return outputOf(built, input.production);
  };

  /**
   * One build kept between bundles whose pages differ in the entry's text alone: what did not change
   * on disk is not parsed again. A package found missing stays known, in a build made again with it.
   */
  const session = (): BundleSession => {
    let source = '';
    let missing: string[] = [];
    let kept: BuildContext<PageOptions> | undefined;
    const close = async (): Promise<void> => {
      await kept?.dispose();
      kept = undefined;
    };
    const rebuild = async (input: BundleInput): Promise<BuildResult<PageOptions>> => {
      if (kept === undefined) {
        const { context } = await esbuild();
        const options = optionsOf(input, [sessionEntry(input, () => source)], undefined);
        kept = await context({ ...options(missing), entryPoints: [SESSION_ENTRY] });
      }
      return kept.rebuild();
    };
    return {
      bundle(input) {
        source = input.entry.source;
        return outputOf(
          rebuild(input).catch(async (cause: unknown) => {
            missing = [...missing, ...missingOf(cause)];
            await close();
            return rebuild(input);
          }),
        );
      },
      close,
    };
  };

  return {
    async transform(source, file) {
      const { transform } = await esbuild();
      try {
        const result = await transform(source, {
          loader: 'tsx',
          jsx: 'automatic',
          jsxDev: true,
          sourcefile: file,
          logLevel: 'silent',
        });
        return result.code;
      } catch (cause) {
        toErrors(cause);
        return undefined;
      }
    },

    bundle: (input) => run(input, []),

    async minify(text, kind) {
      const { transform } = await esbuild();
      const result = await transform(text, {
        loader: kind,
        ...(kind === 'js' ? { minify: true } : { minifyWhitespace: true }),
        legalComments: 'inline',
        logLevel: 'silent',
      });
      return result.code;
    },

    session,

    async draftPart({ own, icons, ...input }) {
      const outside = new Set<string>();
      const read = new Set<string>();
      // What Sass loads for a module's sheet is read by the part too. The sheet is the draft's, so
      // it loads from `own` alone, not by the project's lookup.
      const sass =
        styles &&
        (async (file: string) => {
          const result = await styles.compileFile(file, { paths: {}, loadPaths: [], own });
          for (const loaded of result.loaded) read.add(loaded);
          return result;
        });
      const { plugin, taken } = draftPartPlugin(own, icons, outside, read);
      const part = await run(input, [plugin], { sass });
      const names = taken();
      // The React every module gets and the way the project's imports are found: the vendor
      // part's code depends on them as much as on its files.
      const { found } = projectLookup(input.project, input.resolve);
      const setup = JSON.stringify({ react: reactDirs(input.project), resolve: found ?? null });
      return {
        ...part,
        outside: [...outside].sort(),
        setup,
        read: [...read].sort(),
        ...(names === undefined ? {} : { icons: names }),
      };
    },

    vendorPart({ modules, key, prologue, icons, ...input }) {
      const entry = { name: VENDOR_ENTRY, source: vendorSource(modules, key, prologue, icons) };
      // The prologue's React Refresh, wherever kitvas's packages are.
      const alias = { ...input.alias, 'react-refresh': packageDir('react-refresh') };
      return run({ ...input, entry, alias }, []);
    },

    async exportNames({ workingDir, modules, project, resolve }) {
      if (modules.length === 0) return { names: [], errors: [] };
      const { build } = await esbuild();
      const { found, lookup } = projectLookup(project, resolve);
      const names = vueNames(project, undefined, { workingDir, lookup, sass: styles?.compileText });
      // Nothing is written into the project: kitvas's tsconfig lives in a folder of its own for
      // as long as the build runs.
      const scratch =
        found === undefined ? undefined : mkdtempSync(join(tmpdir(), 'kitvas-exports-'));
      const tsconfig =
        scratch === undefined ? undefined : writeTsconfig(found, join(scratch, 'tsconfig.json'));
      try {
        // ESM, so the metafile names each entry's exports.
        const result = await build({
          ...(tsconfig === undefined ? {} : { tsconfig }),
          absWorkingDir: workingDir,
          entryPoints: probeEntries(modules),
          bundle: true,
          format: 'esm',
          write: false,
          metafile: true,
          outdir: 'kitvas-exports',
          jsx: 'automatic',
          jsxDev: true,
          jsxImportSource: JSX_SOURCE,
          alias: { ...jsxAlias(), ...reactDirs(project), ...names.alias },
          loader: LOADERS,
          plugins: [
            exportsProbe(modules, workingDir),
            ...names.plugins,
            ...(styles ? [scssPlugin({ compile: styles.compileFile, lookup, workingDir })] : []),
          ],
          define: { ...defineFor(project), ...names.define },
          logLevel: 'silent',
        });
        return { names: exportedNames(result.metafile), errors: [] };
      } catch (cause) {
        return { names: [], errors: toErrors(cause) };
      } finally {
        if (scratch !== undefined) rmSync(scratch, { recursive: true, force: true });
      }
    },

    async dispose() {
      if (loaded) await (await loaded).stop();
    },
  };
}
