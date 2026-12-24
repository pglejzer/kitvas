// The `.vue` files of a folder of a project: each with its name in the kit, what it asks the
// application for and its own words, and the types files TypeScript reads their props from.

import { joined } from '../angular/carry/packs.ts';
import { type Export, kitName } from './files.ts';
import { projectFiles } from './project.ts';
import {
  defaultExport,
  keyOf,
  macrosOf,
  memberOf,
  modelOf,
  type Node,
  objectOf,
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
    /**
     * The slots its template draws, a part of a name that is worked out as `*` (`cell-*`), and `*`
     * alone where any may be drawn; none when it has no template that is read.
     */
    slots?: string[] | undefined;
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
  /** What the project's build gives without an import: to its scripts, and to its templates to draw. */
  names: { values: Map<string, Export>; components: Map<string, Export> };
};

/**
 * A name for each file: the first the project's build gives it, else its own, or that with its
 * folders' in front where another file has it, one nearer the root first.
 */
function kitNames({ project, paths, names: { components } }: VueFolderRequest) {
  const depth = (path: string): number => path.split('/').length;
  // Some systems read `Row.tsx` and `row.tsx` as one file, and `components/app.ts` is the kit's.
  const taken = new Set(['app']);
  const names = new Map<string, string>();
  const isFree = (name: string): boolean => /^[A-Z]/.test(name) && !taken.has(name.toLowerCase());
  const give = (path: string, name: string): void => {
    taken.add(name.toLowerCase());
    names.set(path, name);
  };
  for (const [given, { from, exported }] of components) {
    const path = paths.find((one) => from === `${project}/${one}`);
    const name = kitName(given);
    if (path === undefined || exported !== 'default' || names.has(path)) continue;
    if (isFree(name)) give(path, name);
  }
  for (const path of paths.toSorted((a, b) => depth(a) - depth(b))) {
    if (names.has(path)) continue;
    const parts = path.replace(/\.vue$/, '').split('/');
    if (parts.length > 1 && parts.at(-1)?.toLowerCase() === 'index') parts.pop();
    let name = parts.map((_, at) => kitName(parts.slice(-1 - at).join('/'))).find(isFree);
    for (let at = 1; name === undefined; at++) {
      if (isFree(`Component${at}`)) name = `Component${at}`;
    }
    give(path, name);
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

/** The macros that say something of the whole component; a model has words of its own. */
const DECLARES_COMPONENT = /^(?:define(?:Props|Emits|Slots|Options|Expose)|withDefaults)$/;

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
  // A comment on top of a setup is the component's, unless it stands above a thing of its own.
  const [first] = sfc.setup?.body ?? [];
  const isOnTop =
    first?.type === 'ImportDeclaration' ||
    macros.some(({ name, statement }) => statement === first && DECLARES_COMPONENT.test(name));
  const description = [declared?.statement, plain, isOnTop ? first : undefined]
    .map((node) => (node === undefined ? '' : saidOf(node)))
    .find((said) => said !== '');
  return { description: description ?? '', props };
}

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
  const { project, kitFolder, paths } = request;
  const names = kitNames(request);
  const { load, targets, constantOf, reads } = projectFiles(request, names);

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
    const rebased = (specifier: string): string => {
      const component = targets(path, specifier)
        .filter((target) => target.endsWith('.vue'))
        .find(write);
      if (component !== undefined) return between(from, inKit(`generated/vue/${component}`));
      return specifier.startsWith('.')
        ? between(from, joined(`${project}/${path}`, specifier))
        : specifier;
    };
    const constants = { get: (name: string) => constantOf(path, sfc, name) };
    types.set(path, sfcTypes(path, sfc, rebased, constants, reads(path)));
    return true;
  };

  const folder: VueFolder = { components: [], types: [], skipped: [] };
  for (const path of paths) {
    const name = names.get(path) ?? '';
    const sfc = load(path);
    if ('why' in sfc) {
      folder.skipped.push({ name, why: sfc.why });
      continue;
    }
    write(path);
    const slots = reads(path)?.slotNames;
    folder.components.push({ path, name, asks: asksOf(path, sfc), words: wordsOf(sfc), slots });
  }
  folder.types = Array.from(types, ([path, text]) => ({ path: `generated/vue/${path}.ts`, text }));
  return folder;
}
