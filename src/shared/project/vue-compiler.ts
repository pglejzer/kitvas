// The compiler of a project's own `.vue` files: `vue/compiler-sfc`, a part of the Vue 3 the project
// has installed, so its files are read as its own build reads them.

import { loadDep } from '../deps/deps.ts';

export type VueCompiler = typeof import('vue/compiler-sfc');

/** The compiler of the project's own Vue. DEPS_MISSING when the project has none. */
export const loadVueCompiler = (project: string): Promise<VueCompiler> =>
  loadDep<VueCompiler>('vue/compiler-sfc', [project]);
