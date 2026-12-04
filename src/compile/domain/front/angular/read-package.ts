// A compiled Angular package read as data: every component and directive declaration of its
// fesm2022 files, what each class inherits from the class it extends, and what the package's entry
// points offer. Reads only: nothing of the package runs (a declaration's object text is read as
// data, each expression in it that is no data a marker of its text).

import type { PackageSource } from '../../source.ts';
import { isMarker, isRecord, readLiteral } from './literal.ts';
import {
  balancedAt,
  type ClassMembers,
  constantsOf,
  initialOf,
  pattern,
  providedOf,
  throwersOf,
} from './members.ts';
import { declaredMembers, firstTemplateOf, queriesOf } from './queries.ts';

export type DeclaredInput = {
  /** The class member a template reads. */
  name: string;
  /** The name a parent writes. */
  source: string;
  kind: 'boolean' | 'number' | 'string' | 'unknown';
  /** A signal input is read by a call with no argument. */
  signal: boolean;
  /** The declaration says a parent must give it. */
  required: boolean;
  initial: string | null;
};

export type Declared = ClassMembers & {
  className: string;
  kind: 'component' | 'directive';
  file: string;
  selector: string;
  /** The oldest Angular the declaration's format asks for, as written; '' when it names none. */
  minVersion: string;
  inputs: DeclaredInput[];
  outputs: { name: string; source: string }[];
  host: {
    attributes: Record<string, string>;
    properties: Record<string, string>;
    listeners: Record<string, string>;
    classes: string[];
  };
  template: string | null;
  styles: string[];
  scoping: 'none' | 'emulated' | 'shadow';
  base: string | null;
  /** An entry point of the package exports it. */
  exported: boolean;
  /** The entry point that exports it; the package's name when none does. */
  from: string;
  /** The tokens and classes its own providers give, by name. */
  provides: string[];
  /**
   * Its content queries, its bases' too: the field each fills, whether it keeps only its first
   * match, and the class or token it asks for, by name; null for one that asks for a template's
   * reference name.
   */
  queries: { name: string; first: boolean; predicate: string | null }[];
  /** The field a view query fills with the first template of its own, its base's too; or null. */
  firstTemplate: string | null;
  /** The class's body, then each base class's: where an open member's definition is read. */
  bodies: string[];
  /** The functions of its module that throw (`throwersOf`), its bases' modules' too. */
  throwers: string[];
  /** What a root provider of the package or of a base gives, by name (`providedOf`). */
  provided: ReadonlySet<string>;
  /** The class draws views where its element stands (`drawsInPlace`). */
  viewContainer: boolean;
};

export type AngularPackage = {
  name: string;
  version: string;
  declared: Declared[];
  /** The declarations of the base packages, for the directives an element matches. */
  based: Declared[];
  /** The base packages' sheets its own code names: it loads them, as it does its own sheets. */
  loads: Declared[];
  /** Every module its users may import, sorted. */
  entries: string[];
  /**
   * The text of each declaration file its entry points name, and of each file those take
   * declarations from, in the manifest's order, then each base package's.
   */
  types: string[];
  /** The classes others inject that its entry points offer, in the package's order. */
  services: DeclaredService[];
};

/** A class others inject (a service), and the entry point that offers it. */
export type DeclaredService = { className: string; from: string };

const DECLARE = {
  component: 'ɵɵngDeclareComponent(',
  directive: 'ɵɵngDeclareDirective(',
} as const;
/** The calls that declare a class others inject. */
const PROVIDE = ['ɵɵngDeclareInjectable(', 'ɵɵngDeclareService('] as const;
/** `inject(ViewContainerRef)` in a field, or the token in a factory's `deps`. */
const VIEW_CONTAINER = /\b(?:inject\(|token: )(?:[\w$]+\.)?ViewContainerRef\b/;
/** A class that takes its element's template: it stands on a template a class draws. */
export const TAKES_TEMPLATE = /\b(?:inject\(|token: )(?:[\w$]+\.)?TemplateRef\b/;

/**
 * True when a class draws views where its element stands: it takes the view container there. One
 * that takes its template too makes the view of it there itself, else it hands the template on to
 * be drawn somewhere else (a portal attached elsewhere once open).
 */
const drawsInPlace = (body: string): boolean =>
  VIEW_CONTAINER.test(body) &&
  (!TAKES_TEMPLATE.test(body) || body.includes('.createEmbeddedView('));

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * An input or an output code can name: its member an identifier, and its public name with no
 * space (a dash is kept).
 */
const nameable = ({ name, source }: { name: string; source: string }): boolean =>
  IDENTIFIER.test(name) && !/\s/.test(source);

const stringOf = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The entries of a record whose values are texts. */
function strings(value: unknown): Record<string, string> {
  const found: Record<string, string> = {};
  if (!isRecord(value)) return found;
  for (const [key, each] of Object.entries(value)) if (typeof each === 'string') found[key] = each;
  return found;
}

/** `booleanAttribute`, `numberAttribute`, or a function that calls one of them. */
function transformKind(transform: unknown): DeclaredInput['kind'] {
  const text = isMarker(transform) ? transform.$ref : '';
  if (text.includes('booleanAttribute')) return 'boolean';
  if (text.includes('numberAttribute')) return 'number';
  return 'unknown';
}

const kindOfLiteral = (literal: string | null): DeclaredInput['kind'] => {
  if (literal === null || literal === 'null') return 'unknown';
  if (literal === 'true' || literal === 'false') return 'boolean';
  return /^-?\d/.test(literal) ? 'number' : 'string';
};

function inputsOf(
  value: unknown,
  body: string,
  constants: ReadonlyMap<string, string>,
): DeclaredInput[] {
  if (!isRecord(value)) return [];
  return Object.entries(value)
    .map(([name, spec]) => {
      const initial = initialOf(body, name, constants);
      let source = name;
      let transform: unknown = null;
      let signal = false;
      let required = false;
      if (typeof spec === 'string') source = spec;
      else if (Array.isArray(spec)) {
        if (typeof spec[0] === 'string') source = spec[0];
        transform = spec[2] ?? null;
      } else if (isRecord(spec)) {
        if (typeof spec.publicName === 'string') source = spec.publicName;
        transform = spec.transformFunction ?? null;
        signal = spec.isSignal === true;
        required = spec.isRequired === true;
      }
      const byTransform = transformKind(transform);
      const kind = byTransform === 'unknown' ? kindOfLiteral(initial) : byTransform;
      return { name, source, kind, signal, required, initial };
    })
    .filter(nameable);
}

function scopingOf(value: unknown): Declared['scoping'] {
  const text = isMarker(value) ? value.$ref : '';
  if (text.endsWith('.None')) return 'none';
  return text.includes('Shadow') ? 'shadow' : 'emulated';
}

/** The tokens and classes a declaration's `providers` give: `{ provide: TOKEN, … }` or a class. */
const givenBy = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap((item) => {
        const token = isRecord(item) ? item.provide : item;
        return isMarker(token) ? [token.$ref.split('.').at(-1) ?? token.$ref] : [];
      })
    : [];

/**
 * Every declaration of one module's text. `offered` gives the entry point that exports each name
 * the entry points export, `provided` what a root provider gives, and `home` the package's name.
 */
function declarationsOf(
  { file, text }: Module,
  offered: ReadonlyMap<string, string>,
  provided: ReadonlySet<string>,
  home: string,
): Declared[] {
  const found: Declared[] = [];
  const scope = { constants: constantsOf(text), provided };
  const throwers = throwersOf(text);
  for (const kind of ['component', 'directive'] as const) {
    const call = DECLARE[kind];
    for (let at = text.indexOf(call); at >= 0; at = text.indexOf(call, at + call.length)) {
      const data = readLiteral(balancedAt(text, text.indexOf('{', at)));
      const className = isMarker(data.type) ? data.type.$ref : '';
      // The name is a file name and an identifier of the kit: only a class name is kept.
      if (!IDENTIFIER.test(className)) continue;
      const head = new RegExp(`\\bclass ${pattern(className)}(?: extends ([\\w$]+))? \\{`).exec(
        text,
      );
      const body = head ? balancedAt(text, head.index + head[0].length - 1) : '';
      const host: Record<string, unknown> = isRecord(data.host) ? data.host : {};
      found.push({
        className,
        kind,
        file,
        selector: stringOf(data.selector).replace(/\s+/g, ' ').trim(),
        minVersion: stringOf(data.minVersion),
        inputs: inputsOf(data.inputs, body, scope.constants),
        outputs: Object.entries(strings(data.outputs))
          .map(([key, source]) => ({ name: key, source }))
          .filter(nameable),
        host: {
          attributes: strings(host.attributes),
          properties: strings(host.properties),
          listeners: strings(host.listeners),
          classes:
            typeof host.classAttribute === 'string'
              ? host.classAttribute.split(/\s+/).filter(Boolean)
              : [],
        },
        template: typeof data.template === 'string' ? data.template : null,
        styles: Array.isArray(data.styles)
          ? data.styles.filter((each): each is string => typeof each === 'string')
          : [],
        scoping: kind === 'component' ? scopingOf(data.encapsulation) : 'none',
        ...declaredMembers(data, body, scope),
        base: head?.[1] ?? null,
        exported: offered.has(className),
        from: offered.get(className) ?? home,
        provides: givenBy(data.providers),
        queries: queriesOf(data.queries),
        firstTemplate: firstTemplateOf(data.viewQueries),
        bodies: [body],
        throwers,
        provided,
        viewContainer: drawsInPlace(body),
      });
    }
  }
  return found;
}

/** What a class inherits is added under what it declares itself: the base first, then its own. */
function inherited(
  own: Declared,
  byName: ReadonlyMap<string, Declared>,
  seen: Set<string>,
): Declared {
  const base = own.base === null || seen.has(own.base) ? undefined : byName.get(own.base);
  if (base === undefined) return own;
  seen.add(base.className);
  const up = inherited(base, byName, seen);
  const merge = <T extends { name: string }>(above: T[], below: T[]): T[] => [
    ...above.filter((each) => !below.some((mine) => mine.name === each.name)),
    ...below,
  ];
  return {
    ...own,
    inputs: merge(up.inputs, own.inputs),
    outputs: merge(up.outputs, own.outputs),
    host: {
      attributes: { ...up.host.attributes, ...own.host.attributes },
      properties: { ...up.host.properties, ...own.host.properties },
      listeners: { ...up.host.listeners, ...own.host.listeners },
      classes: [...new Set([...up.host.classes, ...own.host.classes])],
    },
    constants: { ...up.constants, ...own.constants },
    states: { ...up.states, ...own.states },
    returns: { ...up.returns, ...own.returns },
    queries: merge(up.queries, own.queries),
    firstTemplate: own.firstTemplate ?? up.firstTemplate,
    bodies: [...own.bodies, ...up.bodies],
    throwers: [...own.throwers, ...up.throwers],
    viewContainer: own.viewContainer || up.viewContainer,
  };
}

type Module = { file: string; text: string };

/** The package's modules, each with its text: its fesm2022 files, test harnesses left out. */
export function modulesOf(source: PackageSource): Module[] {
  return source
    .list('fesm2022')
    .filter((name) => name.endsWith('.mjs') && !/testing|harness/.test(name))
    .map((name) => `fesm2022/${name}`)
    .map((file) => ({ file, text: source.read(file) ?? '' }));
}

/**
 * The names the package offers: what the `export { … }` lines of its entry points list. A module
 * whose name starts with `_` is a chunk the entry points share, not an entry point. A local export
 * offers its class (`export { A as B }` is `A`); one from a chunk offers the name it gives
 * (`export { a as B } from './chunk'` is `B`). Each name with the entry point of the first module
 * that offers it, from `entries`; the package's name, `home`, for a module no entry names.
 */
function offeredBy(
  modules: Module[],
  entries: ReadonlyMap<string, string>,
  home: string,
): Map<string, string> {
  const offered = new Map<string, string>();
  for (const { file, text } of modules) {
    if (file.startsWith('fesm2022/_')) continue;
    for (const [, list, from] of text.matchAll(/^export \{([^}]*)\}( from )?/gm))
      for (const one of (list ?? '').split(',')) {
        const names = one.trim().split(/\s+as\s+/);
        const name = from === undefined ? names[0] : names.at(-1);
        if (name && !offered.has(name)) offered.set(name, entries.get(file) ?? home);
      }
  }
  return offered;
}

/**
 * The manifest's `exports` entry points that are no test's, by name (`./button`); none when the
 * manifest names none or does not parse.
 */
function exportsOf(source: PackageSource): [string, unknown][] {
  let manifest: unknown;
  try {
    manifest = JSON.parse(source.read('package.json') ?? '{}');
  } catch {
    // A manifest that does not parse names no entry point.
    return [];
  }
  const exports = isRecord(manifest) ? manifest.exports : undefined;
  if (!isRecord(exports)) return [];
  return Object.entries(exports).filter(
    ([key]) => key.startsWith('.') && !key.split('/').includes('testing'),
  );
}

/** A path the manifest names from the package's folder (`./x`) as a path of the source (`x`). */
const ownPath = (path: string): string => path.replace(/^\.\//, '');

/**
 * The module each entry point of the manifest's `exports` names, with the entry point's name
 * (`./button` of `@tiny/widgets` is `@tiny/widgets/button`). An entry for tests, and one that names
 * no module, are left out.
 */
export function entriesOf(source: PackageSource): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, target] of exportsOf(source)) {
    const file = isRecord(target) ? target.default : target;
    if (typeof file !== 'string' || !file.endsWith('.mjs')) continue;
    entries.set(ownPath(file), `${source.name}${key.slice(1)}`);
  }
  return entries;
}

/**
 * The declaration file a relative module path (`./x.js`, `../y`) names from the file `from`, as a
 * path of the source.
 */
function declarationAt(from: string, path: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const part of path.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return `${parts.join('/').replace(/\.(?:d\.ts|js|mjs)$/, '')}.d.ts`;
}

/**
 * The text of each declaration file (`types`) the manifest's entry points name, and of each file
 * of the package one of those takes declarations from by a relative path (`from './x.js'`),
 * however far, once each: a build that shares types between entry points declares them there.
 */
function typesOf(source: PackageSource): string[] {
  const named = exportsOf(source).flatMap(([, target]) =>
    isRecord(target) && typeof target.types === 'string' ? [ownPath(target.types)] : [],
  );
  const seen = new Set<string>();
  const texts: string[] = [];
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = source.read(file);
    if (text === undefined) return;
    texts.push(text);
    for (const [, path = ''] of text.matchAll(/\bfrom ['"](\.{1,2}\/[^'"]+)['"]/g))
      visit(declarationAt(file, path));
  };
  for (const file of named) visit(file);
  return texts;
}

/** The classes a module declares as others inject them that the entry points offer (`offered`). */
function servicesOf({ text }: Module, offered: ReadonlyMap<string, string>): DeclaredService[] {
  const found: { at: number; service: DeclaredService }[] = [];
  for (const call of PROVIDE)
    for (let at = text.indexOf(call); at >= 0; at = text.indexOf(call, at + call.length)) {
      const data = readLiteral(balancedAt(text, text.indexOf('{', at)));
      const className = isMarker(data.type) ? data.type.$ref : '';
      const from = offered.get(className);
      if (IDENTIFIER.test(className) && from !== undefined)
        found.push({ at, service: { className, from } });
    }
  return found.sort((a, b) => a.at - b.at).map(({ service }) => service);
}

const byText = (a: string, b: string): number => (a < b ? -1 : Number(a > b));

/**
 * A declaration with styles and nothing to draw: a sheet every page loads. One with something on
 * its host or an input draws its own element, so it is a component.
 */
export const isSheet = ({ template, styles, host, inputs }: Declared): boolean =>
  (template === null || template.trim() === '') &&
  styles.length > 0 &&
  inputs.length === 0 &&
  host.classes.length === 0 &&
  [host.attributes, host.properties, host.listeners].every((one) => Object.keys(one).length === 0);

function declaredIn(
  source: PackageSource,
  modules: Module[],
  provided: ReadonlySet<string>,
): Declared[] {
  const offered = offeredBy(modules, entriesOf(source), source.name);
  return modules.flatMap((module) => declarationsOf(module, offered, provided, source.name));
}

/** True when a module of the package holds a component or directive declaration. */
export function holdsDeclarations(source: PackageSource): boolean {
  const declares = ({ text }: Module): boolean =>
    text.includes(DECLARE.component) || text.includes(DECLARE.directive);
  return modulesOf(source).some(declares);
}

/**
 * Every declaration of the package, each with what it inherits. `bases` are the packages its
 * classes extend classes of, or whose directives its templates use: read for those only.
 */
export function readPackage(source: PackageSource, bases: PackageSource[]): AngularPackage {
  const ownModules = modulesOf(source);
  const baseModules = bases.map(modulesOf);
  // What a root provider of the package or of a base gives, a class of either injects.
  const provided = providedOf([ownModules, ...baseModules].flat().map(({ text }) => text));
  const own = declaredIn(source, ownModules, provided);
  const based = bases.flatMap((base, at) => declaredIn(base, baseModules[at] ?? [], provided));
  const byName = new Map([...based, ...own].map((each) => [each.className, each] as const));
  const whole = (each: Declared): Declared => {
    const merged = inherited(each, byName, new Set([each.className]));
    const { classes, properties } = merged.host;
    // A host class binding decides its class over the static list, a base's binding too.
    const kept = classes.filter((name) => !(`class.${name}` in properties));
    return { ...merged, host: { ...merged.host, classes: kept } };
  };
  const fromBases = based.map(whole);
  const namedByOwn = (name: string): boolean => {
    const named = new RegExp(`(?<![\\w$])${pattern(name)}(?![\\w$])`);
    return ownModules.some(({ text }) => named.test(text));
  };
  // A package whose manifest names no entry point is its own one.
  const entries = [...new Set(entriesOf(source).values())];
  const offered = offeredBy(ownModules, entriesOf(source), source.name);
  return {
    name: source.name,
    version: source.version,
    declared: own.map(whole),
    based: fromBases,
    // A base's sheet the package's code names is one its code loads, as its own sheets.
    loads: fromBases.filter((one) => isSheet(one) && namedByOwn(one.className)),
    entries: entries.length === 0 ? [source.name] : entries.sort(byText),
    // A class may declare a member in a base package's class: its type is in that package's files.
    types: [source, ...bases].flatMap(typesOf),
    services: ownModules.flatMap((module) => servicesOf(module, offered)),
  };
}
