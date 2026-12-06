// A package a package imports that the project did not install (an optional peer, such as a chart
// library a chart component needs) is no reason for the whole bundle to fail: the import becomes a
// stand-in that throws only once code uses it, so only what needs that package fails. An import the
// person's own code makes of a missing package stays the build error it is.

import type { Plugin } from 'esbuild';

const NAMESPACE = 'kitvas-missing';
/** Set on the resolve the plugin asks for itself, so it does not answer its own question. */
const ASKED = 'kitvas-missing-asked';

/** The stand-in: any use of what it exports throws, naming the package that is not there. */
const standIn = (name: string): string => `const missing = () => {
  throw new Error(${JSON.stringify(`${name} is not installed in the project`)});
};
module.exports = new Proxy(function () {}, {
  get: (_, key) => (key === '__esModule' || typeof key === 'symbol' ? undefined : missing()),
  apply: missing,
  construct: missing,
});
`;

export const missingPackagePlugin = (): Plugin => ({
  name: 'kitvas-missing-package',
  setup(build) {
    build.onResolve({ filter: /^[^./]/ }, async (args) => {
      if (args.pluginData === ASKED || !/[\\/]node_modules[\\/]/.test(args.importer))
        return undefined;
      const found = await build.resolve(args.path, {
        kind: args.kind,
        importer: args.importer,
        resolveDir: args.resolveDir,
        pluginData: ASKED,
      });
      if (found.errors.length > 0) return { path: args.path, namespace: NAMESPACE };
      const { path, namespace, external, sideEffects, suffix, pluginData } = found;
      return { path, namespace, external, sideEffects, suffix, pluginData };
    });
    build.onLoad({ filter: /.*/, namespace: NAMESPACE }, (args) => ({
      contents: standIn(args.path),
      loader: 'js',
    }));
  },
});
