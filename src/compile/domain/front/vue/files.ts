// The files of a Vue kit: one for each component, and the plugins an application gives the package.

import type { VueFacts } from './facts.ts';
import type { VueWords } from './words.ts';

/** A call `app.use(...)` of the project's own code: its imports and constants as `ProviderCall` has them, and the text between the brackets. */
export type AppUse = { imports: string[]; consts: string[]; given: string };

type Source = { name: string; version: string };

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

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

function appFile(source: Source, facts: VueFacts, uses: AppUse[]): string {
  const header = `// Compiled from ${source.name} ${source.version}: what an application gives the package.`;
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
  if (given.length === 0) return `${header}\nexport {};\n`;
  const imports = new Set([
    "import { app } from 'kitvas-vue';",
    ...(uses.length > 0
      ? uses.flatMap((use) => use.imports)
      : plugins.map((plugin) => importOf(plugin, plugin.local))),
  ]);
  const consts = new Set(uses.flatMap((use) => use.consts));
  const blocks = [
    [...imports].sort((a, b) => specifierOf(a).localeCompare(specifierOf(b))),
    [...consts],
    given.map((one) => `app.use(${one});`),
  ];
  const body = blocks.filter((block) => block.length > 0).map((block) => block.join('\n'));
  return `${header}\n${body.join('\n\n')}\n`;
}

/** `components/<Name>.tsx` for each component, of two with one name the first, and `components/app.ts`. */
export function vueFiles(
  source: Source,
  facts: VueFacts,
  uses: AppUse[],
  words: VueWords,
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
    const lines = [
      `// Compiled from \`${component.name}\` of ${source.name} ${source.version}.`,
      importOf(component, 'Own'),
      "import { onReact } from 'kitvas-vue';",
      "import './app';",
      '',
      `export const ${name} = onReact<typeof Own, ${slots}, ${events}>(Own);`,
      '',
    ];
    files.set(path, lines.join('\n'));
  }
  files.set('components/app.ts', appFile(source, facts, uses));
  return Array.from(files, ([path, text]) => ({ path, text }));
}
