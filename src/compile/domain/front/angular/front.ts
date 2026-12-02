// The Angular front end: an installed package's declarations as the IR. It reads through the
// package source and the parser it is handed; nothing of the package runs. A declaration with
// styles and nothing to draw is a sheet; one made for a newer Angular than the parser, or whose
// template the parser refuses, is not compiled and says why.

import type { Ir, IrComponent, IrOpen } from '../../ir.ts';
import { type Head, headsOf, stylesHost } from '../../owners.ts';
import { type Alternative, alternatives, fit } from '../../selector.ts';
import type { AngularParser, PackageSource } from '../../source.ts';
import { definitionOf, pattern } from './members.ts';
import { newReading, type Tools } from './names.ts';
import { type Declared, holdsDeclarations, readPackage } from './read-package.ts';
import { readSheets } from './sheets.ts';
import { standOf } from './stand.ts';
import { type Matchers, readHost, readTemplate } from './template.ts';

/** The package the front end reads, and the packages its classes extend or its templates use. */
export type FrontInput = { source: PackageSource; bases: PackageSource[] };

type Context = {
  tools: Tools;
  /** The styles of the package's sheets: every component's look can see them (rule 11). */
  shared: string[];
  /** The components that draw, each with its sheet's first compounds (`owners.ts`). */
  drawn: { declared: Declared; heads: Head[] }[];
  matchers: Matchers;
};

/** What reading a declaration's host and template gives. */
type Read = Pick<IrComponent, 'slots' | 'template' | 'open' | 'counts' | 'why'> &
  Pick<IrComponent['host'], 'bound' | 'listeners'>;

/** A declaration with styles and nothing to draw: a sheet every page loads. */
const isSheet = (declared: Declared): boolean =>
  (declared.template === null || declared.template.trim() === '') && declared.styles.length > 0;

/** A version's major number; NaN when it names none. */
const major = (version: string): number => Number.parseInt(version, 10);

/** An alternative an element answers by its attribute names alone (no class asked). */
const byAttributes = (one: Alternative, tag: string, has: ReadonlySet<string>): boolean =>
  one.classes.length === 0 &&
  one.attributes.length > 0 &&
  (one.tag === null || one.tag === tag.toLowerCase()) &&
  one.attributes.every((name) => has.has(name));

/** What the package's selectors make of an element: its components, and the directives on it. */
function matchersOf(components: Declared[], directives: Declared[]): Matchers {
  const asked = directives.map((declared) => ({ declared, list: alternatives(declared.selector) }));
  const matching = (tag: string, attributes: string[]): Declared[] => {
    const has = new Set(attributes.map((name) => name.toLowerCase()));
    return asked.flatMap(({ declared, list }) =>
      list.some((one) => byAttributes(one, tag, has)) ? [declared] : [],
    );
  };
  return {
    // The component whose alternative asks the most of the element wins.
    componentOf: (tag, attributes) => {
      let best: { name: string; weight: number } | null = null;
      for (const declared of components) {
        const weight = fit(declared.selector, tag, attributes, []);
        if (weight > (best?.weight ?? 0)) best = { name: declared.className, weight };
      }
      return best?.name ?? null;
    },
    directiveInput: (tag, attributes, name) => {
      for (const declared of matching(tag, attributes)) {
        const input = declared.inputs.find((one) => one.source === name);
        if (input === undefined) continue;
        const read = new RegExp(`(?<![\\w$.])${pattern(input.name)}(?![\\w$])`);
        const shown = Object.values(declared.host.properties).some((value) => read.test(value));
        return shown ? 'look' : 'behaviour';
      }
      return null;
    },
    outlet: (tag, name) => matching(tag, [name]).some((declared) => declared.viewContainer),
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
    };
  }
  const own = (name: string): boolean => declared.inputs.some((input) => input.name === name);
  const unlessInput = (values: Record<string, string>): Map<string, string> =>
    new Map(Object.entries(values).filter(([name]) => !own(name)));
  const members = {
    props: new Map(declared.inputs.map((input) => [input.name, input.signal] as const)),
    events: new Set(declared.outputs.map((output) => output.name)),
    constants: unlessInput(declared.constants),
    states: unlessInput(declared.states),
    returns: new Map(Object.entries(declared.returns)),
  };
  // Rule 11: the component's own styles, the package's sheets, and each other component's sheet
  // that styles the host where it stands.
  const host = { tags, classes: declared.host.classes };
  const owners = context.drawn.filter(
    (other) => other.declared !== declared && stylesHost(other.heads, host),
  );
  const sheets = readSheets([
    ...declared.styles,
    ...context.shared,
    ...owners.flatMap((owner) => owner.declared.styles),
  ]);
  const reading = newReading(context.tools, members, sheets);
  const onHost = readHost(declared.host, tags[0] ?? 'div', reading);
  const read =
    declared.template === null
      ? { nodes: [], slots: [], why: null }
      : readTemplate(declared.template, reading, context.matchers);
  return {
    ...onHost,
    slots: read.slots,
    template: read.nodes,
    open: reading.open,
    counts: { parts: reading.parts, written: reading.written },
    why: read.why,
  };
}

function componentOf(context: Context, declared: Declared): IrComponent {
  const list = alternatives(declared.selector);
  const host = [...new Set(list.flatMap((one) => (one.tag === null ? [] : [one.tag])))];
  const read = readOf(context, declared, host);
  return {
    name: declared.className,
    selector: declared.selector,
    origin: { file: declared.file, kind: declared.kind },
    exported: declared.exported,
    why: read.why,
    host: {
      tags: host,
      classes: declared.host.classes,
      attributes: declared.host.attributes,
      bound: read.bound,
      listeners: read.listeners,
    },
    props: declared.inputs.map(({ name, source, kind, initial }) => ({
      name,
      source,
      kind,
      initial,
    })),
    events: declared.outputs,
    state: declared.outputs.flatMap((output) => {
      const prop = declared.inputs.find((input) => `${input.source}Change` === output.source);
      return prop === undefined ? [] : [{ prop: prop.name, event: output.name }];
    }),
    slots: read.slots,
    template: read.template,
    styles: declared.styles,
    scoping: declared.scoping,
    open: read.open,
    definitions: definitionsOf(declared, read.open),
    counts: read.counts,
    stand: standOf(
      declared,
      host,
      context.drawn.map((one) => one.declared),
    ),
  };
}

/** The package as the IR: its components, its sheets, and the base classes it skips. */
function ir(input: FrontInput, parser: AngularParser): Ir {
  const pkg = readPackage(input.source, input.bases);
  const sheets = pkg.declared.filter(isSheet);
  const drawn = pkg.declared.filter((one) => one.selector !== '' && !isSheet(one));
  const directives = [...pkg.declared, ...pkg.based].filter(
    (one) => one.kind === 'directive' && one.selector !== '',
  );
  const context: Context = {
    tools: { parser, registry: new parser.DomElementSchemaRegistry() },
    shared: sheets.flatMap((one) => one.styles),
    drawn: drawn.map((declared) => ({ declared, heads: headsOf(declared.styles.join('\n')) })),
    matchers: matchersOf(
      drawn.filter((one) => one.kind === 'component'),
      directives,
    ),
  };
  return {
    source: { package: pkg.name, version: pkg.version },
    technology: 'angular',
    entries: pkg.entries,
    components: drawn.map((one) => componentOf(context, one)),
    sheets: sheets.map((one) => ({ name: one.className, css: one.styles.join('\n') })),
    skipped: pkg.declared
      .filter((one) => one.selector === '' && !isSheet(one))
      .map((one) => ({ name: one.className, why: 'a base class with no selector' })),
  };
}

/** True when the package has a manifest and a module that declares components or directives. */
const reads = (source: PackageSource): boolean =>
  source.read('package.json') !== undefined && holdsDeclarations(source);

export const angularPackage = { reads, ir };
