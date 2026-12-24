// The types file of one invented `.vue` file, in a project that holds others beside it.

import assert from 'node:assert/strict';
import * as compiler from 'vue/compiler-sfc';
import { readVueFolder } from '../../../../src/compile/index.ts';

type Names = Parameters<typeof readVueFolder>[0]['names'];
export const NO_NAMES: Names = { values: new Map(), components: new Map() };

/**
 * What is read of `src/ui/`, in a project at `/work/app` that holds `card` as `src/ui/Card.vue` and
 * `beside`, and whose build gives `names`.
 */
export function folderOf(card: string, beside: Record<string, string> = {}, names = NO_NAMES) {
  const files: Record<string, string> = { 'src/ui/Card.vue': card, ...beside };
  const folder = readVueFolder({
    compiler,
    project: '/work/app',
    kitFolder: '.kitvas/kits/acme',
    paths: Object.keys(files).filter((path) => /^src\/ui\/.*\.vue$/.test(path)),
    read: (path) => files[path],
    aliased: (name) => (name.startsWith('@/') ? [`/work/app/src/${name.slice(2)}`] : []),
    names,
  });
  assert.deepEqual(folder.skipped, []);
  return folder;
}

/** The types file of `card`. */
export const typesOf = (...given: Parameters<typeof folderOf>): string =>
  folderOf(...given).types.find(({ path }) => path === 'generated/vue/src/ui/Card.vue.ts')?.text ??
  '';

/** The line of each prop of `card` that holds an object or a list, as the types file writes it. */
export const shapesIn = (...given: Parameters<typeof typesOf>): string[] =>
  typesOf(...given)
    .split('\n')
    .filter((line) => /\b(?:Object|Array)\b/.test(line))
    .map((line) => line.trim());
