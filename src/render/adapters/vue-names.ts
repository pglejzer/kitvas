// What the names `vue` and `kitvas-vue` lead to in a page. A Vue package's components run on React
// there: their `vue` is `client/vue/vue.ts`, which itself imports the project's. For the originals
// Vue draws the page itself (`own`), and every `vue` is the project's.

import { join, sep } from 'node:path';
import type { Plugin, ResolveResult } from 'esbuild';
import { PLUGIN_ROOT, packageDirFrom, readGlobalNames } from '../../shared/index.ts';
import type { BundleInput } from '../ports/bundler.ts';
import { realPath } from './real-path.ts';
import { type VueFilesOptions, vueFilesPlugin } from './vue-files.ts';

const RUNTIME = join(PLUGIN_ROOT, 'client', 'vue');

/** What `vue` is in a page of kitvas. */
export const VUE_ON_REACT = join(RUNTIME, 'vue.ts');

/** The JSX runtime of a page Vue draws itself. */
export const OWN_JSX = join(RUNTIME, 'own-jsx.ts');

/** `vue` and the two packages under it that hold its renderer, which some packages import directly. */
const VUE = /^(?:vue|@vue\/runtime-(?:core|dom))$/;

/** A file of Vue's own packages: what they import of each other is theirs. */
const VUE_FILE = /[\\/]node_modules[\\/](?:vue|@vue)[\\/]/;

/** The flags Vue's build for bundlers reads. */
const FLAGS: Record<string, string> = {
  __VUE_OPTIONS_API__: 'true',
  __VUE_PROD_DEVTOOLS__: 'false',
  __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
};

/** `dir`: the folder of the project's `vue`. */
function vuePlugin(project: string, dir: string, vue: BundleInput['vue']): Plugin {
  const runtime = `${realPath(RUNTIME)}${sep}`;
  return {
    name: 'kitvas-vue',
    setup(build) {
      // Asked once: a package imports `vue` from hundreds of files, and each question costs time.
      const answers = new Map<string, Promise<ResolveResult>>();
      build.onResolve({ filter: VUE }, (args) => {
        if (VUE_FILE.test(args.importer)) return undefined;
        const real = vue === 'own' || realPath(args.importer).startsWith(runtime);
        const path = real ? dir : VUE_ON_REACT;
        // By its path, so the plugin is not asked again, and always as an import: a `require` would
        // lead to a second copy, Vue's CommonJS build.
        const answer =
          answers.get(path) ??
          build.resolve(path, {
            kind: 'import-statement',
            importer: args.importer,
            resolveDir: project,
            pluginData: args.pluginData,
          });
        answers.set(path, answer);
        return answer;
      });
    },
  };
}

/**
 * What a page's build takes for the project's `vue`; nothing for a project without one. `files`: how
 * its `.vue` files are read, `undefined` for a build that takes none, which gets no name without an
 * import either.
 */
export function vueNames(
  project: string | undefined,
  vue: BundleInput['vue'],
  files: Omit<VueFilesOptions, 'project' | 'values'> | undefined,
): { alias: Record<string, string>; plugins: Plugin[]; define: Record<string, string> } {
  const dir = project === undefined ? undefined : packageDirFrom(project, 'vue');
  if (project === undefined || dir === undefined) return { alias: {}, plugins: [], define: {} };
  return {
    alias: { 'kitvas-vue': join(RUNTIME, vue === 'own' ? 'own.ts' : 'index.ts') },
    plugins: [
      vuePlugin(project, dir, vue),
      ...(files === undefined
        ? []
        : [vueFilesPlugin({ ...files, project, values: readGlobalNames(project).values })]),
    ],
    define: FLAGS,
  };
}
