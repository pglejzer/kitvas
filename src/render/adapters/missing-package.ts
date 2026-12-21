// A package a package imports that the project did not install (an optional peer, such as a chart
// library a chart component needs) is no reason for the whole bundle to fail: the import becomes a
// stand-in that throws only once code uses it, so only what needs that package fails. An import the
// person's own code makes of a missing package stays the build error it is.

import type { Message, Plugin } from 'esbuild';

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

/** `text` as a pattern of itself, for the filter of a plugin. */
export const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, (found) => `\\${found}`);

/** The file is one of an installed package. */
export const inPackage = (file: string): boolean => /(?:^|[\\/])node_modules[\\/]/.test(file);

/** The packages that packages import and esbuild did not find, from the errors of a bundle. */
export function missingPackages(errors: readonly Message[]): string[] {
  const names = errors.flatMap(({ text, location }) => {
    const name = /^Could not resolve "([^./][^"]*)"/.exec(text)?.[1];
    return name !== undefined && inPackage(location?.file ?? '') ? [name] : [];
  });
  return [...new Set(names)];
}

/** `names`: the missing packages. esbuild is asked about these alone, as each question costs it time. */
export const missingPackagePlugin = (names: readonly string[]): Plugin => ({
  name: 'kitvas-missing-package',
  setup(build) {
    const filter = new RegExp(`^(?:${names.map(escapeRegExp).join('|')})$`);
    build.onResolve({ filter }, async (args) => {
      if (args.pluginData === ASKED || !inPackage(args.importer)) return undefined;
      const found = await build.resolve(args.path, {
        kind: args.kind,
        importer: args.importer,
        resolveDir: args.resolveDir,
        pluginData: ASKED,
      });
      // Another package may have it in its own node_modules; esbuild then resolves it as it would.
      return found.errors.length > 0 ? { path: args.path, namespace: NAMESPACE } : undefined;
    });
    build.onLoad({ filter: /.*/, namespace: NAMESPACE }, (args) => ({
      contents: standIn(args.path),
      loader: 'js',
    }));
  },
});
