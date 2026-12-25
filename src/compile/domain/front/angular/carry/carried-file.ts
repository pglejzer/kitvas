// The files a copy reaches the carried code by (`carry.ts`): each module's (`moduleText`), each
// component's own (`components/<Name>.carried.js`: its class as its package wrote it, the classes of the package
// that class names, the directives of the package or of a base its view makes, and the framework's
// hooks and the root's providers the class runtime reads), the framework's stand-ins and what the
// root gives.

import { CARRIED_RUNTIME } from '../../../ir.ts';
import type { Kept } from './found.ts';
import { frameworkText } from './framework.ts';

/** The flag the framework's code reads to know it runs for development: off in a copy. */
export const DEV_FLAG = 'ngDevMode';
const FRAMEWORK_PATH = 'components/carried/framework.js';
const ROOT_PATH = 'components/carried/root.js';

/** The import of the kit's file `to` from its file `from`. */
function relative(from: string, to: string): string {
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
 * then what each provider function that needs no argument gives (`call`).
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
 * The text of the carried file at `path` of one module of the package (`from`: the package and the
 * module's file): what it takes from the runtime, the framework's stand-ins, the other modules
 * (`pathOf`, by their key) and the packages installed beside, `$absent` for what it cannot, then
 * what it declares.
 */
export function moduleText(
  path: string,
  from: string,
  own: Kept,
  declared: string[],
  pathOf: (key: string) => string,
): string {
  const takes = new Map<string, string[]>();
  for (const [local, { key, name }] of own.imports)
    takes.set(key, [...(takes.get(key) ?? []), local === name ? name : `${name} as ${local}`]);
  // The framework's namespace is the stand-ins' module as a whole.
  const named = [...own.framework].filter(([, name]) => name !== '*');
  const whole = [...own.framework].filter(([, name]) => name === '*').map(([local]) => local);
  const framework = named.map(([local, name]) => (local === name ? name : `${name} as ${local}`));
  return [
    `// Carried by kitvas from ${from}: the package's own code as a copy runs it.`,
    `import { $absent, $done, $fail, $field, $import, $settle, $step, $value } from '${relative(path, CARRIED_RUNTIME)}';`,
    ...(framework.length === 0
      ? []
      : [`import { ${framework.join(', ')} } from '${relative(path, FRAMEWORK_PATH)}';`]),
    ...whole.map((local) => `import * as ${local} from '${relative(path, FRAMEWORK_PATH)}';`),
    ...[...takes].map(
      ([key, names]) => `import { ${names.join(', ')} } from '${relative(path, pathOf(key))}';`,
    ),
    ...[...own.installed].map(([local, { from: spec, name }]) =>
      name === '*'
        ? `import * as ${local} from '${spec}';`
        : `import { ${local === name ? name : `${name} as ${local}`} } from '${spec}';`,
    ),
    ...[...own.absent].map((name) => `const ${name} = $absent;`),
    ...(own.dev ? [`const ${DEV_FLAG} = false;`] : []),
    '',
    // A module loaded when the code asks is not carried: `$import` loads nothing.
    ...declared.map((one) => one.replace(/(?<![\w$.])import\(/g, () => '$import(')),
    '',
    `export { ${[...own.names].join(', ')} };`,
    '',
  ].join('\n');
}

/**
 * The text of a component's own carried file: its class (`made`), the classes of the package its
 * class names (`parts`), the directives and pipes its view makes, by their class's name, and, for
 * one that draws a part for each item of a list (`stand.defines`), the input it is given the list by
 * (`list`): the class runtime gives each part drawn in it its item; and, for one whose view query
 * keeps the template of its own view, that query's member (`viewTemplate`): the class runtime gives
 * it that template; that its code can make components of the package (`opens`); for one with
 * several tags, the directives each tag alone brings (`onTag`): the class runtime makes them with it;
 * and, for one on a plain field that asks for the form's directive there, which of `directives` that
 * is (`form`): the class runtime makes it before the class where the copy is given a form's value.
 */
export function carriedText(
  made: Placed,
  parts: Placed[],
  directives: Placed[],
  list: string | undefined,
  viewTemplate: string | undefined,
  opens: boolean,
  onTag: Record<string, string[]> | undefined,
  form?: string,
): string {
  const items = list === undefined ? '' : `, items: ${JSON.stringify(list)}`;
  const template =
    viewTemplate === undefined ? '' : `, viewTemplate: ${JSON.stringify(viewTemplate)}`;
  const own = `components/${made.name}.carried.js`;
  const taken = (one: Placed, local: string): string =>
    `import { ${one.name} as ${local} } from '${relative(own, one.path)}';`;
  const directed = directives.map((one, at) => `${one.name}: $directive${at}`);
  const brought = Object.entries(onTag ?? {}).map(([tag, names]) => {
    const made = directives.flatMap((one, at) =>
      names.includes(one.name) ? [`$directive${at}`] : [],
    );
    return `${JSON.stringify(tag)}: [${made.join(', ')}]`;
  });
  const tagged = brought.length === 0 ? '' : `, onTag: { ${brought.join(', ')} }`;
  const formed = form === undefined ? '' : `, form: ${JSON.stringify(form)}`;
  return [
    `// The class of ${made.name} as its package wrote it, carried by kitvas: see carried/.`,
    taken(made, 'Made'),
    ...parts.map((part, at) => taken(part, `$part${at}`)),
    ...directives.map((one, at) => taken(one, `$directive${at}`)),
    `import { hooks } from '${relative(own, FRAMEWORK_PATH)}';`,
    `import { providers } from '${relative(own, ROOT_PATH)}';`,
    '',
    `export default { type: Made, hooks, providers, parts: [${parts.map((_part, at) => `$part${at}`).join(', ')}], directives: { ${directed.join(', ')} }${items}${template}${opens ? ', opens: true' : ''}${tagged}${formed} };`,
    '',
  ].join('\n');
}
