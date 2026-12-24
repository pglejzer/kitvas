// The files of a Vue kit, of a package or a folder: one for each component and for each thing a
// person calls, and the plugins an application gives.

import type { VueFacts } from './facts.ts';
import type { VueFolder } from './folder.ts';
import type { VueWords } from './words.ts';

/** A call `app.use(...)` of the project's own code: its imports and constants as `ProviderCall` has them, and the text between the brackets. */
export type AppUse = { imports: string[]; consts: string[]; given: string };

/** A component of a folder of the project; `from` imports its file from the kit's `components/`. */
export type FolderFile = Pick<VueFolder['components'][number], 'name' | 'path' | 'asks'> & {
  from: string;
};

type Source = { name: string; version: string };

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** The name the project's application registers a component under. */
const REGISTERED = /\.component\(\s*['"`]([^'"`]+)/g;

/** The import of one export of a module, under the name `local`. */
function importOf({ exported, from }: { exported: string; from: string }, local: string): string {
  if (exported === 'default') return `import ${local} from '${from}';`;
  const taken = IDENTIFIER.test(exported) ? exported : JSON.stringify(exported);
  return `import { ${exported === local ? local : `${taken} as ${local}`} } from '${from}';`;
}

/** A component's name as a kit takes it: letters and digits, a capital first. */
export const kitName = (name: string): string =>
  name
    .split(/[^A-Za-z0-9]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

const specifierOf = (line: string): string => /(['"])([^'"]*)\1;$/.exec(line)?.[2] ?? '';

/** `asked`: the components of a folder that its templates draw and nothing imports or registers. */
function appFile(
  source: Source,
  facts: VueFacts,
  uses: AppUse[],
  asked: FolderFile[] | undefined,
): string {
  const of = asked === undefined ? `${source.name} ${source.version}` : source.name;
  const to = asked === undefined ? 'package' : 'folder';
  const header = `// Compiled from ${of}: what an application gives the ${to}.`;
  // A default export has no name of its own: two of them must not clash.
  const plugins = facts.plugins.map((plugin, at) => ({
    ...plugin,
    local: plugin.exported === 'default' ? `plugin${at + 1}` : plugin.exported,
  }));
  // The project knows what its application gives: its uses replace every plugin.
  const given =
    uses.length > 0
      ? uses.map((use) => use.given)
      : plugins.map((plugin) => (plugin.make ? `${plugin.local}()` : plugin.local));
  // The names of the project's own imports are not known here: a number clashes with none.
  const registered = (asked ?? []).map((one, at) => ({ ...one, local: `component${at + 1}` }));
  if (given.length === 0 && registered.length === 0) return `${header}\nexport {};\n`;
  const imports = new Set([
    "import { app } from 'kitvas-vue';",
    ...(uses.length > 0
      ? uses.flatMap((use) => use.imports)
      : plugins.map((plugin) => importOf(plugin, plugin.local))),
    ...registered.map(({ from, local }) => importOf({ exported: 'default', from }, local)),
  ]);
  const consts = new Set(uses.flatMap((use) => use.consts));
  const blocks = [
    [...imports].sort((a, b) => specifierOf(a).localeCompare(specifierOf(b))),
    [...consts],
    [
      ...given.map((one) => `app.use(${one});`),
      ...registered.map(
        ({ name, local }) => `app.use((app) => app.component('${name}', ${local} as never));`,
      ),
    ],
  ];
  const body = blocks.filter((block) => block.length > 0).map((block) => block.join('\n'));
  return `${header}\n${body.join('\n\n')}\n`;
}

/** The file of one call: a composable as a React hook, any other function passed on. */
function callFile(source: Source, { exported, from, kind }: VueFacts['calls'][number]): string {
  const isHook = kind === 'hook';
  const lines = [
    `// Compiled from \`${exported}\` of ${source.name} ${source.version}.`,
    ...(isHook
      ? [importOf({ exported, from }, 'Own'), "import { onHook } from 'kitvas-vue';"]
      : []),
    "import './app';",
    '',
    isHook ? `export const ${exported} = onHook(Own);` : `export { ${exported} } from '${from}';`,
    '',
  ];
  return lines.join('\n');
}

/**
 * `components/<Name>.tsx` for each component, of two with one name the first, `components/<name>.ts`
 * for each call whose name none of them has, and `components/app.ts`. `folder`: the files of the
 * components, when they are a folder's and no package's.
 */
export function vueFiles(
  source: Source,
  facts: VueFacts,
  uses: AppUse[],
  words: VueWords,
  folder?: FolderFile[],
): { path: string; text: string }[] {
  const files = new Map<string, string>();
  for (const component of facts.components) {
    const name = kitName(component.name);
    const path = `components/${name}.tsx`;
    if (files.has(path)) continue;
    // The types of a package may name fewer slots than its code draws or its documentation tells
    // of, and fewer events.
    const content = words[name]?.props.children === undefined ? [] : ['default'];
    const [slots, events] = [new Set([...component.slots, ...content]), component.events].map(
      (names) => Array.from(names, (one) => `'${one}'`).join(' | ') || 'never',
    );
    const file = folder?.find((one) => one.name === name);
    // TypeScript reads no `.vue` file: its types stand in a file of the kit.
    const [of, imports, types, own] = file
      ? [
          file.path,
          [
            importOf({ exported: 'default', from: file.from }, 'Own'),
            `import type Types from '../generated/vue/${file.path}';`,
          ],
          'Types',
          'Own as never',
        ]
      : [`${source.name} ${source.version}`, [importOf(component, 'Own')], 'Own', 'Own'];
    const lines = [
      `// Compiled from \`${component.name}\` of ${of}.`,
      ...imports,
      "import { onReact } from 'kitvas-vue';",
      "import './app';",
      '',
      `export const ${name} = onReact<typeof ${types}, ${slots}, ${events}>(${own});`,
      '',
    ];
    files.set(path, lines.join('\n'));
  }
  // An import has no file ending, and some systems read `Tip` and `tip` as one name.
  const taken = new Set(['app', ...facts.components.map((one) => kitName(one.name).toLowerCase())]);
  for (const call of facts.calls) {
    const name = call.exported.toLowerCase();
    if (taken.has(name)) continue;
    taken.add(name);
    files.set(`components/${call.exported}.ts`, callFile(source, call));
  }
  const asks = new Set(folder?.flatMap((one) => one.asks));
  const registered = new Set(
    uses.flatMap((use) =>
      Array.from(use.given.matchAll(REGISTERED), ([, one = '']) => kitName(one)),
    ),
  );
  const asked = folder?.filter(
    ({ name }) =>
      asks.has(name) && !registered.has(name) && facts.components.some((one) => one.name === name),
  );
  files.set('components/app.ts', appFile(source, facts, uses, asked));
  return Array.from(files, ([path, text]) => ({ path, text }));
}
