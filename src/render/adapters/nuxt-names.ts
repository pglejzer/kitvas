// What a page's build takes for a Nuxt project: Nuxt's own code runs in the page, and only the modules
// its build would make are stood in for.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'esbuild';
import {
  type GlobalNames,
  PLUGIN_ROOT,
  packageDirFrom,
  readGlobalNames,
} from '../../shared/index.ts';
import { WORD } from './given-names.ts';
import { realPath, relativeFile } from './real-path.ts';
import { isFile } from './vue-files.ts';

export type BuildNames = {
  alias: Record<string, string>;
  plugins: Plugin[];
  define: Record<string, string>;
};

/** The namespace of the modules the build would make, and of those that give the project's own names. */
const MADE = 'kitvas-nuxt-made';
const GIVEN = 'kitvas-nuxt-given';

/** The modules that hold code; `#build/pages` is what Nuxt takes its router from. */
const MODULES: Record<string, string> = {
  '#build/pages': "export * from 'vue-router';",
  '#build/fetch':
    "import { $fetch } from 'ofetch'; globalThis.$fetch ||= $fetch; export { $fetch };",
  '#build/unhead-client': [
    "import { createHead } from '@unhead/vue/client';",
    'export const appComponentHead = undefined;',
    'export const createClientHead = () => createHead({ disableDefaults: true });',
  ].join('\n'),
};

/**
 * Any other holds settings of the build, each of them off: the defaults of a function are an empty
 * object. The names are answered by the prototype, which esbuild keeps where it copies own keys.
 */
const SETTINGS = `module.exports = Object.create(new Proxy({}, {
  get: (_, name) => (/Defaults$/.test(String(name)) ? {} : undefined),
}));`;

/** The endings a file of the project's `.nuxt` folder may have that a name leaves out. */
const ENDINGS = ['', '.mjs', '.js', '.ts'];

/** `nuxt`: the folder of the package, whose own dependencies the modules import. */
function nuxtPlugin(project: string, nuxt: string): Plugin {
  // Read once: many files of a project ask for their names.
  let names: GlobalNames | undefined;
  return {
    name: 'kitvas-nuxt',
    setup(build) {
      build.onResolve({ filter: /^#(?:build|internal)\// }, ({ path }) => {
        const name = path.replace(/\.mjs$/, () => '');
        const file = join(
          project,
          '.nuxt',
          name.replace(/^#build\//, () => ''),
        );
        const found = ENDINGS.map((ending) => file + ending).find(isFile);
        return found === undefined ? { path: name, namespace: MADE } : { path: found };
      });
      build.onLoad({ filter: /.*/, namespace: MADE }, ({ path }) => ({
        contents: MODULES[path] ?? SETTINGS,
        resolveDir: nuxt,
      }));

      build.onResolve({ filter: /^#(?:imports|components)$/ }, ({ path, importer }) => ({
        path: `${path}/${relativeFile(project, importer)}`,
        namespace: GIVEN,
        pluginData: { kind: path === '#imports' ? 'values' : 'components', importer },
      }));
      build.onLoad({ filter: /.*/, namespace: GIVEN }, ({ pluginData }) => {
        const { kind, importer } = pluginData as { kind: keyof GlobalNames; importer: string };
        names ??= readGlobalNames(project);
        // Only what the importer names: the rest leads to modules of the server too.
        const words = new Set(readFileSync(importer, 'utf8').match(WORD));
        const lines = [...names[kind]]
          .filter(([name]) => words.has(name))
          .map(
            ([name, { from, exported }]) =>
              `export { ${exported} as ${name} } from ${JSON.stringify(from)};`,
          );
        return { contents: lines.join('\n'), resolveDir: project };
      });
    },
  };
}

/** Nothing for a project without Nuxt. */
export function nuxtNames(project: string): BuildNames {
  const found = packageDirFrom(project, 'nuxt');
  if (found === undefined) return { alias: {}, plugins: [], define: {} };
  // Its dependencies may stand beside the package a link leads to.
  const nuxt = realPath(found);
  const { version } = JSON.parse(readFileSync(join(nuxt, 'package.json'), 'utf8')) as {
    version?: unknown;
  };
  return {
    alias: {
      // esbuild reads no import pattern of the project for a file of a package.
      '#app': join(nuxt, 'dist', 'app'),
      'kitvas-nuxt': join(PLUGIN_ROOT, 'client', 'vue', 'nuxt.ts'),
    },
    plugins: [nuxtPlugin(project, nuxt)],
    define: {
      'import.meta.client': 'true',
      'import.meta.browser': 'true',
      'import.meta.server': 'false',
      'import.meta.dev': 'false',
      'import.meta.test': 'false',
      'import.meta.prerender': 'false',
      __NUXT_ASYNC_CONTEXT__: 'false',
      __NUXT_VERSION__: JSON.stringify(String(version)),
    },
  };
}
