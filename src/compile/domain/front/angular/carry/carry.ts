// The package's own class code carried into the copies of its components. A component's open
// member its class (or a class it extends) defines without reading anything that cannot be carried
// is answered by that code in the copy; the copy keeps the measured value for when it fails. One
// whose hooks style or add to the page carries its class too, as does each part it may hold, and
// each component a query of a class the copy makes asks for, by its class or a token it gives. What
// is carried: each class, function and value at a module's top those classes need, from the
// package and its bases, one file per module (`components/carried/<package>/<module>.js`, kept
// apart so their names never meet); the framework's few objects on the kit's runtime
// (`framework.js`); and what every copy's root gives (`root.js`): the classes of the package the
// root provides, and what each provider function of its entry points that takes no argument gives,
// as the package's own run is given. Anything else a carried piece names from a module (one of a
// package neither read nor installed with the package or a base, one of the framework the runtime
// has no stand-in for) is `$absent`: using it throws, and the runtime loses what the piece would
// have set.

import { CARRIED_RUNTIME, type IrComponent } from '../../../ir.ts';
import { directivesMade, inputsRead, refsIn } from '../../../ir-walk.ts';
import type { PackageSource } from '../../../source.ts';
import {
  type CarriedFile,
  carriedText,
  FRAMEWORK_PATH,
  type Placed,
  relative,
  sharedFiles,
} from './carried-file.ts';
import { CARRIED_NAMES } from './framework.ts';
import { type Declaration, type Module, readModule } from './module.ts';
import { coreOf, joined, keyOf, ofFramework, packageNamed, packOf } from './packs.ts';
import { rootProvided, takesNone } from './provided.ts';
import {
  askedIn,
  carriedClass,
  effectsIn,
  givenIn,
  inputsIn,
  inputsWritten,
  itemOf,
  queriedIn,
  readsIn,
  type Shaped,
  shapeOf,
  writesPage,
  writtenIn,
} from './rewrite.ts';
import { ID, masked, namesIn } from './script.ts';

/** The flag the framework's code reads to know it runs for development: off in a copy. */
const DEV_FLAG = 'ngDevMode';
const IDENTIFIER = new RegExp(`^${ID}$`, 'u');
const BASE = new RegExp(String.raw`^class\s+${ID}\s+extends\s+(${ID})\s*\{`, 'u');
const EXTENDS = new RegExp(String.raw`^class\s+${ID}\s+extends\b`, 'u');
const PROVIDER = /^provide[A-Z]/;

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

const ABSENT: Found = { kind: 'absent' };
const GLOBAL: Found = { kind: 'global' };

/** What `read` finds in the framework's declaration of a class (its static `ɵ…` members). */
const declaredIn = (
  { shaped, text }: { shaped: Shaped; text: string },
  read: typeof queriedIn,
): string[] =>
  shaped.members
    .filter((one) => one.isStatic && one.name.startsWith('ɵ'))
    .flatMap((one) => read(shaped.code, text, one.span));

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
  /** The module of a component's class: the first pack's whose file of it declares it. */
  const homeOf = ({ name, origin }: IrComponent): string => {
    const at = packs.findIndex(
      (_, pack) => declarationOf(keyOf(pack, origin.file), name) !== undefined,
    );
    return keyOf(Math.max(at, 0), origin.file);
  };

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
  // The packages installed beside the package, or with one of its bases (a manifest's
  // `dependencies`), whose modules are not read: the copy takes them as they are, whatever entry
  // their manifest names.
  const withModules = new Set(packs.filter((pack) => pack.files.size > 0).map((pack) => pack.name));
  const asInstalled = new Set(
    [...packs.map((pack) => pack.name), ...packs.flatMap((pack) => pack.needs)].filter(
      (name) => !withModules.has(name),
    ),
  );
  const fromTaken = (key: string, from: string, name: string, depth: number): Found => {
    const at = target(key, from);
    // A stand-in's name taken from another module of the framework is that stand-in too.
    const stood = CARRIED_NAMES.has(name) && ofFramework(core, from, packs, at);
    if (at === 'core' || stood)
      return name === '*' || CARRIED_NAMES.has(name) ? { kind: 'framework', name } : ABSENT;
    if (asInstalled.has(packageNamed(from))) return { kind: 'installed', from, name };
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
  /** The chain of a component's class (`chainOf`), when its module is built and it is whole. */
  const wholeChainOf = (component: IrComponent) => {
    const key = homeOf(component);
    const own = declarationOf(key, component.name);
    const found = own?.kind === 'class' && built.has(key) ? chainOf(key, own) : undefined;
    return found?.whole ? found.chain : undefined;
  };

  /**
   * The open members of a component its class's code answers. Only a class of a module that imports
   * the framework as a build writes it is read: there each name its code reads is declared, taken
   * from a module, or the page's own. A field with no first value holds what code gives it: it is
   * answered only when the code of its class (or a class it extends) does, or code of another class
   * writes it on an instance it holds (`written`: with no such class, it stays undefined, as in the
   * package), or a content or view query of its class (the runtime gives it the copies drawn
   * inside, or what its view draws); and a member that reads such a field, however far, is not
   * answered either. A name the template gives an element is answered by the element, or the copy
   * drawn there, as the framework reads it ahead of a member; so is a query of a class that draws
   * the templates of the parts it finds (`drawsTemplatesOf`), by the parts it is given, where any
   * other content query the view reads holds nothing at rest. Then the inputs the view reads that
   * are written after they are given (`inputsWritten`).
   */
  const membersOf = (component: IrComponent): string[] => {
    const chain = wholeChainOf(component);
    if (chain === undefined) return [];
    const shapes = chain.map(({ shaped }) => shaped);
    const assigned = new Set([...written, ...shapes.flatMap((one) => effectsIn(one.code, shapes))]);
    const inputs = new Set([
      ...component.props.map((prop) => prop.source),
      ...chain.flatMap((one) => declaredIn(one, (code, _text, span) => inputsIn(code, span))),
    ]);
    const queried = new Set(chain.flatMap((one) => declaredIn(one, queriedIn)));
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
    // An event has no measured value to keep: a handler runs on a field nothing fills as the
    // framework does, with nothing in it.
    const heard = new Set(
      [...open].filter((name) =>
        component.open.every((entry) => entry.name !== name || entry.readBy === 'listener'),
      ),
    );
    const named = new Set(refsIn(component.template));
    const drawsTemplates = component.stand.drawsTemplatesOf !== undefined;
    const answered = [...open].filter((name) => {
      if (!IDENTIFIER.test(name)) return false;
      if (named.has(name)) return true;
      // A query of a class that draws the templates of the parts it finds holds those parts: the
      // runtime fills it, however the class declares it.
      if (drawsTemplates && queried.has(name)) return true;
      if (outside.has(name) && !heard.has(name)) return false;
      for (const { key: at, shaped } of chain) {
        const member = shaped.members.find((one) => one.name === name && !one.isStatic);
        if (member === undefined) continue;
        const code = shaped.code.slice(member.span.start, member.span.end);
        if (!heard.has(name) && [...readsIn(code, shapes)].some((read) => outside.has(read)))
          return false;
        return readsCarried(at, code);
      }
      return false;
    });
    return [...answered, ...inputsWritten(inputsRead(component), shapes)];
  };

  /**
   * The directives and pipes the component's copy makes (`directivesMade`) that are classes, each
   * with the module that declares it: the package's own, or a base's that hands the framework
   * declarations.
   */
  const directedOf = (component: IrComponent): { key: string; name: string }[] =>
    directivesMade(component).flatMap((name) => {
      const own = components.find((one) => one.origin.kind === 'directive' && one.name === name);
      const keys = own === undefined ? [...built] : [homeOf(own)];
      const key = keys.find((at) => declarationOf(at, name)?.kind === 'class');
      return key === undefined ? [] : [{ key, name }];
    });
  const answered = components.map((component) => ({ component, members: membersOf(component) }));
  const writing = (one: IrComponent | undefined): boolean =>
    one !== undefined && writesPage(wholeChainOf(one)?.map(({ shaped }) => shaped) ?? []);
  // A component is carried for the members its class answers, the directives its view makes, or
  // what its hooks write on the page; so is a part one that does may hold, for its queries,
  // and what may hold a part whose copy makes its class makes its own, for the part to find it.
  const laid = components.filter(
    (one) => writing(one) || writing(components.find((by) => by.name === one.stand.holder)),
  );
  const held = answered.filter((one) => one.members.length > 0 || laid.includes(one.component));
  const holders = new Set(held.map((one) => one.component.stand.holder));
  laid.push(...components.filter((one) => holders.has(one.name)));
  // So is a component a query of a class the copy makes asks for, by its class or a token it gives:
  // the query finds its instance where the copy draws it.
  const asked = new Set(
    answered
      .filter(({ component, members }) => members.length > 0 || laid.includes(component))
      .flatMap(({ component }) => wholeChainOf(component) ?? [])
      .flatMap((one) => declaredIn(one, askedIn)),
  );
  const givenBy = (one: IrComponent): string[] => {
    const own = declarationOf(homeOf(one), one.name);
    return own?.kind === 'class'
      ? declaredIn({ shaped: shapedOf(own), text: own.text }, givenIn)
      : [];
  };
  // Whose copies make their classes though they may answer no member: holders (in `laid`) too.
  const made = new Set([
    ...laid,
    ...components.filter((one) => [one.name, ...givenBy(one)].some((name) => asked.has(name))),
  ]);
  const carrying = answered.filter(
    ({ component, members }) =>
      members.length > 0 || directedOf(component).length > 0 || made.has(component),
  );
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
    const key = homeOf(component);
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
            found.kind === 'declared' && found.name === other.name && found.key === homeOf(other),
        ),
    );
  };
  const parts = new Map(carrying.map(({ component }) => [component, partsOf(component)] as const));
  const directed = new Map(
    carrying.map(({ component }) => [component, directedOf(component)] as const),
  );
  const provided: { key: string; name: string; call: boolean }[] = [];
  for (const { component } of carrying) keep(homeOf(component), component.name);
  for (const one of [...parts.values()].flat()) keep(homeOf(one), one.name);
  for (const one of [...directed.values()].flat()) keep(one.key, one.name);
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
    const text = carriedClass(
      one.text,
      chain.map(({ shaped }) => shaped),
      EXTENDS.test(one.code),
    );
    // The member a part takes its item in is named on its class: the class runtime writes it there.
    const module = readOf(key)?.module;
    const item = module === undefined ? undefined : itemOf(module, one.name);
    return item === undefined ? text : `${text}\n${one.name}.$item = ${JSON.stringify(item)};`;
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
    // The framework's namespace is the stand-ins' module as a whole.
    const named = [...own.framework].filter(([, name]) => name !== '*');
    const whole = [...own.framework].filter(([, name]) => name === '*').map(([local]) => local);
    const framework = named.map(([local, name]) => (local === name ? name : `${name} as ${local}`));
    const declared = [...(texts.get(key)?.values() ?? [])].sort((a, b) => a.at - b.at);
    const lines = [
      `// Carried by kitvas from ${packs[read?.pack ?? 0]?.name ?? ''}, ${read?.file ?? ''}: the package's own code as a copy runs it.`,
      `import { $absent, $done, $fail, $field, $import, $settle, $step, $value } from '${relative(path, CARRIED_RUNTIME)}';`,
      ...(framework.length === 0
        ? []
        : [`import { ${framework.join(', ')} } from '${relative(path, FRAMEWORK_PATH)}';`]),
      ...whole.map((local) => `import * as ${local} from '${relative(path, FRAMEWORK_PATH)}';`),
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
      // A module loaded when the code asks is not carried: `$import` loads nothing.
      ...declared.map((one) => one.text.replace(/(?<![\w$.])import\(/g, () => '$import(')),
      '',
      `export { ${[...own.names].join(', ')} };`,
      '',
    ];
    return { path, text: lines.join('\n') };
  });

  const shared = provided.map(({ key, name, call }) => ({ name, path: pathOf(key), call }));
  files.push(...sharedFiles(shared));

  const byName = new Map(carrying.map(({ component, members }) => [component, members] as const));
  const placed = (one: IrComponent): Placed => ({ name: one.name, path: pathOf(homeOf(one)) });
  return {
    components: components.map((component) => {
      const members = byName.get(component);
      if (members === undefined) return component;
      const named = parts.get(component) ?? [];
      const makes = (directed.get(component) ?? []).map(({ key, name }) => ({
        name,
        path: pathOf(key),
      }));
      const list = component.stand.defines?.data;
      const text = carriedText(
        placed(component),
        named.map(placed),
        makes,
        list,
        component.viewTemplate,
      );
      const own = { members, text, parts: named.map((part) => part.name) };
      return {
        ...component,
        carried: made.has(component) ? { ...own, made: true as const } : own,
      };
    }),
    files: files.sort((a, b) => (a.path < b.path ? -1 : Number(a.path > b.path))),
  };
}
