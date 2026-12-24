// The tsconfig kitvas writes to read code with React's types: a draft's types check and the
// type reader of the compiler.

import { realpathSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { resolveDep } from '../deps/deps.ts';
import { packageDirFrom } from '../env/packages.ts';
import { PLUGIN_ROOT } from '../env/paths.ts';
import type { ProjectResolve } from './resolve.ts';

/** Style and asset imports as modules, for every check: drafts and kits, built-in or not. */
export const ASSETS = join(PLUGIN_ROOT, 'client', 'types', 'assets.d.ts');

/** React's types: the project's own when it has them, so its components and the draft agree. */
export function reactTypesDir(roots: string[], project: string | undefined): string {
  if (project !== undefined) {
    const own = packageDirFrom(project, '@types/react');
    if (own !== undefined) return own;
  }
  return dirname(resolveDep('@types/react/package.json', roots));
}

/**
 * What the kit of a Vue package imports, in a project that has Vue: `kitvas-vue`, whose types read
 * the project's own `vue`.
 */
export function vuePaths(project: string): Record<string, string[]> {
  const vue = packageDirFrom(project, 'vue');
  if (vue === undefined) return {};
  const files = [join(PLUGIN_ROOT, 'client', 'vue', 'api.d.ts'), realpathSync.native(vue)];
  const [types = '', own = ''] = files.map((file) => file.split(sep).join('/'));
  return { 'kitvas-vue': [types], vue: [own] };
}

export type TypesConfigInput = {
  /** Absolute path of the file that is read: a draft's src/tsx/index.tsx, or a probe. */
  entry: string;
  /** Absolute path of the kit's entry file; without it there is no `@kit`. */
  kitEntry?: string | undefined;
  /** Absolute folder of the @types/react package. */
  reactTypes: string;
  /** Absolute path of `client/types/assets.d.ts`: style and asset imports as modules. */
  assets: string;
  /** How the project of a project kit finds its files and types (ADR 0092). */
  project?: ProjectResolve | undefined;
};

/** Names kitvas points at its own files; a project's entries for them are dropped. */
const OWN_NAMES = /^(?:@kit|react)(?:\/|$)/;

/**
 * The entry and the asset types are listed, and the sections and the kit come in by imports. A
 * project adds its import patterns and the type files its own check reads without an import (a
 * module it widens, a global it declares), so its components mean here what they mean there.
 */
export function typesConfig({ entry, kitEntry, reactTypes, assets, project }: TypesConfigInput) {
  const react = (file: string): string[] => [`${reactTypes}/${file}`];
  const paths = Object.entries(project?.paths ?? {}).filter(([name]) => !OWN_NAMES.test(name));
  const types = project?.types;
  return {
    compilerOptions: {
      noEmit: true,
      strict: true,
      target: 'ES2024',
      lib: ['ES2024', 'DOM', 'DOM.Iterable'],
      module: 'preserve',
      moduleResolution: 'bundler',
      jsx: 'react-jsx',
      allowImportingTsExtensions: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      // Style sheets imported for their effect are the bundler's business, not tsc's.
      noUncheckedSideEffectImports: false,
      types: [],
      paths: {
        // The project's first, so `@/lib/utils` in its components resolves as in the project.
        ...Object.fromEntries(paths),
        ...(kitEntry === undefined ? {} : { '@kit': [kitEntry] }),
        react: react('index.d.ts'),
        'react/jsx-runtime': react('jsx-runtime.d.ts'),
        'react/jsx-dev-runtime': react('jsx-dev-runtime.d.ts'),
      },
    },
    files: [entry, assets, ...(types?.files ?? [])],
    // Patterns, so tsc finds the files; a project without type files of its own adds none.
    ...(types === undefined || types.include.length === 0
      ? {}
      : { include: types.include, exclude: types.exclude }),
  };
}
