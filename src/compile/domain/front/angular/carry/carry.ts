// The package's own class code carried into the copies of its components. A component's open
// member its class (or a class it extends) defines without reading anything that cannot be carried
// is answered by that code in the copy; the copy keeps the measured value for when it fails. One
// whose hooks style or add to the page carries its class too, as does each part it may hold, and each
// component a query or the code of a class the copy makes asks for, by its class or a token it gives, one
// whose hooks make a component from code, and each such component (`makes.ts`). What is carried: each
// class, function and value at a module's top those classes need, from the package and its bases, one file
// per module (`components/carried/<package>/<module>.js`, kept apart); the framework's few objects on the kit's runtime
// (`framework.js`); and what every copy's root gives (`root.js`): the classes the root provides, and
// what each provider function of its entry points that needs no argument gives. Anything else a
// carried piece names from a module (one of a package neither read nor installed with the package or a
// base, one of the framework with no stand-in) is `$absent`: using it throws, and the runtime loses
// what the piece would have set.

import { withModel } from '../../../form-model.ts';
import type { IrComponent } from '../../../ir.ts';
import { directivesMade, refsIn } from '../../../ir-walk.ts';
import type { PackageSource } from '../../../source.ts';
import {
  type CarriedFile,
  carriedText,
  DEV_FLAG,
  moduleText,
  type Placed,
  sharedFiles,
} from './carried-file.ts';
import { asksFormControl, FORM_DIRECTIVE, takesFormValue } from './form.ts';
import type { Found, Kept, Read } from './found.ts';
import { CARRIED_NAMES } from './framework.ts';
import { makesIn } from './makes.ts';
import { type Declaration, readModule } from './module.ts';
import { coreOf, joined, keyOf, ofFramework, packageNamed, packOf } from './packs.ts';
import { rootProvided, takesNone } from './provided.ts';
import {
  askedIn,
  carriedClass,
  declaredIn,
  effectsIn,
  givenIn,
  inputsHeld,
  inputsIn,
  itemOf,
  queriedIn,
  readsIn,
  type Shaped,
  shapeOf,
  takenIn,
  writesPage,
  writtenIn,
} from './rewrite.ts';
import { ID, masked, namesIn } from './script.ts';
import { sendsOutput } from './sends.ts';

const IDENTIFIER = new RegExp(`^${ID}$`, 'u');
const BASE = new RegExp(String.raw`^class\s+${ID}\s+extends\s+(${ID})\s*\{`, 'u');
const EXTENDS = new RegExp(String.raw`^class\s+${ID}\s+extends\b`, 'u');
const PROVIDER = /^provide[A-Z]/;

const ABSENT: Found = { kind: 'absent' };
const GLOBAL: Found = { kind: 'global' };

/**
 * Each component of `components` whose package's code can answer an open member, with
 * `carried`, and the carried files they share. `sources`: the package, then its bases. `free`: the
 * provider functions its types say may be given nothing.
 */
export function carriedOf(
  sources: PackageSource[],
  components: IrComponent[],
  free: ReadonlySet<string>,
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
   * other content query the view reads holds nothing at rest. Then the inputs the class holds
   * otherwise than they are given (`inputsHeld`).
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
    return [...answered, ...inputsHeld(component, shapes)];
  };

  const shapesOf = (one: IrComponent) => wholeChainOf(one)?.map(({ shaped }) => shaped) ?? [];
  // Those on a plain field whose class asks for the form's directive there: given a form's value,
  // their copies make it.
  const forms = [...built].some((at) => declarationOf(at, FORM_DIRECTIVE)?.kind === 'class');
  const fields = components.filter((one) => forms && asksFormControl(one, shapesOf(one)));
  /**
   * The directives and pipes the component's copy makes (`directivesMade`, and the form's on one of
   * `fields`) that are classes, each with the module that declares it: the package's own, or a
   * base's that hands the framework declarations.
   */
  const directedOf = (component: IrComponent): { key: string; name: string }[] => {
    const form = fields.includes(component) ? [FORM_DIRECTIVE] : [];
    return [...directivesMade(component), ...form].flatMap((name) => {
      const own = components.find((one) => one.origin.kind === 'directive' && one.name === name);
      const keys = own === undefined ? [...built] : [homeOf(own)];
      const key = keys.find((at) => declarationOf(at, name)?.kind === 'class');
      return key === undefined ? [] : [{ key, name }];
    });
  };
  const answered = components.map((component) => ({ component, members: membersOf(component) }));
  const writing = (one: IrComponent | undefined): boolean =>
    one !== undefined && writesPage(shapesOf(one));
  // A component is carried for the members its class answers, the directives its view makes, or what its
  // hooks write on the page; so is a part such a one may hold, and what may hold a part whose copy does.
  const laid = components.filter(
    (one) => writing(one) || writing(components.find((by) => by.name === one.stand.holder)),
  );
  // One that takes a form's value makes its class, or the form's directive for it, and hands it that
  // value; one whose code sends an output makes it too.
  const modeled = [...components.filter((one) => takesFormValue(shapesOf(one))), ...fields];
  laid.push(...modeled, ...components.filter((one) => sendsOutput(one, shapesOf(one))));
  const held = answered.filter((one) => one.members.length > 0 || laid.includes(one.component));
  const holders = new Set(held.map((one) => one.component.stand.holder));
  laid.push(...components.filter((one) => holders.has(one.name)));
  // So is a component a query of a class a copy makes asks for, by its class or a token it gives:
  // the query finds its instance where the copy draws it. And so is one the class's code asks for:
  // the class takes the instance of the copy it stands in. Its copy makes its class then, and asks.
  const names = components.map((component) => {
    const own = declarationOf(homeOf(component), component.name);
    const shaped = own?.kind === 'class' ? [{ shaped: shapedOf(own), text: own.text }] : [];
    const given = shaped.flatMap((one) => declaredIn(one, givenIn));
    return { component, names: [component.name, ...given] };
  });
  // The components of the package a class's code can make itself.
  const byClass = new Map(components.map((one) => [`${homeOf(one)} ${one.name}`, one] as const));
  const drawn = (key: string, name: string): boolean | undefined =>
    byClass.has(`${key} ${name}`)
      ? byClass.get(`${key} ${name}`)?.origin.kind === 'component'
      : undefined;
  const makes = makesIn({ resolve, declarationOf, chainOf, drawn });
  /** The components a copy's code can make: its class's, and the directives' its view makes. */
  const makesOf = (component: IrComponent): IrComponent[] =>
    [{ key: homeOf(component), name: component.name }, ...directedOf(component)]
      .flatMap(({ key, name }) => makes(key, name, false))
      .flatMap(({ key, name }) => byClass.get(`${key} ${name}`) ?? []);
  const byDirectives = answered.flatMap(({ component }) =>
    directedOf(component).length > 0 ? [component] : [],
  );
  // Whose copies make their classes though they may answer no member: holders (in `laid`) too, one a
  // tag of which brings directives, or whose hooks make a component, and each one made from code.
  const made = new Set([
    ...laid,
    ...components.filter((one) => one.host.onTag || makes(homeOf(one), one.name, true).length > 0),
    ...byDirectives.flatMap(makesOf),
  ]);
  const making = new Set([...held.map((one) => one.component), ...made]);
  for (const one of making) {
    const asked = new Set(
      (wholeChainOf(one) ?? []).flatMap((each) => [
        ...declaredIn(each, askedIn),
        ...takenIn(each.shaped.code),
      ]),
    );
    const found = names.filter((each) => each.names.some((name) => asked.has(name)));
    for (const next of [...found.map(({ component }) => component), ...makesOf(one)]) {
      made.add(next);
      making.add(next);
    }
  }
  const carriers = new Set([...making, ...byDirectives]);
  const carrying = answered.filter(({ component }) => carriers.has(component));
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
      if (one?.kind !== 'function' || !(free.has(name) || takesNone(one.code))) continue;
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
    if (one.kind === 'class' && !unsettled(one) && rootProvided(one, shapedOf(one), readOf(key)))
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
    const read = readOf(key);
    const from = `${packs[read?.pack ?? 0]?.name ?? ''}, ${read?.file ?? ''}`;
    const declared = [...(texts.get(key)?.values() ?? [])].sort((a, b) => a.at - b.at);
    const path = pathOf(key);
    return {
      path,
      text: moduleText(
        path,
        from,
        own,
        declared.map((one) => one.text),
        pathOf,
      ),
    };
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
      const directives = (directed.get(component) ?? []).map(({ key, name }) => ({
        name,
        path: pathOf(key),
      }));
      const list = component.stand.defines?.data;
      const text = carriedText(
        placed(component),
        named.map(placed),
        directives,
        list,
        component.viewTemplate,
        makes(homeOf(component), component.name, false).length > 0,
        component.host.onTag,
        fields.includes(component) ? FORM_DIRECTIVE : undefined,
      );
      const can = [...new Set(makesOf(component).map((one) => one.name))];
      const own = {
        members,
        text,
        parts: named.map((part) => part.name),
        ...(can.length === 0 ? {} : { makes: can }),
      };
      return {
        ...(modeled.includes(component) ? withModel(component) : component),
        carried: made.has(component) ? { ...own, made: true as const } : own,
      };
    }),
    files: files.sort((a, b) => (a.path < b.path ? -1 : Number(a.path > b.path))),
  };
}
