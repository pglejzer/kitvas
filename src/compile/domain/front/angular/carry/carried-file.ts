// The files a copy reaches the carried code by (`carry.ts`): each component's own
// (`components/<Name>.carried.js`: its class as its package wrote it, the classes of the package
// that class names, the directives of the package or of a base its view makes, and the framework's
// hooks and the root's providers the class runtime reads), the framework's stand-ins and what the
// root gives.

import { CARRIED_RUNTIME } from '../../../ir.ts';
import { frameworkText } from './framework.ts';

export const FRAMEWORK_PATH = 'components/carried/framework.js';
const ROOT_PATH = 'components/carried/root.js';

/** The import of the kit's file `to` from its file `from`. */
export function relative(from: string, to: string): string {
  const at = from.split('/').slice(0, -1);
  const target = to.split('/');
  let same = 0;
  while (same < at.length && same < target.length - 1 && at[same] === target[same]) same += 1;
  const rest = target.slice(same).join('/');
  return same === at.length ? `./${rest}` : `${'../'.repeat(at.length - same)}${rest}`;
}

/** A carried file of the kit, by its path from the kit's folder. */
export type CarriedFile = { path: string; text: string };

/** A class or a function of the package, and the kit's file that holds it. */
export type Placed = { name: string; path: string };

/**
 * The framework's stand-ins, and what the root of every copy gives: the package's root classes,
 * then what each provider function that takes nothing gives (`call`).
 */
export function sharedFiles(provided: (Placed & { call: boolean })[]): CarriedFile[] {
  const imports = provided.map(({ name, path }, at) => {
    const from = relative(ROOT_PATH, path);
    return `import { ${name} as $p${at} } from '${from}';`;
  });
  const given = provided.map(({ call }, at) => (call ? `() => $p${at}()` : `() => $p${at}`));
  return [
    { path: FRAMEWORK_PATH, text: frameworkText(relative(FRAMEWORK_PATH, CARRIED_RUNTIME)) },
    {
      path: ROOT_PATH,
      text: [
        "// Written by kitvas: what the root of every copy gives, the package's root classes, then what its provider functions give.",
        ...imports,
        '',
        `export const providers = [${given.join(', ')}];`,
        '',
      ].join('\n'),
    },
  ];
}

/**
 * The text of a component's own carried file: its class (`made`), the classes of the package its
 * class names (`parts`), the directives and pipes its view makes, by their class's name, and, for
 * one that draws a part for each item of a list (`stand.defines`), the input it is given the list by
 * (`list`): the class runtime gives each part drawn in it its item; and, for one whose view query
 * keeps the template of its own view, that query's member (`viewTemplate`): the class runtime gives
 * it that template.
 */
export function carriedText(
  made: Placed,
  parts: Placed[],
  directives: Placed[],
  list: string | undefined,
  viewTemplate: string | undefined,
): string {
  const items = list === undefined ? '' : `, items: ${JSON.stringify(list)}`;
  const template =
    viewTemplate === undefined ? '' : `, viewTemplate: ${JSON.stringify(viewTemplate)}`;
  const own = `components/${made.name}.carried.js`;
  const taken = (one: Placed, local: string): string =>
    `import { ${one.name} as ${local} } from '${relative(own, one.path)}';`;
  const directed = directives.map((one, at) => `${one.name}: $directive${at}`);
  return [
    `// The class of ${made.name} as its package wrote it, carried by kitvas: see carried/.`,
    taken(made, 'Made'),
    ...parts.map((part, at) => taken(part, `$part${at}`)),
    ...directives.map((one, at) => taken(one, `$directive${at}`)),
    `import { hooks } from '${relative(own, FRAMEWORK_PATH)}';`,
    `import { providers } from '${relative(own, ROOT_PATH)}';`,
    '',
    `export default { type: Made, hooks, providers, parts: [${parts.map((_part, at) => `$part${at}`).join(', ')}], directives: { ${directed.join(', ')} }${items}${template} };`,
    '',
  ].join('\n');
}
