// The files of a Vue kit, of a package or a folder: one for each component and for each thing a
// person calls, and the plugins an application gives.

import type { VueFacts } from './facts.ts';
import type { VueFolder } from './folder.ts';
import { formText } from './handed.ts';
import type { VueWords } from './words.ts';

/** A call `app.use(...)` of the project's own code: its imports and constants as `ProviderCall` has them, and the text between the brackets. */
export type AppUse = { imports: string[]; consts: string[]; given: string };

/** A component of a folder of the project; `from` imports its file from the kit's `components/`. */
type FolderFile = Pick<VueFolder['components'][number], 'name' | 'path' | 'asks' | 'slots'> & {
  from: string;
};

/** An export of a module, `from` as an import of it names it, or the absolute path of its file. */
export type Export = { from: string; exported: string };

export type VueFolderFiles = {
  /** The files of the components. */
  files: FolderFile[];
  /** What the project's build gives its templates without an import, by the name they draw. */
  given: Map<string, Export>;
  /** The `.vue` file whose sheets dress every page of the application. */
  sheets: string | undefined;
};

type Source = { name: string; version: string };

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** The name the project's application registers a component under. */
const REGISTERED = /\.component\(\s*['"`]([^'"`]+)/g;

/** The import of one export of a module, under the name `local`. */
function importOf({ exported, from }: Export, local: string): string {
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

/**
 * The components the templates of a folder draw and nothing imports or registers: what the project's
 * build gives for the name, else the component of the folder that has it, when it runs.
 */
function askedOf(
  { files, given }: VueFolderFiles,
  facts: VueFacts,
  uses: AppUse[],
): ({ name: string } & Export)[] {
  const registered = new Set(
    uses.flatMap((use) =>
      Array.from(use.given.matchAll(REGISTERED), ([, one = '']) => kitName(one)),
    ),
  );
  return [...new Set(files.flatMap((one) => one.asks))].flatMap((name) => {
    if (registered.has(name)) return [];
    const known = given.get(name);
    const file = files.find((one) => (known ? one.from === known.from : one.name === name));
    if (file === undefined) return known ? [{ name, ...known }] : [];
    const runs = facts.components.some((one) => one.name === file.name);
    return runs ? [{ name, exported: 'default', from: file.from }] : [];
  });
}

function appFile(
  source: Source,
  facts: VueFacts,
  uses: AppUse[],
  folder: VueFolderFiles | undefined,
): string {
  const of = folder === undefined ? `${source.name} ${source.version}` : source.name;
  const to = folder === undefined ? 'package' : 'folder';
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
  const registered = (folder ? askedOf(folder, facts, uses) : []).map((one, at) => ({
    ...one,
    local: `component${at + 1}`,
  }));
  const sheets = folder?.sheets === undefined ? [] : [`import '${folder.sheets}?style';`];
  if (given.length === 0 && registered.length === 0) {
    return `${header}\n${sheets[0] ?? 'export {};'}\n`;
  }
  const imports = new Set([
    "import { app } from 'kitvas-vue';",
    ...(uses.length > 0
      ? uses.flatMap((use) => use.imports)
      : plugins.map((plugin) => importOf(plugin, plugin.local))),
    ...registered.map((one) => importOf(one, one.local)),
  ]);
  const consts = new Set(uses.flatMap((use) => use.consts));
  const blocks = [
    [...sheets, ...[...imports].sort((a, b) => specifierOf(a).localeCompare(specifierOf(b)))],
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
    "import './vue-app';",
    '',
    isHook ? `export const ${exported} = onHook(Own);` : `export { ${exported} } from '${from}';`,
    '',
  ];
  return lines.join('\n');
}

/** The name of a slot or an event as a type; `*` alone stands for any slot. */
const nameText = (name: string): string =>
  name !== '*' && name.includes('*') ? formText(name) : `'${name}'`;

/** What a prop declared with a constructor takes. */
const TYPE_OF = new Map([
  ['Boolean', 'boolean'],
  ['String', 'string'],
  ['Number', 'number'],
  ['Array', 'unknown[]'],
  ['Object', 'object'],
  // Read off a method, so that a person may type the arguments.
  ['Function', "{ call(...args: unknown[]): unknown }['call']"],
]);

/** Props a component declares at run time, as a type. */
function declaredType(props: VueFacts['components'][number]['props']): string {
  const members = props.map(({ name, types, required }) => {
    const type = types.map((one) => TYPE_OF.get(one) ?? 'unknown').join(' | ');
    return `'${name}'${required ? '' : '?'}: ${type || 'unknown'}`;
  });
  return `{ ${members.join('; ')} }`;
}

/**
 * `components/<Name>.tsx` for each component, of two with one name the first, `components/<name>.ts`
 * for each call whose name none of them has, and `components/vue-app.ts`. `folder`: of components that are
 * a folder's and no package's.
 */
export function vueFiles(
  source: Source,
  facts: VueFacts,
  uses: AppUse[],
  words: VueWords,
  folder?: VueFolderFiles,
): { path: string; text: string }[] {
  const files = new Map<string, string>();
  for (const component of facts.components) {
    const name = kitName(component.name);
    const path = `components/${name}.tsx`;
    if (files.has(path)) continue;
    const file = folder?.files.find((one) => one.name === name);
    // The types of a package may name fewer slots than its code draws or its documentation tells
    // of, and fewer events. A template says more of its slots than its code when it runs.
    const drawn = file?.slots ?? component.slots;
    const content = words[name]?.props.children === undefined ? [] : ['default'];
    const [slots, events] = [new Set([...drawn, ...content]), component.events].map(
      (names) => Array.from(names, nameText).join(' | ') || 'never',
    );
    const { props, inherited } = component;
    const isDeclaring = file === undefined && props.length > 0;
    // TypeScript reads no `.vue` file: its types stand in a file of the kit, and may not reach a base.
    // A package may type its slots only where it registers the component for templates, and may ship
    // no types of the component at all.
    const [of, imports, types, own, more] = file
      ? [
          file.path,
          [
            importOf({ exported: 'default', from: file.from }, 'Own'),
            `import type Types from '../generated/vue/${file.path}';`,
          ],
          'Types',
          'Own as never',
          inherited.length > 0
            ? `, ${declaredType(props.filter((one) => inherited.includes(one.name)))}`
            : '',
        ]
      : [
          `${source.name} ${source.version}`,
          [importOf(component, 'Own')],
          'Own',
          'Own',
          `, ${isDeclaring ? `Untyped<typeof Own, ${declaredType(props)}>` : 'unknown'}, ${Array.from(new Set([component.name, component.exported]), nameText).join(' | ')}`,
        ];
    const lines = [
      `// Compiled from \`${component.name}\` of ${of}.`,
      ...imports,
      `import { onReact${isDeclaring ? ', type Untyped' : ''} } from 'kitvas-vue';`,
      "import './vue-app';",
      '',
      `export const ${name} = onReact<typeof ${types}, ${slots}, ${events}${more}>(${own});`,
      '',
    ];
    files.set(path, lines.join('\n'));
  }
  // An import has no file ending, and some systems read `Tip` and `tip` as one name.
  const taken = new Set(facts.components.map((one) => kitName(one.name).toLowerCase()));
  for (const call of facts.calls) {
    const name = call.exported.toLowerCase();
    if (taken.has(name)) continue;
    taken.add(name);
    files.set(`components/${call.exported}.ts`, callFile(source, call));
  }
  files.set('components/vue-app.ts', appFile(source, facts, uses, folder));
  return Array.from(files, ([path, text]) => ({ path, text }));
}
