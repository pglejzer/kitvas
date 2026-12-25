// esbuild's side of a draft's two parts (ADR 0102). In the draft part, `draftPartPlugin` asks
// esbuild where each import of code leads and takes the ones whose file lies outside the version's
// `src/`: each becomes a CommonJS stub that reads its module from the vendor part. Each module of
// code inside gets, after its own text, the lines that register it with React Refresh (ADR 0103).
// `vendorSource` is the vendor part's entry: React Refresh first, then every such file as a
// namespace under the same id, marked `__esModule`, so esbuild's `__toESM` in the draft part keeps a
// module's own `default` and its named exports. The kit's icon module alone is held by the names the
// draft takes from it, so esbuild drops its other icons (ADR 0186).

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, extname, sep } from 'node:path';
import type { Loader, Plugin, PluginBuild } from 'esbuild';
import { iconNames } from '../domain/icon-names.ts';
import { VENDOR_GLOBAL } from '../domain/parts.ts';
import { refreshFooter } from '../domain/refresh.ts';
import type { IconNames } from '../ports/bundler.ts';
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
 *
 * `taken`, after the build: the names the draft takes from `icons`; `undefined` when it takes none
 * or the vendor part must hold that module whole.
 */
export function draftPartPlugin(
  own: string,
  icons: string | null,
  outside: Set<string>,
  read: Set<string>,
): { plugin: Plugin; taken: () => IconNames | undefined } {
  // One spelling for both sides: a folder given in its short form comes back in its long one.
  const root = `${realPath(own)}${sep}`;
  let iconFile: string | undefined;
  /** The files that came under another name than `icons`. */
  const others = new Set<string>();
  const names = new Set<string>();
  /** A module of the draft takes `icons` in a way that needs all of it, or cannot be read. */
  let whole = false;
  const taken = (): IconNames | undefined =>
    iconFile === undefined || whole || others.has(iconFile) || names.size === 0
      ? undefined
      : { file: iconFile, names: [...names].sort() };
  const plugin: Plugin = {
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
        if (args.path === icons) {
          iconFile = found.path;
          // Only a `.ts` or `.tsx` module of the draft is read for its names.
          if (byDraft && SCRIPTS[extname(args.importer)] === undefined) whole = true;
        } else others.add(found.path);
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
        if (icons !== null) {
          const found = code === undefined ? null : iconNames(code, icons);
          if (found === null) whole = true;
          else for (const name of found) names.add(name);
        }
        const footer = refreshFooter(code, relativeFile(dirname(own), path));
        // After the module's own text, so every JSX element keeps its line and column.
        return { contents: footer === '' ? text : `${text}\n${footer}\n`, loader };
      });
    },
  };
  return { plugin, taken };
}

/**
 * The vendor part's entry: `prologue` first, as `refresh`, then each of `modules` as a namespace
 * under its id, and the part's `key`. An ES module runs its imports in their order, so React Refresh
 * is in React's hook before react-dom starts. Of `icons.file` the part holds `icons.names` alone;
 * a name the module lacks stays `undefined`.
 */
export function vendorSource(
  modules: readonly string[],
  key: string,
  prologue: string,
  icons?: IconNames,
): string {
  const from = (file: string): string => JSON.stringify(file.split('\\').join('/'));
  const held = (file: string, index: number): string => {
    if (file !== icons?.file) return `m${index}`;
    const entries = icons.names.map((name) => {
      const quoted = JSON.stringify(name);
      return `${quoted}: m${index}[${quoted}]`;
    });
    return `{ ${entries.join(', ')} }`;
  };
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
    ...modules.map(
      (file, index) => `    ${JSON.stringify(vendorId(file))}: esm(${held(file, index)}),`,
    ),
    '  },',
    '};',
    '',
  ].join('\n');
}
