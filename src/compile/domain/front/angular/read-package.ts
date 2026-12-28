// A compiled Angular package read as data: every component and directive declaration of its
// fesm2022 files, the classes of its pipes by name, what each class inherits from the class it
// extends, and what the package's entry points offer. Reads only: nothing of the package runs (a
// declaration's object text is read as data, each expression in it that is no data a marker of its
// text).

import type { PackageSource } from '../../source.ts';
import { writtenOn } from './carry/rewrite.ts';
import { callsOf, isMarker, isRecord, signalTransform, typeOf } from './literal.ts';
import {
  balancedAt,
  type ClassMembers,
  constantsOf,
  initialOf,
  pattern,
  providedOf,
} from './members.ts';
import { entriesOf, type Module, modulesOf, offeredBy, typesOf } from './package/entries.ts';
import { displayWritersOf, throwersOf } from './package/functions.ts';
import { declaredMembers, firstTemplateOf, hostedBy, namedBy, queriesOf } from './queries.ts';

export type DeclaredInput = {
  /** The class member a template reads. */
  name: string;
  /** The name a parent writes. */
  source: string;
  kind: 'boolean' | 'number' | 'string' | 'unknown';
  /** Its transform makes a boolean of what it is given: a plain attribute is true, but `false`. */
  asBoolean: boolean;
  /** It has a transform: its class holds what that makes of the value it is given. */
  transformed: boolean;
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
   * The classes the framework makes on its host with it (its host directives), by name, each with
   * the inputs it hands on: the public name of each, then the name its host gives it.
   */
  hostDirectives: { name: string; inputs: string[] }[];
  /**
   * Its content queries, its bases' too: the field each fills, whether it keeps only its first
   * match, and the class or token it asks for, by name; null for one that asks for a template's
   * reference name, which is then its `ref`.
   */
  queries: { name: string; first: boolean; predicate: string | null; ref: string | null }[];
  /** The field a view query fills with the first template of its own, its base's too; or null. */
  firstTemplate: string | null;
  /** The reference names its view queries ask for, its base's too. */
  viewRefs: string[];
  /** The class's body, then each base class's: where an open member's definition is read. */
  bodies: string[];
  /** The functions of its module that throw (`throwersOf`), its bases' modules' too. */
  throwers: string[];
  /** The functions of its module that write an element's display (`displayWritersOf`), its bases' too. */
  writers: string[];
  /** What a root provider of the package or of a base gives, by name (`providedOf`). */
  provided: ReadonlySet<string>;
  /** The class draws views where its element stands (`drawsInPlace`). */
  viewContainer: boolean;
  /** The class hands its template on to be drawn somewhere else (`handsOn`). */
  handsOn: boolean;
  /** The names a template names it by (`#name="exportName"`). */
  exportAs: string[];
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
  /** Its provider functions that take something and ask for nothing, and the entry point of each. */
  free: { name: string; from: string }[];
  /** The classes of the pipes it and its bases declare, by the name a template uses each by. */
  pipes: ReadonlyMap<string, string>;
};

/** A class others inject (a service), the entry point that offers it, and its class's body. */
export type DeclaredService = { className: string; from: string; body: string };

const DECLARE = {
  component: 'ɵɵngDeclareComponent(',
  directive: 'ɵɵngDeclareDirective(',
} as const;
/** The calls that declare a class others inject. */
const PROVIDE = ['ɵɵngDeclareInjectable(', 'ɵɵngDeclareService('] as const;
/** The call that declares how the framework makes a class. */
const FACTORY = 'ɵɵngDeclareFactory(';
/** The call that declares a pipe. */
const PIPE = 'ɵɵngDeclarePipe(';
/** `inject(ViewContainerRef)` in a field, or the token in a factory's `deps`. */
const VIEW_CONTAINER = /\b(?:inject\(|token: )(?:[\w$]+\.)?ViewContainerRef\b/;
/** A class that takes its element's template: it stands on a template a class draws. */
export const TAKES_TEMPLATE = /\b(?:inject\(|token: )(?:[\w$]+\.)?TemplateRef\b/;

/**
 * True when a class that takes the view container where its element stands takes its template too,
 * and makes no view of it itself: it hands the template on to be drawn somewhere else (a portal
 * attached elsewhere once open).
 */
const handsOn = (body: string): boolean =>
  VIEW_CONTAINER.test(body) && TAKES_TEMPLATE.test(body) && !body.includes('.createEmbeddedView(');

/** True when a class draws views where its element stands: it takes the view container there. */
const drawsInPlace = (body: string): boolean => VIEW_CONTAINER.test(body) && !handsOn(body);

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

/** By its transform's text: `booleanAttribute`, `numberAttribute`, or a function calling one. */
function transformKind(text: string): DeclaredInput['kind'] {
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
      // A signal input's transform is in its own call; the declaration's is null.
      const text = isMarker(transform) ? transform.$ref : signalTransform(body, name);
      const byTransform = transformKind(text);
      const kind = byTransform === 'unknown' ? kindOfLiteral(initial) : byTransform;
      const asBoolean = byTransform === 'boolean';
      const transformed = text !== '';
      return { name, source, kind, asBoolean, transformed, signal, required, initial };
    })
    .filter(nameable);
}

function scopingOf(value: unknown): Declared['scoping'] {
  const text = isMarker(value) ? value.$ref : '';
  if (text.endsWith('.None')) return 'none';
  return text.includes('Shadow') ? 'shadow' : 'emulated';
}

/** The body of the class `className` a module's text declares, and the class it extends. */
function classOf(text: string, className: string): { body: string; base: string | null } {
  const head = new RegExp(`\\bclass ${pattern(className)}(?: extends ([\\w$]+))? \\{`).exec(text);
  return {
    body: head ? balancedAt(text, head.index + head[0].length - 1) : '',
    base: head?.[1] ?? null,
  };
}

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
  const scope = { constants: constantsOf(text), provided, written: new Set(writtenOn(text)) };
  const throwers = throwersOf(text);
  const writers = displayWritersOf(text);
  for (const kind of ['component', 'directive'] as const)
    for (const call of callsOf(text, DECLARE[kind])) {
      const { data } = call;
      const className = typeOf(call);
      // The name is a file name and an identifier of the kit: only a class name is kept.
      if (!IDENTIFIER.test(className)) continue;
      const { body, base } = classOf(text, className);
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
        base,
        exported: offered.has(className),
        from: offered.get(className) ?? home,
        provides: namedBy(data.providers, 'provide'),
        hostDirectives: hostedBy(data.hostDirectives),
        queries: queriesOf(data.queries),
        firstTemplate: firstTemplateOf(data.viewQueries, String(data.template)),
        viewRefs: queriesOf(data.viewQueries).flatMap(({ ref }) => ref ?? []),
        bodies: [body],
        throwers,
        writers,
        provided,
        viewContainer: drawsInPlace(body),
        handsOn: handsOn(body),
        exportAs: Array.isArray(data.exportAs) ? data.exportAs.map(stringOf) : [],
      });
    }
  return found;
}

/** A class with no declaration between a declared one and its base: the class it extends, its body. */
type Between = { base: string; body: string };

/** A class that extends another, by its own name or the one that holds it (`Name = class …`). */
const EXTENDS = /(?:\bclass ([\w$]+)|(?<![\w$.])([\w$]+) = class(?: [\w$]+)?) extends ([\w$]+) \{/g;

/** Each class of a module's text that extends another and has no declaration (`byName`), by name. */
const betweenIn = (text: string, byName: ReadonlyMap<string, Declared>): [string, Between][] =>
  [...text.matchAll(EXTENDS)].flatMap((head): [string, Between][] => {
    const [whole, named, held, base = ''] = head;
    const name = named ?? held ?? '';
    if (byName.has(name)) return [];
    return [[name, { base, body: balancedAt(text, (head.index ?? 0) + whole.length - 1) }]];
  });

/**
 * What a class inherits is added under what it declares itself: the base first, then its own. Its
 * base is the nearest declared one: a class with no declaration on the way (`between`) adds its body.
 */
function inherited(
  own: Declared,
  byName: ReadonlyMap<string, Declared>,
  between: ReadonlyMap<string, Between>,
  seen: Set<string>,
): Declared {
  const passed: string[] = [];
  let above = own.base ?? '';
  for (let one = between.get(above); one && !seen.has(above); one = between.get(above)) {
    seen.add(above);
    passed.push(one.body);
    above = one.base;
  }
  const base = seen.has(above) ? undefined : byName.get(above);
  if (base === undefined) return own;
  seen.add(base.className);
  const up = inherited(base, byName, between, seen);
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
    viewRefs: [...up.viewRefs, ...own.viewRefs],
    bodies: [...own.bodies, ...passed, ...up.bodies],
    throwers: [...own.throwers, ...up.throwers],
    writers: [...own.writers, ...up.writers],
    viewContainer: own.viewContainer || up.viewContainer,
    handsOn: own.handsOn || up.handsOn,
  };
}

/** A declared provider function with what it takes. */
const PROVIDER = /\bfunction (provide[A-Z]\w*)\(([^()]+)\)/g;

/** The provider functions a declaration file's text gives each parameter of which may be left out. */
const freeIn = (
  text: string,
  offered: ReadonlyMap<string, string>,
): { name: string; from: string }[] =>
  Array.from(text.matchAll(PROVIDER), ([, name = '', takes = '']) => ({ name, takes })).flatMap(
    ({ name, takes }) => {
      const from = offered.get(name);
      const free = takes.split(',').every((one) => /^\s*\w+\?:/.test(one));
      return free && from !== undefined ? [{ name, from }] : [];
    },
  );

/**
 * The classes a module declares as others inject them that the entry points offer (`offered`).
 * One whose factory the compiler declared invalid is an abstract class the framework cannot make:
 * only a provider of a part gives it.
 */
function servicesOf({ text }: Module, offered: ReadonlyMap<string, string>): DeclaredService[] {
  const unmade = new Set(
    callsOf(text, FACTORY)
      .filter(({ data }) => data.deps === 'invalid')
      .map(typeOf),
  );
  return PROVIDE.flatMap((call) => callsOf(text, call))
    .sort((a, b) => a.at - b.at)
    .flatMap((one) => {
      const className = typeOf(one);
      const from = offered.get(className);
      return IDENTIFIER.test(className) && from !== undefined && !unmade.has(className)
        ? [{ className, from, body: classOf(text, className).body }]
        : [];
    });
}

/** The pipes a module declares: each one's name and its class. */
const pipesOf = ({ text }: Module): [string, string][] =>
  callsOf(text, PIPE).flatMap((call) => {
    const { name } = call.data;
    const className = typeOf(call);
    return typeof name === 'string' && IDENTIFIER.test(className) ? [[name, className]] : [];
  });

const byText = (a: string, b: string): number => (a < b ? -1 : Number(a > b));

/** True for a declaration with styles and nothing to draw, whatever stands on its host. */
const onlyStyles = ({ template, styles, inputs }: Declared): boolean =>
  (template === null || template.trim() === '') && styles.length > 0 && inputs.length === 0;

/**
 * A declaration with styles and nothing to draw: a sheet every page loads. One with something on
 * its host or an input draws its own element, so it is a component.
 */
export const isSheet = (one: Declared): boolean =>
  onlyStyles(one) &&
  one.host.classes.length === 0 &&
  [one.host.attributes, one.host.properties, one.host.listeners].every(
    (each) => Object.keys(each).length === 0,
  );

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
  const between = new Map(
    [...baseModules.flat(), ...ownModules].flatMap(({ text }) => betweenIn(text, byName)),
  );
  const whole = (each: Declared): Declared => {
    const merged = inherited(each, byName, between, new Set([each.className]));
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
  const hands = fromBases.filter((one) => one.handsOn && namedByOwn(one.className));
  // A package whose manifest names no entry point is its own one.
  const entries = [...new Set(entriesOf(source).values())];
  const offered = offeredBy(ownModules, entriesOf(source), source.name);
  return {
    name: source.name,
    version: source.version,
    declared: own.map(whole),
    based: fromBases,
    // A base's sheet the package's code names is one its code loads, as its own sheets; so are the
    // styles in the module of a directive it names that hands a template on: what the base's code
    // loads to place it.
    loads: fromBases.filter(
      (one) =>
        (isSheet(one) && namedByOwn(one.className)) ||
        (onlyStyles(one) && hands.some(({ file }) => file === one.file)),
    ),
    entries: entries.length === 0 ? [source.name] : entries.sort(byText),
    // A class may declare a member in a base package's class: its type is in that package's files.
    types: [source, ...bases].flatMap(typesOf),
    services: ownModules.flatMap((module) => servicesOf(module, offered)),
    free: typesOf(source).flatMap((text) => freeIn(text, offered)),
    // The package's own pipe wins over a base's of the same name.
    pipes: new Map([...baseModules.flat(), ...ownModules].flatMap(pipesOf)),
  };
}
