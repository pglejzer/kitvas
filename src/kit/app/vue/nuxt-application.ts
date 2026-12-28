// What the application of a Nuxt project is given. Its code calls no `createApp`: Nuxt's build does,
// and the type file it writes lists the plugins.

import { posix } from 'node:path';
import type { AppUse } from '../../../compile/index.ts';
import { readNuxtConfig } from '../../../shared/index.ts';
import type { ProjectSetup } from '../../ports/project-files.ts';

const TYPES = '.nuxt/types';
const PLUGIN = /\btypeof\s+import\(\s*["']([^"']+)["']\s*\)/g;
/** A plugin of Nuxt itself but one of its head: its router and its payload are of a page it serves. */
const OF_SERVED_PAGE = /(?:^|\/)node_modules\/nuxt\/(?!dist\/head\/)/;
const ROOTS = ['app/app.vue', 'app.vue'];

/**
 * As `applicationOf` answers for any other project; undefined for one that Nuxt did not prepare.
 * `project`: the way to the project's folder from the file that gives them again.
 */
export function nuxtApplication(
  files: Pick<ProjectSetup, 'readBytes'>,
  project: string,
): { uses: AppUse[]; roots: string[] } | undefined {
  const read = (path: string): string | undefined => {
    const bytes = files.readBytes(path);
    return bytes && new TextDecoder().decode(bytes);
  };
  const listed = read(`${TYPES}/plugins.d.ts`);
  if (listed === undefined) return undefined;
  const root = project.replaceAll('\\', '/');
  const plugins = Array.from(listed.matchAll(PLUGIN), ([, path = '']) => posix.join(TYPES, path))
    .filter((path) => !posix.basename(path).includes('.server') && !OF_SERVED_PAGE.test(path))
    .map((path, at) => ({ name: `plugin${at + 1}`, from: posix.join(root, path) }));
  const config = JSON.stringify(readNuxtConfig(read)?.publicConfig ?? {});
  const use = {
    imports: [
      "import { nuxt } from 'kitvas-nuxt';",
      ...plugins.map(({ name, from }) => `import ${name} from ${JSON.stringify(from)};`),
    ],
    consts: [],
    given: `nuxt({ config: ${config}, plugins: [${plugins.map(({ name }) => name).join(', ')}] })`,
  };
  return { uses: [use], roots: ROOTS.map((path) => `${root}/${path}`) };
}
