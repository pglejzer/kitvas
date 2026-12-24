// esbuild's side of a draft's two parts (ADR 0102). In the draft part, `draftPartPlugin` asks
// esbuild where each import of code leads and takes the ones whose file lies outside the version's
// `src/`: each becomes a CommonJS stub that reads its module from the vendor part. Each module of
// code inside gets, after its own text, the lines that register it with React Refresh (ADR 0103).
// `vendorSource` is the vendor part's entry: React Refresh first, then every such file as a
// namespace under the same id, marked `__esModule`, so esbuild's `__toESM` in the draft part keeps a
// module's own `default` and its named exports.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, extname, sep } from 'node:path';
import type { Loader, Plugin, PluginBuild } from 'esbuild';
import { VENDOR_GLOBAL } from '../domain/parts.ts';
import { refreshFooter } from '../domain/refresh.ts';
import { inPackage } from './missing-package.ts';
import { CODE, FROM_PROJECT } from './project-packages.ts';
import { realPath, relativeFile } from './real-path.ts';
import { VUE_ON_REACT } from './vue-names.ts';

/** The plugin's name and the namespace of its stubs. */
const VENDOR = 'kitvas-vendor';

/** Marks the plugin's own resolve calls, so it does not take them a second time. */
const ASKING = { by: VENDOR };

/** The draft's modules of code, by extension: each is registered with React Refresh. */
const SCRIPTS: Record<string, Loader> = { '.tsx': 'tsx', '.ts': 'ts' };

/** A module's id in both parts: short, the same for the same file, and no path of the machine. */
const vendorId = (file: string): string =>
  createHash('sha256').update(file).digest('hex').slice(0, 16);

/** A module as plain JavaScript, only to be read: its JSX as calls with no place in them. */
async function plainCode(
  esbuild: PluginBuild['esbuild'],
  text: string,
  loader: Loader,
): Promise<string | undefined> {
  try {
    return (await esbuild.transform(text, { loader, jsx: 'automatic', logLevel: 'silent' })).code;
  } catch {
    // A module that does not parse is esbuild's to report, at its place in the file.
    return undefined;
  }
}

/** The answer to a file the draft may not take; esbuild adds the place of the import. */
const refused = (path: string): { errors: { text: string }[] } => ({
  errors: [
    {
      text: `"${path}" is outside this draft. A draft takes in its own files, its kit and installed packages.`,
    },
  ],
});

/**
 * Takes the imports of code that lead outside `own`; their files go into `outside`. Every file the
 * part loads goes into `read`. A file that is neither the draft's, its kit's (the build's aliases
 * and `icons`) nor a package's is an error (ADR 0175).
 */
export function draftPartPlugin(
  own: string,
  icons: string | null,
  outside: Set<string>,
  read: Set<string>,
): Plugin {
  // One spelling for both sides: a folder given in its short form comes back in its long one.
  const root = `${realPath(own)}${sep}`;
  return {
    name: VENDOR,
    setup(build) {
      const kitNames = new Set([...Object.keys(build.initialOptions.alias ?? {}), icons]);
      build.onResolve({ filter: /.*/ }, async (args) => {
        if (args.pluginData === ASKING || args.pluginData === FROM_PROJECT) return undefined;
        // The entry is generated beside `own` and names the kit's providers by their full paths.
        const byDraft = realPath(args.importer).startsWith(root);
        // Before anyone looks for it: Windows opens a share named so, and signs the person in there.
        if (byDraft && args.path.includes('\\')) return refused(args.path);
        if (!CODE.has(args.kind)) return undefined;
        const found = await build.resolve(args.path, {
          kind: args.kind,
          importer: args.importer,
          namespace: args.namespace,
          resolveDir: args.resolveDir,
          with: args.with,
          pluginData: ASKING,
        });
        // esbuild resolves a module of the draft as it always does, and reports a missing one
        // where it is imported.
        if (found.errors.length > 0 || found.external || found.namespace !== 'file') {
          return undefined;
        }
        const file = realPath(found.path);
        if (file.startsWith(root)) return undefined;
        // A whole name of the kit only: `@kit/../x` leads anywhere. `vue` is a package that kitvas
        // answers with a file of its own.
        const allowed =
          inPackage(file) || kitNames.has(args.path) || file === realPath(VUE_ON_REACT);
        if (byDraft && !allowed) return refused(args.path);
        outside.add(found.path);
        return { path: vendorId(found.path), namespace: VENDOR };
      });
      build.onLoad({ filter: /.*/, namespace: VENDOR }, ({ path }) => ({
        contents: `module.exports = globalThis.${VENDOR_GLOBAL}.modules[${JSON.stringify(path)}];\n`,
        loader: 'js',
      }));
      // Every other file is the draft's own, or a package's that its styles load. The load is what
      // holds this: esbuild lists the files of a name put together at run time without `onResolve`.
      build.onLoad({ filter: /.*/, namespace: 'file' }, async ({ path }) => {
        const file = realPath(path);
        if (!file.startsWith(root) && !inPackage(file)) {
          return refused(relativeFile(dirname(own), path));
        }
        read.add(path);
        const loader = SCRIPTS[extname(path)];
        if (loader === undefined) return undefined;
        const text = await readFile(path, 'utf8');
        const code = await plainCode(build.esbuild, text, loader);
        const footer = refreshFooter(code, relativeFile(dirname(own), path));
        // After the module's own text, so every JSX element keeps its line and column.
        return { contents: footer === '' ? text : `${text}\n${footer}\n`, loader };
      });
    },
  };
}

/**
 * The vendor part's entry: `prologue` first, as `refresh`, then each of `modules` as a namespace
 * under its id, and the part's `key`. An ES module runs its imports in their order, so React Refresh
 * is in React's hook before react-dom starts.
 */
export function vendorSource(modules: readonly string[], key: string, prologue: string): string {
  const from = (file: string): string => JSON.stringify(file.split('\\').join('/'));
  return [
    `import * as refresh from ${from(prologue)};`,
    ...modules.map((file, index) => `import * as m${index} from ${from(file)};`),
    '',
    'const esm = (namespace: object): object =>',
    "  Object.defineProperty({ ...namespace }, '__esModule', { value: true });",
    `(globalThis as { ${VENDOR_GLOBAL}?: unknown }).${VENDOR_GLOBAL} = {`,
    `  key: ${JSON.stringify(key)},`,
    '  refresh,',
    '  modules: {',
    ...modules.map((file, index) => `    ${JSON.stringify(vendorId(file))}: esm(m${index}),`),
    '  },',
    '};',
    '',
  ].join('\n');
}
