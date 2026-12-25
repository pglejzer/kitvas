// The Angular front end: an installed package's declarations as the IR. It reads through the
// package source and the parser it is handed; nothing of the package runs. A declaration with
// styles and nothing to draw is a sheet; one made for a newer Angular than the parser, or whose
// template the parser refuses, is not compiled and says why.

import type { Ir, IrComponent, IrExpr, IrOpen } from '../../ir.ts';
import type { IrTakes } from '../../ir-takes.ts';
import { type Head, headsOf, stylesHost } from '../../owners.ts';
import { type Alternative, alternatives, fit } from '../../selector.ts';
import type { AngularParser, PackageSource } from '../../source.ts';
import { namedSheets } from '../vue/front.ts';
import { templateSlots, unasked } from './asked.ts';
import { openedByCode } from './by-code.ts';
import { carriedOf } from './carry/carry.ts';
import { broughtBy } from './host.ts';
import { definitionOf, pattern } from './members.ts';
import { newReading, type Tools } from './names.ts';
import { drawersOf, feeds, fromHolder, viewedIn } from './needs.ts';
import {
  type Declared,
  type DeclaredService,
  holdsDeclarations,
  isSheet,
  readPackage,
} from './read-package.ts';
import { fedByServices } from './service.ts';
import { readSheets, type Sheets } from './sheets.ts';
import { attributesAtRest, placeOf, standOf, UNNAMED } from './stand.ts';
import { type Matchers, readHost, readTemplate } from './template.ts';
import { callOf, type Declarations, declarationsOf, opened, triggerOf } from './trigger.ts';
import { withItems } from './types/items.ts';
import { takesOf } from './types/takes.ts';

/** The package the front end reads, and the packages its classes extend or its templates use. */
export type FrontInput = { source: PackageSource; bases: PackageSource[] };

type Context = {
  tools: Tools;
  /** What the package's sheets name: every component's look can see them (rule 11). */
  shared: Sheets;
  /** The components that draw, each with its sheet's first compounds (`owners.ts`). */
  drawn: { declared: Declared; heads: Head[] }[];
  matchers: Matchers;
  /**
   * The package's own drawn declarations, in its order, and its declaration files, its bases' too:
   * what opens a part, and the types of the members its stand gives.
   */
  triggers: { drawn: Declared[]; declarations: Declarations };
  /** What the declaration files say a declaration's inputs and outputs take. */
  takes: (declared: Declared) => IrTakes;
  /** The classes others inject that the package offers: a stand names those the run must give. */
  services: readonly DeclaredService[];
};

/**
 * What reading a declaration's host and template gives; `parts`: the template is only parts its
 * class draws somewhere else; `inPlace`: the open names read where the component stands.
 */
type Read = Pick<IrComponent, 'slots' | 'template' | 'open' | 'counts' | 'why' | 'pipes'> &
  Pick<IrComponent['host'], 'bound' | 'listeners' | 'motion'> & {
    parts: boolean;
    inPlace: Set<string>;
  };

/** A version's major number; NaN when it names none. */
const major = (version: string): number => Number.parseInt(version, 10);

/**
 * An alternative an element answers by its attribute names (no class asked), or by its tag alone
 * when that is a custom element's: what a plain tag's alternative asks with it may be left out of
 * it (`:not(…)`).
 */
const byNames = (one: Alternative, tag: string, has: ReadonlySet<string>): boolean =>
  one.classes.length === 0 &&
  (one.attributes.length > 0 || one.tag?.includes('-') === true) &&
  (one.tag === null || one.tag === tag.toLowerCase()) &&
  one.attributes.every((name) => has.has(name));

/**
 * What the package's selectors make of an element: its components, and the directives on it.
 * `drawn`: the package's own declarations, then its bases' components; `directives` its bases'
 * too.
 */
function matchersOf(drawn: Declared[], directives: Declared[]): Matchers {
  const components = drawn.filter((one) => one.kind === 'component');
  const asked = directives.map((declared) => ({ declared, list: alternatives(declared.selector) }));
  const matching = (tag: string, attributes: string[]): Declared[] => {
    const has = new Set(attributes.map((name) => name.toLowerCase()));
    return asked.flatMap(({ declared, list }) =>
      list.some((one) => byNames(one, tag, has)) ? [declared] : [],
    );
  };
  return {
    // The component whose alternative asks the most of the element wins, the first on a tie (the
    // package's own before a base's); one that asks another value of an attribute the template
    // writes plainly is not the element's.
    componentOf: (tag, attributes, held) => {
      let best: { name: string; weight: number } | null = null;
      for (const declared of components) {
        const weight = fit(declared.selector, tag, attributes, [], held);
        if (weight > (best?.weight ?? 0)) best = { name: declared.className, weight };
      }
      return best?.name ?? null;
    },
    directiveInput: (tag, attributes, name) => {
      for (const declared of matching(tag, attributes)) {
        const input = declared.inputs.find((one) => one.source === name);
        if (input === undefined) continue;
        const read = new RegExp(`(?<![\\w$.])${pattern(input.name)}(?![\\w$])`);
        const looks = Object.fromEntries(
          Object.entries(declared.host.properties).filter(([, value]) => read.test(value)),
        );
        return { looks, member: input.name, directive: declared.className };
      }
      return null;
    },
    directiveOutput: (tag, attributes, name) => {
      for (const declared of matching(tag, attributes)) {
        const output = declared.outputs.find((one) => one.source === name);
        if (output !== undefined) return { directive: declared.className, member: output.name };
      }
      return null;
    },
    directiveNamed: (tag, attributes, name) =>
      matching(tag, attributes).find((one) => one.exportAs.includes(name))?.className ?? null,
    exportsAs: (component, name) =>
      components.some((one) => one.className === component && one.exportAs.includes(name)),
    drawing: (tag, attributes) => {
      const [only, another] = matching(tag, attributes).filter(
        (one) => one.viewContainer || one.handsOn,
      );
      if (only === undefined || another !== undefined) return null;
      return { directive: only.className, elsewhere: !only.viewContainer };
    },
    // A directive's host directives stand on its element after it, given nothing: the class runtime
    // makes them with it, and its mark finds them made.
    directivesOf: (tag, attributes, plain) =>
      Object.fromEntries(
        matching(tag, attributes).flatMap((declared) => [
          [
            declared.className,
            Object.fromEntries(
              declared.inputs
                .filter((input) => Object.hasOwn(plain, input.source))
                .map((input) => {
                  const text = plain[input.source] ?? '';
                  const value = input.asBoolean ? text !== 'false' : text;
                  return [input.name, { kind: 'literal', value }] as const;
                }),
            ),
          ] as const,
          ...declared.hostDirectives.map(({ name }) => [name, {}] as const),
        ]),
      ),
    feeds: (name, component) => {
      const giver = directives.find((one) => one.className === name);
      const taker = components.find((one) => one.className === component);
      return giver !== undefined && taker !== undefined && feeds(giver, taker);
    },
    outlet: (tag, ...names) => matching(tag, names).some((declared) => declared.viewContainer),
    hostOf: (tag, attributes) => {
      const found = matching(tag, attributes);
      const bound = new Set(found.flatMap((declared) => Object.keys(declared.host.properties)));
      const classes = new Set(found.flatMap((declared) => declared.host.classes));
      const statics = found.flatMap((declared) => Object.entries(declared.host.attributes));
      return {
        classes: [...classes].filter((name) => !bound.has(`class.${name}`)),
        attributes: Object.fromEntries(statics.filter(([name]) => !bound.has(`attr.${name}`))),
      };
    },
  };
}

/** Each open member's definition in its class or a base, in open order, once each. */
function definitionsOf(declared: Declared, open: IrOpen[]): IrComponent['definitions'] {
  const found: IrComponent['definitions'] = [];
  for (const { name } of open) {
    if (found.some((one) => one.name === name)) continue;
    const text = definitionOf(declared.bodies, name);
    if (text !== null) found.push({ name, text });
  }
  return found;
}

/** The host and the template read, or why a declaration for a newer Angular is not read. */
function readOf(context: Context, declared: Declared, tags: string[]): Read {
  const { full } = context.tools.parser.VERSION;
  if (major(declared.minVersion) > major(full)) {
    // The IR names no technology: the reason gives the two versions only.
    const why = `needs version ${declared.minVersion} or newer; the parser is ${full}`;
    return {
      bound: [],
      listeners: [],
      slots: [],
      template: [{ kind: 'unknown', source: declared.template ?? '' }],
      open: [],
      counts: { parts: 1, written: 0 },
      why,
      parts: false,
      inPlace: new Set(),
    };
  }
  const own = (name: string): boolean => declared.inputs.some((input) => input.name === name);
  const unlessInput = (values: Record<string, string>): Map<string, string> =>
    new Map(Object.entries(values).filter(([name]) => !own(name)));
  // A directive draws nothing: only a component's view draws the templates its user gives.
  const templates = declared.template === null ? [] : templateSlots(declared);
  const constants = unlessInput(declared.constants);
  const states = unlessInput(declared.states);
  const returns = new Map(Object.entries(declared.returns));
  // What it holds of the part it may stand in is known only where it stands alone: a state, null at
  // rest. What the constructor worked out of that null is not known.
  const all = context.drawn.map((one) => one.declared);
  const { holder } = placeOf(declared, all);
  const parent = all.find((one) => one.className === holder);
  for (const name of parent === undefined ? [] : fromHolder(declared, parent)) {
    const alone = constants.get(name);
    if (alone !== undefined) states.set(name, alone);
    constants.delete(name);
    returns.delete(name);
  }
  const members = {
    props: new Map(declared.inputs.map((input) => [input.name, input.signal] as const)),
    events: new Set(declared.outputs.map((output) => output.name)),
    constants,
    states,
    templates: new Map(templates.map(({ member, slot }) => [member, slot.name])),
    returns,
    holds: attributesAtRest(declared, tags),
  };
  // Rule 11: the component's own styles, the package's sheets, and each other component's sheet
  // that styles the host where it stands.
  const host = { tags, classes: declared.host.classes };
  const owners = context.drawn.filter(
    (other) => other.declared !== declared && stylesHost(other.heads, host),
  );
  const sheets = readSheets(
    [...declared.styles, ...owners.flatMap((owner) => owner.declared.styles)],
    context.shared,
  );
  const readBy = () => {
    const reading = newReading(context.tools, members, sheets);
    const onHost = readHost(declared.host, tags[0] ?? 'div', reading);
    const read =
      declared.template === null
        ? { nodes: [], slots: [], why: null, parts: false }
        : readTemplate(declared.template, reading, context.matchers, declared.viewRefs);
    return { reading, onHost, read };
  };
  let made = readBy();
  // A field only the view writes is a state too, though no line of the class sets it: read again
  // as one, as what the view reads before the write took it for a constant.
  const wrote = [...made.reading.wrote].filter((name) => constants.has(name));
  if (wrote.length > 0) {
    for (const name of wrote) {
      states.set(name, constants.get(name) ?? 'null');
      constants.delete(name);
    }
    made = readBy();
  }
  const { reading, onHost, read } = made;
  return {
    ...onHost,
    slots: [...read.slots, ...templates.map(({ slot }) => slot)],
    template: read.nodes,
    open: reading.open,
    counts: { parts: reading.parts, written: reading.written },
    why: read.why,
    parts: read.parts,
    inPlace: reading.inPlace,
    ...(reading.pipes.size === 0 ? {} : { pipes: [...reading.pipes] }),
  };
}

/**
 * A component's styles with its own element (`:host`, `:host(.a)`) named by its tag: a copy draws
 * that element with no shadow tree, where `:host` matches nothing. Only the tag of a custom element
 * is the component's alone; with any other the styles stay as written.
 */
function hostNamed(styles: string[], tags: string[]): string[] {
  const [tag] = tags;
  if (tags.length !== 1 || !tag?.includes('-')) return styles;
  return styles.map((css) =>
    css.replace(/:host(\(|(?![\w-]))/g, (_all, open: string) => (open ? `${tag}:is(` : tag)),
  );
}

/**
 * What a component binds to its host directives, by name: to each input it hands on, its own input
 * of the name it gives that one, as the framework gives a value to both.
 */
const handedOn = (context: Context, declared: Declared): Record<string, Record<string, IrExpr>> =>
  Object.fromEntries(
    declared.hostDirectives.map(({ name, inputs }) => {
      const directive = context.drawn.find((one) => one.declared.className === name)?.declared;
      const bound = (directive?.inputs ?? []).flatMap((input): [string, IrExpr][] => {
        // Its public name stands at an even place, the name its host gives it after it.
        const at = inputs.findIndex((one, place) => place % 2 === 0 && one === input.source);
        const own = declared.inputs.find((one) => at !== -1 && one.source === inputs[at + 1]);
        if (own === undefined) return [];
        return [[input.name, { kind: 'read', from: 'prop', name: own.name }]];
      });
      return [name, Object.fromEntries(bound)];
    }),
  );

function componentOf(context: Context, declared: Declared): IrComponent {
  const list = alternatives(declared.selector);
  // The framework's template is never an element of the page: a directive on it has no tag.
  const tags = list.flatMap(({ tag }) => (tag === null || tag === 'ng-template' ? [] : [tag]));
  // A template that writes its elements in the SVG namespace (`<svg:path>`) with no `svg` of its
  // own is drawn inside its host, which is then an `svg`, whatever the selector names.
  const template = declared.template ?? '';
  const inSvg = tags.length === 0 && /<svg:\w/.test(template) && !/<svg[\s/>]/.test(template);
  const host = inSvg ? ['svg'] : [...new Set(tags)];
  const read = readOf(context, declared, host);
  // A directive the component's one tag alone matches stands on its element wherever it is written.
  // One that one of several matches stands there while the component is drawn with that tag.
  const tagged = declared.kind === 'component' ? host : [];
  const alone = tagged.length === 1 ? (tagged[0] ?? '') : '';
  const beside = context.matchers.hostOf(alone, []);
  const { onTag, bound } = broughtBy(
    tagged.length > 1 ? tagged : [],
    declared.host,
    read.bound,
    context.matchers,
  );
  const directives: Record<string, Record<string, IrExpr>> = {
    ...handedOn(context, declared),
    ...context.matchers.directivesOf(alone, [], {}),
  };
  const made: IrComponent = {
    name: declared.className,
    selector: declared.selector,
    origin: { file: declared.file, kind: declared.kind },
    exported: declared.exported,
    why: read.why,
    host: {
      tags: host,
      classes: [...new Set([...declared.host.classes, ...beside.classes])],
      attributes: { ...beside.attributes, ...declared.host.attributes },
      bound: [...read.bound, ...bound],
      listeners: read.listeners,
      ...(Object.keys(directives).length === 0 ? {} : { directives }),
      ...(Object.keys(onTag).length === 0 ? {} : { onTag }),
      ...(read.motion === undefined ? {} : { motion: read.motion }),
    },
    props: declared.inputs.map(({ name, source, kind, initial, transformed }) => ({
      name,
      source,
      kind,
      initial,
      ...(transformed ? { transformed } : {}),
    })),
    events: declared.outputs,
    takes: context.takes(declared),
    state: declared.outputs.flatMap((output) => {
      const prop = declared.inputs.find((input) => `${input.source}Change` === output.source);
      return prop === undefined ? [] : [{ prop: prop.name, event: output.name }];
    }),
    slots: read.slots,
    template: read.template,
    styles: hostNamed(declared.styles, host),
    scoping: declared.scoping,
    open: read.open,
    definitions: definitionsOf(declared, read.open),
    ...(declared.firstTemplate === null ? {} : { viewTemplate: declared.firstTemplate }),
    ...(read.pipes === undefined ? {} : { pipes: read.pipes }),
    counts: read.counts,
    stand: standOf(
      declared,
      host,
      context.drawn.map((one) => one.declared),
      context.triggers.declarations,
      read.inPlace,
      context.tools,
      read.slots,
      context.services,
    ),
  };
  if (!read.parts) return made;
  const { drawn, declarations } = context.triggers;
  // A part a parent draws from its template shows as that parent draws it: no directive opens it,
  // though one on the parent's own view may take it.
  if (drawersOf(declared, drawn).length > 0) return opened(made, null, undefined);
  const call = callOf(declared.className, declarations);
  return opened(made, triggerOf(declared, drawn, declarations, call !== undefined), call);
}

/**
 * The package as the IR: its components (and its bases' its templates draw), its sheets (and its
 * bases' its code loads), and what it skips: the base classes, and the marks on templates nothing
 * of it draws (`unasked`).
 */
function ir(input: FrontInput, parser: AngularParser): Ir {
  const pkg = readPackage(input.source, input.bases);
  const sheets = [...pkg.declared.filter(isSheet), ...pkg.loads];
  const imported = namedSheets(input.source);
  // One with no selector another declaration extends: no markup writes it, only what extends it.
  const isBase = (one: Declared): boolean =>
    one.selector === '' ||
    (one.selector === UNNAMED && pkg.declared.some(({ base }) => base === one.className));
  const drawn = pkg.declared.filter(
    (one) => !isBase(one) && !isSheet(one) && !unasked(one, pkg.declared),
  );
  const directives = [...pkg.declared, ...pkg.based].filter(
    (one) => one.kind === 'directive' && one.selector !== '',
  );
  const offered = pkg.based.filter(
    (one) => one.kind === 'component' && one.selector !== '' && !isSheet(one),
  );
  const matchers = matchersOf([...drawn, ...offered], directives);
  const declarations = declarationsOf(pkg.types);
  // The components the templates read draw, by name.
  const named = new Set<string>();
  const context: Context = {
    tools: { parser, registry: new parser.DomElementSchemaRegistry(), pipes: pkg.pipes },
    shared: readSheets([
      ...sheets.flatMap((one) => one.styles),
      ...Array.from(imported.keys(), (file) => input.source.read(file) ?? ''),
    ]),
    drawn: drawn.map((declared) => ({ declared, heads: headsOf(declared.styles.join('\n')) })),
    matchers: {
      ...matchers,
      componentOf: (tag, attributes, held) => {
        const name = matchers.componentOf(tag, attributes, held);
        if (name !== null) named.add(name);
        return name;
      },
    },
    triggers: { drawn, declarations },
    takes: takesOf(drawn, declarations),
    services: pkg.services,
  };
  const made = drawn.map((one) =>
    withItems(viewedIn(componentOf(context, one), one, drawn), one, declarations),
  );
  // Each base's component a template read draws, its own template read in turn: a part of the
  // kit, which the package does not offer.
  const parts: IrComponent[] = [];
  const next = (): Declared | undefined =>
    offered.find(
      (one) => named.has(one.className) && !parts.some((part) => part.name === one.className),
    );
  for (let one = next(); one !== undefined; one = next())
    parts.push({ ...componentOf(context, one), exported: false });
  const byCode = [
    ...fedByServices(
      openedByCode(made, drawn, pkg.services, declarations),
      drawn,
      pkg.services,
      declarations,
    ),
    ...parts,
  ];
  // The package's own class code, and its bases', answers each open member it can in the copies.
  const free = new Set(pkg.free.map(({ name }) => name));
  const carried = carriedOf([input.source, ...input.bases], byCode, free);
  return {
    source: { package: pkg.name, version: pkg.version },
    technology: 'angular',
    entries: pkg.entries,
    styles: [...imported.values()],
    free: pkg.free,
    components: carried.components,
    sheets: sheets.map((one) => ({ name: one.className, css: one.styles.join('\n') })),
    skipped: [
      ...pkg.declared
        .filter((one) => isBase(one) && !isSheet(one))
        .map((one) => ({ name: one.className, why: 'a base class with no selector' })),
      ...pkg.declared
        .filter((one) => unasked(one, pkg.declared))
        .map((one) => ({
          name: one.className,
          why: 'a mark on a template that nothing of the package asks for',
        })),
    ],
    ...(carried.files.length === 0 ? {} : { carried: carried.files }),
  };
}

/** True when the package has a manifest and a module that declares components or directives. */
const reads = (source: PackageSource): boolean =>
  source.read('package.json') !== undefined && holdsDeclarations(source);

export const angularPackage = { reads, ir };
