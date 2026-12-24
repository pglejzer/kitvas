// The `.vue` files of a folder of a project: each with its name in the kit, what it asks the
// application for and its own words, and the types files TypeScript reads their props from.

import { joined } from '../angular/carry/packs.ts';
import { kitName } from './files.ts';
import {
  constantIn,
  defaultExport,
  keyOf,
  macrosOf,
  memberOf,
  modelOf,
  type Node,
  objectOf,
  parseSfc,
  type Sfc,
  type SfcCompiler,
  saidOf,
} from './sfc.ts';
import { givenBy, sfcTypes } from './sfc-types.ts';
import { camel } from './words.ts';

export type VueFolder = {
  components: {
    /** The file from the project's root, forward slashes. */
    path: string;
    /** Its name in the kit: a letter-and-digit name with a capital first, each once. */
    name: string;
    /** The names its template draws that no import gives, in capital form: the application registers them. */
    asks: string[];
    /** What its own comment says of it and of its props. */
    words: { description: string; props: Record<string, string> };
  }[];
  /** Kit files that hold the types of the `.vue` files, `generated/vue/<path of the file>.ts`. */
  types: { path: string; text: string }[];
  /** Files left out, with why. */
  skipped: { name: string; why: string }[];
};

export type VueFolderRequest = {
  compiler: SfcCompiler;
  /** The project's folder, absolute with forward slashes. */
  project: string;
  /** The kit's folder from the project's root. */
  kitFolder: string;
  /** The `.vue` files of the folder, from the project's root. */
  paths: string[];
  /** The text of a file of the project. */
  read: (path: string) => string | undefined;
  /** The files an import without `./` may lead to by the project's patterns, absolute. */
  aliased: (specifier: string) => string[];
};

/** A name for each file: its own, or with its folders' in front where one nearer the root has it. */
function kitNames(paths: string[]): Map<string, string> {
  const depth = (path: string): number => path.split('/').length;
  // Some systems read `Row.tsx` and `row.tsx` as one file, and `components/app.ts` is the kit's.
  const taken = new Set(['app']);
  const names = new Map<string, string>();
  const isFree = (name: string): boolean => /^[A-Z]/.test(name) && !taken.has(name.toLowerCase());
  for (const path of paths.toSorted((a, b) => depth(a) - depth(b))) {
    const parts = path.replace(/\.vue$/, '').split('/');
    if (parts.length > 1 && parts.at(-1)?.toLowerCase() === 'index') parts.pop();
    let name = parts.map((_, at) => kitName(parts.slice(-1 - at).join('/'))).find(isFree);
    for (let at = 1; name === undefined; at++) {
      if (isFree(`Component${at}`)) name = `Component${at}`;
    }
    taken.add(name.toLowerCase());
    names.set(path, name);
  }
  return names;
}

function asksOf(path: string, sfc: Sfc): string[] {
  const options = objectOf(defaultExport(sfc)?.declaration);
  const name = memberOf(options, 'name');
  const registered = objectOf(memberOf(options, 'components'))?.properties ?? [];
  const given = [
    path.slice(path.lastIndexOf('/') + 1).replace(/\.vue$/, ''),
    ...(name?.type === 'StringLiteral' ? [name.value] : []),
    ...registered.flatMap((member) => keyOf(member) ?? []),
    ...(sfc.setup === undefined ? [] : givenBy(sfc)),
  ].map(kitName);
  // `<Menu.Item>` is a member of what the script calls `Menu`.
  const isGiven = (asked: string): boolean =>
    [asked, asked.split('.')[0] ?? ''].some((one) => given.includes(kitName(one)));
  return [...new Set(sfc.asked.filter((asked) => !isGiven(asked)).map(kitName))];
}

function wordsOf(sfc: Sfc): VueFolder['components'][number]['words'] {
  const props: Record<string, string> = {};
  const take = (name: string, node: Node): void => {
    const said = saidOf(node);
    if (said !== '') props[camel(name)] = said;
  };
  const plain = defaultExport(sfc);
  const macros = sfc.setup === undefined ? [] : macrosOf(sfc.setup);
  const declared = macros.find((macro) => macro.name === 'defineProps');
  for (const object of [memberOf(objectOf(plain?.declaration), 'props'), declared?.args[0]].map(
    objectOf,
  )) {
    for (const member of object?.properties ?? []) {
      const name = keyOf(member);
      if (name !== undefined) take(name, member);
    }
  }
  for (const macro of macros) {
    if (macro.name === 'defineModel') take(modelOf(macro).name, macro.statement);
  }
  const description = [declared?.statement, plain]
    .map((node) => (node === undefined ? '' : saidOf(node)))
    .find((said) => said !== '');
  return { description: description ?? '', props };
}

/** What an import may leave out of the name of a script file, in the order it is tried. */
const SCRIPT_ENDS = ['', '.ts', '.js', '.mjs', '/index.ts', '/index.js'];

/** The name of the file `target` in an import of the file `from`, both absolute. */
function between(from: string, target: string): string {
  const folder = from.split('/').slice(0, -1);
  const parts = target.split('/');
  let same = 0;
  while (same < folder.length && folder[same] === parts[same]) same++;
  const up = folder.slice(same).map(() => '..');
  return [...(up.length === 0 ? ['.'] : up), ...parts.slice(same)].join('/');
}

export function readVueFolder(request: VueFolderRequest): VueFolder {
  const { compiler, project, kitFolder, paths, read, aliased } = request;
  const parsed = new Map<string, Sfc | { why: string }>();
  const load = (path: string): Sfc | { why: string } => {
    const known = parsed.get(path);
    if (known !== undefined) return known;
    let found: Sfc | { why: string };
    try {
      const text = read(path);
      found = text === undefined ? { why: 'cannot be read' } : parseSfc(compiler, path, text);
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      found = { why: why.split('\n')[0] ?? why };
    }
    parsed.set(path, found);
    return found;
  };

  const types = new Map<string, string>();
  const inKit = (path: string): string => joined(`${project}/-`, `${kitFolder}/${path}`);
  /** Writes the types file of `path` and of each `.vue` file it reaches; false for one not read. */
  const write = (path: string): boolean => {
    if (types.has(path)) return true;
    const sfc = load(path);
    if ('why' in sfc) return false;
    // Known before it is written: two files may reach each other.
    types.set(path, '');
    const from = inKit(`generated/vue/${path}.ts`);
    const ownFile = (specifier: string): string | undefined =>
      specifier.startsWith('.') ? joined(`${project}/${path}`, specifier) : undefined;
    /** The files of the project an import may name, from its root. */
    const targets = (specifier: string): string[] =>
      [ownFile(specifier) ?? aliased(specifier)]
        .flat()
        .filter((target) => target.startsWith(`${project}/`))
        .map((target) => target.slice(project.length + 1));
    const rebased = (specifier: string): string => {
      const component = targets(specifier)
        .filter((target) => target.endsWith('.vue'))
        .find(write);
      if (component !== undefined) return between(from, inKit(`generated/vue/${component}`));
      const own = ownFile(specifier);
      return own === undefined ? specifier : between(from, own);
    };
    const constantOf = (specifier: string, name: string): Node | undefined => {
      const files = targets(specifier).flatMap((target) => SCRIPT_ENDS.map((end) => target + end));
      for (const file of files.filter((one) => /\.(?:ts|js|mjs)$/.test(one))) {
        const text = read(file);
        if (text !== undefined) return constantIn(compiler, file, text, name);
      }
      return undefined;
    };
    types.set(path, sfcTypes(path, sfc, rebased, constantOf));
    return true;
  };

  const names = kitNames(paths);
  const folder: VueFolder = { components: [], types: [], skipped: [] };
  for (const path of paths) {
    const name = names.get(path) ?? '';
    const sfc = load(path);
    if ('why' in sfc) {
      folder.skipped.push({ name, why: sfc.why });
      continue;
    }
    write(path);
    folder.components.push({ path, name, asks: asksOf(path, sfc), words: wordsOf(sfc) });
  }
  folder.types = Array.from(types, ([path, text]) => ({ path: `generated/vue/${path}.ts`, text }));
  return folder;
}
