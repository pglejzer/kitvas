// What the names `vue`, `vue-router` and `kitvas-vue` lead to in a page. A Vue package's components run on React
// there: their `vue` is `client/vue/vue.ts`, which itself imports the project's. For the originals
// Vue draws the page itself (`own`), and every `vue` is the project's.

import { dirname, join, sep } from 'node:path';
import type { Plugin, ResolveResult } from 'esbuild';
import { PLUGIN_ROOT, packageDirFrom, readGlobalNames } from '../../shared/index.ts';
import type { BundleInput } from '../ports/bundler.ts';
import { type BuildNames, nuxtNames } from './nuxt-names.ts';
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

/** Vue's own router, and the namespace of the module a page has for it. */
const ROUTER = 'vue-router';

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
 * An application's router starts at `/` and keeps its address in memory: a page of kitvas has an
 * address of its own, which a click on a link must not change.
 */
const routerPlugin: Plugin = {
  name: ROUTER,
  setup(build) {
    build.onResolve({ filter: /^vue-router$/ }, async ({ path, pluginData, ...from }) => {
      if (pluginData === ROUTER) return undefined;
      const found = await build.resolve(path, { ...from, pluginData: ROUTER });
      return found.errors.length > 0 ? undefined : { path: found.path, namespace: ROUTER };
    });
    build.onLoad({ filter: /.*/, namespace: ROUTER }, ({ path }) => {
      const real = JSON.stringify(path);
      return {
        contents: [
          `export * from ${real};`,
          `export { createMemoryHistory as createWebHashHistory } from ${real};`,
          `export { createMemoryHistory as createWebHistory } from ${real};`,
        ].join('\n'),
        resolveDir: dirname(path),
      };
    });
  },
};

/**
 * What a page's build takes for the project's `vue`; nothing for a project without one. `files`: how
 * its `.vue` files are read, `undefined` for a build that takes none, which gets no name without an
 * import either.
 */
export function vueNames(
  project: string | undefined,
  vue: BundleInput['vue'],
  files: Omit<VueFilesOptions, 'project' | 'values'> | undefined,
): BuildNames {
  const dir = project === undefined ? undefined : packageDirFrom(project, 'vue');
  if (project === undefined || dir === undefined) return { alias: {}, plugins: [], define: {} };
  const nuxt = nuxtNames(project);
  return {
    alias: { 'kitvas-vue': join(RUNTIME, vue === 'own' ? 'own.ts' : 'index.ts'), ...nuxt.alias },
    plugins: [
      vuePlugin(project, dir, vue),
      routerPlugin,
      ...(files === undefined
        ? []
        : [vueFilesPlugin({ ...files, project, values: readGlobalNames(project).values })]),
      ...nuxt.plugins,
    ],
    define: { ...FLAGS, ...nuxt.define },
  };
}
