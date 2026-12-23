// A kit may be made from a project that lies outside the folder kitvas runs in. A draft and the kit's
// own files then stand where Node's search never meets the project's node_modules: a package they
// import is looked up from the project first, and only then from where they stand.

import { isAbsolute } from 'node:path';
import type { Plugin } from 'esbuild';
import { pathInside } from '../../shared/index.ts';
import { inPackage } from './missing-package.ts';
import { realPath } from './real-path.ts';

/** Marks the plugin's own resolve calls; every plugin that takes any import lets them through. */
export const FROM_PROJECT = { by: 'kitvas-project-packages' };

/** Imports of code; a sheet's `@import` and `url()` are bundled where they are. */
export const CODE = new Set(['import-statement', 'require-call', 'dynamic-import']);

/** Looks the packages up from `project`, for the modules that are neither in it nor in a package. */
export function projectPackagesPlugin(project: string): Plugin {
  const home = realPath(project);
  return {
    name: FROM_PROJECT.by,
    setup(build) {
      build.onResolve({ filter: /^[^./]/ }, async (args) => {
        if (args.pluginData === FROM_PROJECT || !CODE.has(args.kind)) return undefined;
        // `C:/…` is a file of Windows, no package.
        if (isAbsolute(args.path) || inPackage(args.importer)) return undefined;
        if (pathInside(home, realPath(args.resolveDir)) !== undefined) return undefined;
        const found = await build.resolve(args.path, {
          kind: args.kind,
          importer: args.importer,
          resolveDir: home,
          with: args.with,
          pluginData: FROM_PROJECT,
        });
        return found.errors.length > 0 ? undefined : found;
      });
    },
  };
}
