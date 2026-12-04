// The package's own class code carried into the copies of its components. A component's open
// member its class (or a class it extends) defines without reading anything that cannot be carried
// is answered by that code in the copy; the copy keeps the measured value for when it fails. What
// is carried: each class, function and value at a module's top those classes need, from the
// package and its bases, one file per module (`components/carried/<package>/<module>.js`, kept
// apart so their names never meet); the framework's few objects on the kit's runtime
// (`framework.js`); and what every copy's root gives (`root.js`): the classes of the package the
// root provides, and what each provider function of its entry points that takes no argument gives,
// as the package's own run is given. Anything else a carried piece names from a module (one of a
// package that is not read, one of the framework the runtime has no stand-in for) is `$absent`:
// using it throws, and the runtime loses what the piece would have set.

import { CARRIED_RUNTIME, childLists, type IrComponent, type IrNode } from '../../../ir.ts';
import type { PackageSource } from '../../../source.ts';
import { entriesOf, modulesOf } from '../read-package.ts';
import { CARRIED_NAMES, frameworkText } from './framework.ts';
import { type Declaration, type Module, readModule } from './module.ts';
import {
  carriedClass,
  effectsIn,
  inputsIn,
  queriedIn,
  readsIn,
  type Shaped,
  shapeOf,
  writtenIn,
} from './rewrite.ts';
import { closing, ID, listed, masked, namesIn } from './script.ts';

/** A carried file of the kit, by its path from the kit's folder. */
type CarriedFile = { path: string; text: string };

const FRAMEWORK_PATH = 'components/carried/framework.js';
const ROOT_PATH = 'components/carried/root.js';
/** The flag the framework's code reads to know it runs for development: off in a copy. */
const DEV_FLAG = 'ngDevMode';
const IDENTIFIER = new RegExp(`^${ID}$`, 'u');
const BASE = new RegExp(String.raw`^class\s+${ID}\s+extends\s+(${ID})\s*\{`, 'u');
const EXTENDS = new RegExp(String.raw`^class\s+${ID}\s+extends\b`, 'u');
const PROVIDER = /^provide[A-Z]/;

type Pack = { name: string; files: Map<string, string>; entries: Map<string, string> };
type Read = { pack: number; file: string; module: Module };
type Found =
  | { kind: 'declared'; key: string; name: string }
  | { kind: 'framework'; name: string }
  | { kind: 'installed'; from: string; name: string }
  | { kind: 'absent' }
  | { kind: 'global' };
/** What a module's carried file keeps: its names, and what it takes for each name it reads. */
type Kept = {
  names: Set<string>;
  imports: Map<string, { key: string; name: string }>;
  framework: Map<string, string>;
  /** What it takes from a package installed beside the package, as its own code takes it. */
  installed: Map<string, { from: string; name: string }>;
  absent: Set<string>;
  dev: boolean;
};

/** The package a specifier of one names: `@scope/name` or `name`, before any path in it. */
function packageNamed(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec);
}

const ABSENT: Found = { kind: 'absent' };
const GLOBAL: Found = { kind: 'global' };

/** A package's modules by file, and the module of each entry point by its name. */
function packOf(source: PackageSource): Pack {
  const files = new Map(modulesOf(source).map(({ file, text }) => [file, text] as const));
  const entries = new Map([...entriesOf(source)].map(([file, entry]) => [entry, file] as const));
  // A package whose manifest names no entry point is its own one: its first module.
  const first = [...files.keys()].find((file) => !file.startsWith('fesm2022/_'));
  if (entries.size === 0 && first !== undefined) entries.set(source.name, first);
  return { name: source.name, files, entries };
}

/** A module of the packs, by the index of its pack and its file. */
const keyOf = (pack: number, file: string): string => `${pack}:${file}`;

/**
 * The specifiers of the framework (the module the declarations of the package hand themselves),
 * and the modules, by key, that import it so, as a build writes each module that declares one.
 */
function coreOf(packs: Pack[]): { specs: Set<string>; modules: Set<string> } {
  const specs = new Set<string>();
  const modules = new Set<string>();
  packs.forEach(({ files }, pack) => {
    for (const [file, text] of files)
      for (const [, local, from = ''] of text.matchAll(
        /import \* as ([\w$]+) from ['"]([^'"]+)['"]/g,
      ))
        if (text.includes(`ngImport: ${local}`)) {
          specs.add(from);
          modules.add(keyOf(pack, file));
        }
  });
  return { specs, modules };
}

/** The path `spec` names from the module `file`, both paths of one package. */
function joined(file: string, spec: string): string {
  const parts = file.split('/').slice(0, -1);
  for (const part of spec.split('/'))
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  return parts.join('/');
}

/** The import of the kit's file `to` from its file `from`. */
function relative(from: string, to: string): string {
  const at = from.split('/').slice(0, -1);
  const target = to.split('/');
  let same = 0;
  while (same < at.length && same < target.length - 1 && at[same] === target[same]) same += 1;
  const rest = target.slice(same).join('/');
  return same === at.length ? `./${rest}` : `${'../'.repeat(at.length - same)}${rest}`;
}

/** The names a template gives its elements (`ref`), wherever they stand. */
const namedIn = (nodes: IrNode[]): string[] =>
  nodes.flatMap((node) => [
    ...((node.kind === 'element' || node.kind === 'component') && node.ref !== undefined
      ? [node.ref]
      : []),
    ...childLists(node).flatMap(namedIn),
  ]);

/** Whether the function `code` takes no argument it must be given (`length` 0). */
function takesNone(code: string): boolean {
  const open = code.indexOf('(');
  const [first] = open < 0 ? [] : listed(code, open + 1, closing(code, open));
  if (first === undefined) return true;
  const param = code.slice(first.start, first.end).replace(/\{[^}]*\}|\[[^\]]*\]/g, '');
  return param.startsWith('...') || param.includes('=');
}

/** Whether the class `text` (`shaped` its shape) says the root provides it. */
function rootProvided(text: string, shaped: Shaped): boolean {
  const own = shaped.members.find((one) => one.isStatic && one.name === 'ɵprov');
  if (own === undefined) return false;
  const declared = text.slice(own.span.start, own.span.end);
  if (/providedIn:\s*['"]root['"]/.test(declared)) return true;
  return declared.includes('ɵɵngDeclareService(') && !/autoProvided:\s*false/.test(declared);
}

/**
 * Each component of `components` whose package's code can answer an open member, with
 * `carried`, and the carried files they share. `sources`: the package, then its bases.
 */
export function carriedOf(
  sources: PackageSource[],
  components: IrComponent[],
): { components: IrComponent[]; files: CarriedFile[] } {
  const packs = sources.map(packOf);
  const { specs: core, modules: built } = coreOf(packs);
  const reads = new Map<string, Read | undefined>();
  const readOf = (key: string): Read | undefined => {
    if (reads.has(key)) return reads.get(key);
    const split = key.indexOf(':');
    const pack = Number(key.slice(0, split));
    const file = key.slice(split + 1);
    const text = packs[pack]?.files.get(file);
    const read = text === undefined ? undefined : { pack, file, module: readModule(text) };
    reads.set(key, read);
    return read;
  };
  const declarationOf = (key: string, name: string): Declaration | undefined =>
    readOf(key)?.module.declared.get(name);

  /** The module a specifier names from the module `key`: the framework, another, or none. */
  const target = (key: string, spec: string): string | 'core' | undefined => {
    const read = readOf(key);
    if (read === undefined) return undefined;
    if (spec.startsWith('.')) return keyOf(read.pack, joined(read.file, spec));
    if (core.has(spec)) return 'core';
    const at = packs.findIndex((one) => one.entries.has(spec));
    const file = packs[at]?.entries.get(spec);
    return file === undefined ? undefined : keyOf(at, file);
  };
  // The packages installed beside the package whose modules are not read: the copy takes them as
  // they are.
  const asInstalled = new Set(
    packs.filter((pack) => pack.files.size === 0).map((pack) => pack.name),
  );
  const fromTaken = (key: string, from: string, name: string, depth: number): Found => {
    const at = target(key, from);
    if (at === 'core') return CARRIED_NAMES.has(name) ? { kind: 'framework', name } : ABSENT;
    if (at === undefined && asInstalled.has(packageNamed(from)))
      return { kind: 'installed', from, name };
    return at === undefined || name === '*' ? ABSENT : exported(at, name, depth + 1);
  };
  const exported = (key: string, name: string, depth: number): Found => {
    const module = readOf(key)?.module;
    if (module === undefined || depth > 30) return ABSENT;
    const own = module.exports.get(name);
    if (own !== undefined) return resolve(key, own, depth);
    const passed = module.passes.get(name);
    if (passed !== undefined) return fromTaken(key, passed.from, passed.name, depth);
    for (const star of module.stars) {
      const found = fromTaken(key, star, name, depth);
      if (found.kind !== 'absent') return found;
    }
    return ABSENT;
  };
  /** What the name `name` stands for in the module `key`. */
  const resolve = (key: string, name: string, depth = 0): Found => {
    const module = readOf(key)?.module;
    if (module === undefined || depth > 30) return ABSENT;
    if (module.declared.has(name)) return { kind: 'declared', key, name };
    const taken = module.imports.get(name);
    return taken === undefined ? GLOBAL : fromTaken(key, taken.from, taken.name, depth);
  };

  const shapes = new Map<Declaration, Shaped>();
  const shapedOf = (one: Declaration): Shaped => {
    const known = shapes.get(one);
    if (known !== undefined) return known;
    const made = shapeOf(one.code);
    shapes.set(one, made);
    return made;
  };
  /** A class, then each class it extends, each with its module; `whole`: all of them carried. */
  const chainOf = (key: string, own: Declaration) => {
    const chain: { key: string; shaped: Shaped; text: string }[] = [];
    let at: { key: string; one: Declaration } | undefined = { key, one: own };
    while (at !== undefined && chain.length < 30) {
      chain.push({ key: at.key, shaped: shapedOf(at.one), text: at.one.text });
      const base = BASE.exec(at.one.code)?.[1];
      if (base === undefined) return { chain, whole: !EXTENDS.test(at.one.code) };
      const found = resolve(at.key, base);
      const next = found.kind === 'declared' ? declarationOf(found.key, found.name) : undefined;
      if (found.kind !== 'declared' || next?.kind !== 'class') return { chain, whole: false };
      at = { key: found.key, one: next };
    }
    return { chain, whole: at === undefined };
  };
  /** Whether no name the code reads in the module `key` is one that cannot be carried. */
  const readsCarried = (key: string, code: string): boolean =>
    [...namesIn(code)].every((name) => resolve(key, name).kind !== 'absent');
  const written = writtenIn([...built].flatMap((at) => readOf(at)?.module ?? []));

  /**
   * The open members of a component its class's code answers. Only a class of a module that imports
   * the framework as a build writes it is read: there each name its code reads is declared, taken
   * from a module, or the page's own. A field with no first value holds what code gives it: it is
   * answered only when the code of its class (or a class it extends) does, or code of another class
   * writes it on an instance it holds (`written`: with no such class, it stays undefined, as in the
   * package), or a content or view query of its class (the runtime gives it the copies drawn
   * inside, or what its view draws); and a member that reads such a field, however far, is not
   * answered either. A name the template gives an element is answered by the element, or the copy
   * drawn there, as the framework reads it ahead of a member.
   */
  const membersOf = (component: IrComponent): string[] => {
    const key = keyOf(0, component.origin.file);
    const own = declarationOf(key, component.name);
    if (own?.kind !== 'class' || !built.has(key)) return [];
    const { chain, whole } = chainOf(key, own);
    if (!whole) return [];
    const shapes = chain.map(({ shaped }) => shaped);
    const assigned = new Set([...written, ...shapes.flatMap((one) => effectsIn(one.code, shapes))]);
    const inputs = new Set([
      ...component.props.map((prop) => prop.source),
      ...chain.flatMap(({ shaped }) =>
        shaped.members
          .filter((one) => one.isStatic && one.name.startsWith('ɵ'))
          .flatMap((one) => inputsIn(shaped.code, one.span)),
      ),
    ]);
    const queried = new Set(
      chain.flatMap(({ shaped, text }) =>
        shaped.members
          .filter((one) => one.isStatic && one.name.startsWith('ɵ'))
          .flatMap((one) => queriedIn(shaped.code, text, one.span)),
      ),
    );
    // The fields something outside the package's code fills: no first value, input, query or code.
    const outside = new Set(
      shapes.flatMap((shaped) =>
        shaped.members
          .filter((one) => one.kind === 'field' && !one.isStatic && one.value < 0)
          .map((one) => one.name)
          .filter((name) => !assigned.has(name) && !inputs.has(name) && !queried.has(name)),
      ),
    );
    const open = new Set(component.open.map((entry) => entry.name));
    const named = new Set(namedIn(component.template));
    return [...open].filter((name) => {
      if (!IDENTIFIER.test(name)) return false;
      if (named.has(name)) return true;
      if (outside.has(name)) return false;
      for (const { key: at, shaped } of chain) {
        const member = shaped.members.find((one) => one.name === name && !one.isStatic);
        if (member === undefined) continue;
        const code = shaped.code.slice(member.span.start, member.span.end);
        if ([...readsIn(code, shapes)].some((read) => outside.has(read))) return false;
        return readsCarried(at, code);
      }
      return false;
    });
  };

  const answered = components.map((component) => ({ component, members: membersOf(component) }));
  const carrying = answered.filter(({ members }) => members.length > 0);
  if (carrying.length === 0) return { components, files: [] };

  // What each module keeps, from the classes of the components and the provider functions.
  const kept = new Map<string, Kept>();
  const texts = new Map<string, Map<string, { at: number; text: string }>>();
  const queue: { key: string; name: string }[] = [];
  const keep = (key: string, name: string): void => {
    let own = kept.get(key);
    if (own === undefined) {
      own = {
        names: new Set(),
        imports: new Map(),
        framework: new Map(),
        installed: new Map(),
        absent: new Set(),
        dev: false,
      };
      kept.set(key, own);
    }
    if (own.names.has(name)) return;
    own.names.add(name);
    queue.push({ key, name });
  };
  /**
   * The components of the package a component's class code names (its framework's declaration
   * left out), beside itself: what an object the class builds may name to have it drawn.
   */
  const partsOf = (component: IrComponent): IrComponent[] => {
    const key = keyOf(0, component.origin.file);
    const own = declarationOf(key, component.name);
    if (own?.kind !== 'class') return [];
    const named = chainOf(key, own).chain.flatMap(({ key: at, shaped }) =>
      shaped.members
        .filter((one) => !(one.isStatic && one.name.startsWith('ɵ')))
        .flatMap((one) => [...namesIn(shaped.code.slice(one.span.start, one.span.end))])
        .map((name) => resolve(at, name)),
    );
    return components.filter(
      (other) =>
        other !== component &&
        named.some(
          (found) =>
            found.kind === 'declared' &&
            found.name === other.name &&
            found.key === keyOf(0, other.origin.file),
        ),
    );
  };
  const parts = new Map(carrying.map(({ component }) => [component, partsOf(component)] as const));
  const provided: { key: string; name: string; call: boolean }[] = [];
  for (const { component } of carrying) keep(keyOf(0, component.origin.file), component.name);
  for (const part of [...parts.values()].flat()) keep(keyOf(0, part.origin.file), part.name);
  for (const file of new Set(packs[0]?.entries.values() ?? [])) {
    const module = readOf(keyOf(0, file))?.module;
    for (const name of [...(module?.exports.keys() ?? []), ...(module?.passes.keys() ?? [])]) {
      if (!PROVIDER.test(name)) continue;
      const found = exported(keyOf(0, file), name, 0);
      if (found.kind !== 'declared') continue;
      const one = declarationOf(found.key, found.name);
      if (one?.kind !== 'function' || !takesNone(one.code)) continue;
      if (provided.some((each) => each.key === found.key && each.name === found.name)) continue;
      provided.push({ key: found.key, name: found.name, call: true });
      keep(found.key, found.name);
    }
  }

  /**
   * A class that extends what an expression works out as it is declared (a call, a member) is
   * `$absent`: working that out could throw as its module loads, and every copy loads it.
   */
  const unsettled = (one: Declaration): boolean =>
    one.kind === 'class' && EXTENDS.test(one.code) && !BASE.test(one.code);
  const emitted = (key: string, one: Declaration): string => {
    if (one.kind === 'function') return one.text;
    if (one.kind === 'value')
      return `${one.keyword} ${one.name}${one.text === '' ? '' : ` = $value(() => (${one.text}))`};`;
    if (unsettled(one)) return `const ${one.name} = $absent;`;
    const { chain } = chainOf(key, one);
    return carriedClass(
      one.text,
      chain.map(({ shaped }) => shaped),
      EXTENDS.test(one.code),
    );
  };
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const { key, name } = next;
    const one = declarationOf(key, name);
    const own = kept.get(key);
    if (one === undefined || own === undefined) continue;
    const text = emitted(key, one);
    const byName = texts.get(key) ?? new Map<string, { at: number; text: string }>();
    byName.set(name, { at: one.at, text });
    texts.set(key, byName);
    if (one.kind === 'class' && !unsettled(one) && rootProvided(one.text, shapedOf(one)))
      provided.unshift({ key, name, call: false });
    for (const read of namesIn(masked(text))) {
      if (read === name) continue;
      const found = resolve(key, read);
      if (found.kind === 'declared') {
        keep(found.key, found.name);
        if (found.key !== key) own.imports.set(read, { key: found.key, name: found.name });
      } else if (found.kind === 'framework') own.framework.set(read, found.name);
      else if (found.kind === 'installed') own.installed.set(read, found);
      else if (found.kind === 'absent') own.absent.add(read);
      else if (read === DEV_FLAG) own.dev = true;
    }
  }

  const pathOf = (key: string): string => {
    const read = readOf(key);
    const pack = (packs[read?.pack ?? 0]?.name ?? '').replace(/^@/, '').replaceAll('/', '-');
    return `components/carried/${pack}/${(read?.file ?? '').replace(/\.mjs$/, '')}.js`;
  };
  const files: CarriedFile[] = [...kept].map(([key, own]) => {
    const path = pathOf(key);
    const read = readOf(key);
    const takes = new Map<string, string[]>();
    for (const [local, { key: from, name }] of own.imports)
      takes.set(from, [...(takes.get(from) ?? []), local === name ? name : `${name} as ${local}`]);
    const framework = [...own.framework].map(([local, name]) =>
      local === name ? name : `${name} as ${local}`,
    );
    const declared = [...(texts.get(key)?.values() ?? [])].sort((a, b) => a.at - b.at);
    const lines = [
      `// Carried by kitvas from ${packs[read?.pack ?? 0]?.name ?? ''}, ${read?.file ?? ''}: the package's own code as a copy runs it.`,
      `import { $absent, $done, $fail, $field, $settle, $step, $value } from '${relative(path, CARRIED_RUNTIME)}';`,
      ...(framework.length === 0
        ? []
        : [`import { ${framework.join(', ')} } from '${relative(path, FRAMEWORK_PATH)}';`]),
      ...[...takes].map(
        ([from, names]) => `import { ${names.join(', ')} } from '${relative(path, pathOf(from))}';`,
      ),
      ...[...own.installed].map(([local, { from, name }]) =>
        name === '*'
          ? `import * as ${local} from '${from}';`
          : `import { ${local === name ? name : `${name} as ${local}`} } from '${from}';`,
      ),
      ...[...own.absent].map((name) => `const ${name} = $absent;`),
      ...(own.dev ? [`const ${DEV_FLAG} = false;`] : []),
      '',
      ...declared.map((one) => one.text),
      '',
      `export { ${[...own.names].join(', ')} };`,
      '',
    ];
    return { path, text: lines.join('\n') };
  });

  const rootImports = provided.map(
    ({ key, name }, at) =>
      `import { ${name} as $p${at} } from '${relative(ROOT_PATH, pathOf(key))}';`,
  );
  const given = provided.map(({ call }, at) => (call ? `() => $p${at}()` : `() => $p${at}`));
  files.push(
    { path: FRAMEWORK_PATH, text: frameworkText(relative(FRAMEWORK_PATH, CARRIED_RUNTIME)) },
    {
      path: ROOT_PATH,
      text: [
        "// Written by kitvas: what the root of every copy gives, the package's root classes, then what its provider functions give.",
        ...rootImports,
        '',
        `export const providers = [${given.join(', ')}];`,
        '',
      ].join('\n'),
    },
  );

  const byName = new Map(carrying.map(({ component, members }) => [component, members] as const));
  return {
    components: components.map((component) => {
      const members = byName.get(component);
      if (members === undefined) return component;
      const own = `components/${component.name}.carried.js`;
      const named = parts.get(component) ?? [];
      const text = [
        `// The class of ${component.name} as its package wrote it, carried by kitvas: see carried/.`,
        `import { ${component.name} as Made } from '${relative(own, pathOf(keyOf(0, component.origin.file)))}';`,
        ...named.map(
          (part, at) =>
            `import { ${part.name} as $part${at} } from '${relative(own, pathOf(keyOf(0, part.origin.file)))}';`,
        ),
        `import { hooks } from '${relative(own, FRAMEWORK_PATH)}';`,
        `import { providers } from '${relative(own, ROOT_PATH)}';`,
        '',
        `export default { make: () => new Made(), hooks, providers, parts: [${named.map((_part, at) => `$part${at}`).join(', ')}] };`,
        '',
      ].join('\n');
      return { ...component, carried: { members, text, parts: named.map((part) => part.name) } };
    }),
    files: files.sort((a, b) => (a.path < b.path ? -1 : Number(a.path > b.path))),
  };
}
