// An invented Vue package held in memory.

import type { PackageSource } from '../../../../src/compile/ports/source.ts';

export const NAME = '@acme/widgets';

/** A package of `manifest` and `files`, held in memory. */
export function packageOf(manifest: object, files: Record<string, string> = {}): PackageSource {
  const all: Record<string, string> = {
    ...files,
    'package.json': JSON.stringify({ name: NAME, version: '1.0.0', ...manifest }),
  };
  return {
    name: NAME,
    version: '1.0.0',
    list: (folder) => {
      const under = folder === '' ? '' : `${folder}/`;
      const names = Object.keys(all)
        .filter((path) => path.startsWith(under))
        .map((path) => path.slice(under.length).split('/')[0] ?? '');
      return [...new Set(names)].sort();
    },
    read: (path) => all[path],
  };
}
