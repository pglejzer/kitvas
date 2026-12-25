// The back end's answer for a package: each component of its IR as plain data for the kit, and the
// files of the components its users can reach, as text.

import type { Ir, IrComponent, IrNode, IrOpen, IrState, Rest } from '../ir.ts';
import { OPEN_PROP } from '../ir.ts';
import { childLists, stateOf } from '../ir-walk.ts';
import { type Head, type Host, headsOf, stylesHost } from '../owners.ts';
import { literal } from './at-rest.ts';
import { behaviourOf } from './behaviour.ts';
import { carriedFiles, carriedMembers, leftOpen } from './carried/carried.ts';
import type { Example } from './examples.ts';
import { copyOf, examplesOf, fillMarker, measuredBy, openValues } from './examples.ts';
import { type Drawn, type Measured, measuredOf, namedIn, openedOf, unbound } from './measured.ts';
import type { CompiledMount } from './mount.ts';
import type { Catalog } from './names.ts';
import { eventName, lookProps, memberOfKey, openMembers, propNames, slotProp } from './names.ts';
import { RUNTIME } from './runtime.ts';
import { takesChildren, viewOf } from './view.ts';
import { withinOf } from './within.ts';

/** The first line of a behaviour skeleton nobody filled: a file that starts with it is written again. */
export const SKELETON =
  '// SKELETON: not filled yet. Remove this line when every member is written.';

/** A file of the kit, by its path from the kit's folder. */
export type CompiledFile = { path: string; text: string };

export type CompiledProp = {
  name: string;
  type: 'boolean' | 'number' | 'string' | 'enum' | 'node' | 'callback';
  values?: string[];
  default?: string | number | boolean;
};

export type CompiledExample = {
  title: string;
  code: string;
  imports: string[];
  /** The original's markup, or null with the reason in `notCompared`. */
  original: string | null;
  notCompared: string | null;
  /** The example as the package's own markup stands it, for a run of the real package. */
  mount: CompiledMount;
};

export type { CompiledMount } from './mount.ts';
export type { CompiledRead } from './reads.ts';

/** An open member, once for each way it is read. */
export type CompiledOpen = {
  name: string;
  readBy: IrOpen['readBy'];
  where: string;
  look: boolean;
  called: boolean;
  rest?: Rest;
  source: string;
};

export type CompiledComponent = {
  name: string;
  selector: string;
  exported: boolean;
  state: IrState;
  /** The IR's reason it is not compiled; null when it is. */
  why: string | null;
  /** The template nodes and bindings written with nothing open, of all; 1 when it has none. */
  share: number;
  /** `role`: the host's static `role` attribute. */
  host: { tags: string[]; role: string | null };
  /** The input, select, textarea and button elements its template draws. */
  controls: string[];
  /** The source scopes its sheet to it. */
  scoped: boolean;
  props: CompiledProp[];
  /** Two-way pairs (W38): the entry's `state`. */
  pairs: { value: string; onChange: string }[];
  examples: CompiledExample[];
  /** The titles of the examples the cap of three left out. */
  leftOut: string[];
  open: CompiledOpen[];
  definitions: { name: string; text: string }[];
  /** `components/<Name>.css` when it has a sheet of its own. */
  sheet: string | null;
  /**
   * The components whose sheets style its host where it stands, then each it draws, and theirs,
   * with the sheets that style each of those; each once.
   */
  uses: string[];
  /**
   * The others whose sheet has a selector that starts at a class or own tag its originals draw:
   * the page of every view loads them, so its originals' page does too. In IR order.
   */
  styledBy: string[];
  /** The declaration's file in the package, for grouping. */
  file: string;
  /**
   * It draws only when opened and nothing in the package opens it, so its parts are drawn where it
   * stands (`stand.trigger` null); absent for every other component.
   */
  inPlace?: true;
};

export type Compiled = {
  source: { package: string; version: string };
  /** What a run of the real package starts: its front end's technology and its entry points. */
  reference: {
    technology: 'angular';
    entries: string[];
    /** The provider functions it calls with nothing, each with its module. */
    free: { name: string; from: string }[];
  };
  /** The specifiers of the package's own sheets that an application imports. */
  styles: string[];
  components: CompiledComponent[];
  /** Sorted by path. */
  files: CompiledFile[];
  /** `styles/compiled/<Name>.css` of each sheet-only declaration, in IR order. */
  sheets: string[];
  skipped: { name: string; why: string }[];
};

const cssOf = (component: IrComponent): string => component.styles.join('\n').trim();

/** Each component with the first compounds of its sheet's selectors. */
type Sheet = { one: IrComponent; heads: Head[] };

/** For each component, the others whose sheets style its host where it stands, in IR order. */
function ownersOf(all: IrComponent[], sheets: Sheet[]): Map<string, IrComponent[]> {
  return new Map(
    all.map((component) => [
      component.name,
      sheets
        .filter(({ one, heads }) => one !== component && stylesHost(heads, component.host))
        .map(({ one }) => one),
    ]),
  );
}

/** What markup is known by: the classes it draws, and its own tags (with a hyphen). */
const drawnIn = (markup: string): Host => ({
  tags: [...markup.matchAll(/<([a-z][\w-]*-[\w-]*)/g)].map(([, tag = '']) => tag),
  classes: [...markup.matchAll(/\sclass="([^"]*)"/g)].flatMap(([, names = '']) =>
    names.split(/\s+/).filter(Boolean),
  ),
});

const CONTROLS = new Set(['input', 'select', 'textarea', 'button']);

function controlsOf(list: IrNode[], into: string[] = []): string[] {
  for (const node of list) {
    if (
      (node.kind === 'element' || node.kind === 'component') &&
      CONTROLS.has(node.tag) &&
      !into.includes(node.tag)
    )
      into.push(node.tag);
    for (const children of childLists(node)) controlsOf(children, into);
  }
  return into;
}

/** The props of the kit's entry: the inputs, the tag, the slots, the children and the events. */
function propsOf(component: IrComponent): CompiledProp[] {
  const names = propNames(component);
  const look = lookProps(component);
  const inputs = component.props.flatMap((prop): CompiledProp[] => {
    const name = names.get(prop.name) ?? prop.name;
    const initial = literal(prop.initial);
    const compared = [...(look.get(prop.name) ?? [])];
    if (prop.kind === 'boolean') {
      const first = typeof initial === 'boolean' ? { default: initial } : {};
      return [{ name, type: 'boolean', ...first }];
    }
    if (prop.kind === 'number') {
      const first = typeof initial === 'number' ? { default: initial } : {};
      return [{ name, type: 'number', ...first }];
    }
    const first = typeof initial === 'string' ? { default: initial } : {};
    if (compared.length > 0) {
      const values = [...new Set([...(typeof initial === 'string' ? [initial] : []), ...compared])];
      return [{ name, type: 'enum', values, ...first }];
    }
    // A value of a kind the source does not say, compared with nothing: not offered to the editor.
    return prop.kind === 'string' ? [{ name, type: 'string', ...first }] : [];
  });
  const tags = component.host.tags;
  const tag: CompiledProp[] =
    tags.length > 1 ? [{ name: 'tag', type: 'enum', values: tags, default: tags[0] ?? 'div' }] : [];
  const slots = component.slots.flatMap((slot): CompiledProp[] =>
    slot.name === null ? [] : [{ name: slotProp(slot.name), type: 'node' }],
  );
  const children: CompiledProp[] = takesChildren(component)
    ? [{ name: 'children', type: 'node' }]
    : [];
  const events = component.events.map(
    (event): CompiledProp => ({ name: eventName(event.source), type: 'callback' }),
  );
  return [...inputs, ...tag, ...slots, ...children, ...events];
}

function pairsOf(component: IrComponent): CompiledComponent['pairs'] {
  const names = propNames(component);
  return component.state.flatMap(({ prop, event }) => {
    const output = component.events.find((one) => one.name === event);
    const value = names.get(prop);
    return output === undefined || value === undefined
      ? []
      : [{ value, onChange: eventName(output.source) }];
  });
}

function openOf(component: IrComponent): CompiledOpen[] {
  const members = openMembers(component);
  return component.open.map((entry) => {
    const known = members.get(entry.name);
    return {
      name: entry.name,
      readBy: entry.readBy,
      where: entry.where,
      look: entry.look,
      called: known?.called ?? false,
      ...(known?.rest === undefined ? {} : { rest: known.rest }),
      source: entry.source,
    };
  });
}

/**
 * How the view reads the open member a name of the values file stands for (a call's name stands for
 * its member): each way, as `<read by> at <where>`.
 */
function howRead(component: IrComponent, name: string): string {
  const entries = component.open.filter((entry) => entry.name === memberOfKey(name));
  return [...new Set(entries.map((entry) => `${entry.readBy} at ${entry.where}`))].join(', ');
}

/**
 * The values file's skeleton: a fill marker for each open member each example reads but those its
 * carried class answers (`carried`), saying how the view reads it; null for none.
 */
function valuesSkeleton(
  component: IrComponent,
  examples: Example[],
  carried: ReadonlySet<string>,
): string | null {
  const asked = (example: Example): string[] =>
    example.read.filter((member) => !carried.has(memberOfKey(member)));
  const waiting = examples.filter((example) => asked(example).length > 0);
  if (waiting.length === 0) return null;
  const skeleton = Object.fromEntries(
    waiting.map((example) => [
      example.title,
      Object.fromEntries(
        asked(example).map((member) => [member, fillMarker(howRead(component, member))]),
      ),
    ]),
  );
  return `${JSON.stringify(skeleton, null, 2)}\n`;
}

/**
 * An IR as the kit's data and files. Each component its users can reach (the exported ones and
 * what they draw or take a sheet from) gets its view, sheet, behaviour skeleton, and, when it is
 * exported, its values skeleton and originals; `values` gives the text of a values file, and
 * `drawn` what the package drew of each example (its index from 0), none before a run. What the
 * package drew the same in every example of a component goes into its view and skeleton, a prop's
 * value where the examples leave it into the copy's default, and what its instance held once
 * opened into its view's open state; what it drew the same on the elements of a part it draws
 * goes into the part's view, drawn there only inside it. Never into its mounts.
 */
export function describeIr(
  ir: Ir,
  values: (name: string) => string | undefined,
  drawn?: (component: string, index: number) => Drawn | undefined,
): Compiled {
  const byName = new Map<string, IrComponent>();
  for (const component of ir.components)
    if (!byName.has(component.name)) byName.set(component.name, component);
  const all = [...byName.values()];
  const selectors = all.map((one): Sheet => ({ one, heads: headsOf(cssOf(one)) }));
  const owners = ownersOf(all, selectors);
  // A prop the package's render gave a default where the examples leave it starts there in every
  // drawing of its component: its view, its own originals and those of the others that draw it.
  // What its instance held once opened answers in its view's open state.
  const copies = new Map<string, IrComponent>();
  const opened = new Map<string, Record<string, unknown>>();
  for (const component of all) {
    if (!component.exported || stateOf(component) === 'not-compiled') continue;
    const theirs = (index: number): Drawn | undefined => drawn?.(component.name, index);
    copies.set(component.name, copyOf(component, theirs));
    opened.set(component.name, openedOf(component, measuredBy(component, theirs)));
  }
  // One that was not compiled has no view: a component that draws it draws its element as it is.
  const catalog: Catalog = {
    component(name) {
      const found = copies.get(name) ?? byName.get(name);
      return found === undefined || stateOf(found) === 'not-compiled' ? undefined : found;
    },
    owners: (component) => owners.get(component.name) ?? [],
  };

  // The examples come first: what the package drew of them gives the facts of views and skeletons.
  const named = namedIn([...all.map(cssOf), ...ir.sheets.map((sheet) => sheet.css)].join('\n'));
  const shown = new Map<string, { examples: Example[]; leftOut: string[] }>();
  const measured = new Map<string, Measured>();
  const drawings: { component: IrComponent; each: (Drawn | undefined)[] }[] = [];
  for (const component of all) {
    const name = component.name;
    if (!component.exported || stateOf(component) === 'not-compiled') continue;
    const theirs = (index: number): Drawn | undefined => drawn?.(name, index);
    const own = examplesOf(component, catalog, openValues(values(name)), byName, theirs);
    shown.set(name, own);
    const each = measuredBy(component, theirs).map(({ set, drawn: one }, index) => ({
      traced: own.examples[index]?.traced ?? null,
      drawn: one,
      open: set[OPEN_PROP] === true,
    }));
    const facts = unbound(measuredOf(each, named), component);
    if (facts !== undefined) measured.set(name, facts);
    drawings.push({ component, each: each.map((one) => one.drawn) });
  }
  // What each drew on the elements of its parts: last, as it goes beyond each part's own facts.
  const within = drawings.flatMap(({ component, each }) =>
    withinOf(component, each, catalog, named, measured),
  );

  const views = new Map<string, string>();
  const draws = new Map<string, IrComponent[]>();
  for (const component of all) {
    if (stateOf(component) === 'not-compiled') continue;
    // Its own sheet, then each that styles its host where it stands: the original's page has them.
    const sheets = [...(cssOf(component) === '' ? [] : [component]), ...catalog.owners(component)];
    const from = `${ir.source.package} ${ir.source.version}, ${component.origin.file}`;
    const view = viewOf(
      copies.get(component.name) ?? component,
      catalog,
      sheets.map((one) => `${one.name}.css`),
      from,
      measured.get(component.name),
      opened.get(component.name) ?? {},
      within,
    );
    views.set(component.name, view.code);
    draws.set(
      component.name,
      view.draws.flatMap((name) => byName.get(name) ?? []),
    );
  }
  const usesOf = (component: IrComponent): string[] => {
    const found = new Set<string>();
    const walked = new Set([component.name]);
    const visit = (one: IrComponent): void => {
      for (const owner of catalog.owners(one)) found.add(owner.name);
      for (const part of draws.get(one.name) ?? []) {
        if (walked.has(part.name)) continue;
        walked.add(part.name);
        found.add(part.name);
        visit(part);
      }
    };
    visit(component);
    found.delete(component.name);
    return [...found];
  };

  // What its users reach: the exported ones, and what each view draws or loads a sheet of.
  const reached = new Set<string>();
  const reach = (one: IrComponent): void => {
    if (reached.has(one.name)) return;
    reached.add(one.name);
    if (!views.has(one.name)) return;
    for (const next of [...(draws.get(one.name) ?? []), ...catalog.owners(one)]) reach(next);
  };
  for (const one of all) if (one.exported) reach(one);
  const styledBy = (component: IrComponent, examples: Example[]): string[] => {
    const host = drawnIn(examples.map((example) => example.original ?? '').join(''));
    return selectors
      .filter(
        ({ one, heads }) => one !== component && reached.has(one.name) && stylesHost(heads, host),
      )
      .map(({ one }) => one.name);
  };
  const files = new Map<string, string>([['components/compiled.ts', RUNTIME]]);
  const components = all.map((component): CompiledComponent => {
    const name = component.name;
    // What its carried class answers is no longer open: no skeleton or brief asks for it.
    const carried = carriedMembers(component);
    const left = leftOpen(component);
    const state = stateOf(left);
    const css = cssOf(component);
    const own = shown.get(name) ?? { examples: [], leftOut: [] };
    const facts = measured.get(name);
    if (reached.has(name)) {
      if (css !== '') files.set(`components/${name}.css`, `${css}\n`);
      const view = views.get(name);
      if (view !== undefined) files.set(`components/${name}.tsx`, view);
      const behaviour =
        state === 'not-compiled' ? null : behaviourOf(component, facts?.members ?? {}, carried);
      if (behaviour !== null)
        files.set(`components/${name}.behaviour.ts`, `${SKELETON}\n${behaviour}`);
      const skeleton = valuesSkeleton(component, own.examples, carried);
      if (skeleton !== null) files.set(`components/${name}.values.json`, skeleton);
      own.examples.forEach((example, index) => {
        if (example.original !== null)
          files.set(`originals/${name}.${index + 1}.html`, `${example.original}\n`);
      });
    }
    const { parts: counted, written } = component.counts;
    return {
      name,
      selector: component.selector,
      exported: component.exported,
      state,
      why:
        component.why ??
        (state === 'not-compiled'
          ? 'its whole template is one part the compiler cannot read'
          : null),
      share: counted === 0 ? 1 : written / counted,
      host: { tags: component.host.tags, role: component.host.attributes.role ?? null },
      controls: controlsOf(component.template),
      scoped: component.scoping !== 'none',
      props: propsOf(copies.get(name) ?? component),
      pairs: pairsOf(component),
      examples: own.examples.map(({ title, code, imports, original, notCompared, mount }) => ({
        title,
        code,
        imports,
        original,
        notCompared,
        mount,
      })),
      leftOut: own.leftOut,
      open: openOf(left),
      definitions: left.definitions,
      sheet: css === '' ? null : `components/${name}.css`,
      uses: usesOf(component),
      styledBy: styledBy(component, own.examples),
      file: component.origin.file,
      ...(component.stand.trigger === null ? { inPlace: true as const } : {}),
    };
  });
  for (const [path, text] of carriedFiles(ir, reached)) files.set(path, text);

  const sheets = ir.sheets.map((sheet) => {
    const path = `styles/compiled/${sheet.name}.css`;
    files.set(path, `${sheet.css.trim()}\n`);
    return path;
  });
  return {
    source: ir.source,
    reference: { technology: ir.technology, entries: ir.entries, free: ir.free },
    styles: ir.styles,
    components,
    files: [...files]
      .sort(([a], [b]) => (a < b ? -1 : Number(a > b)))
      .map(([path, text]) => ({ path, text })),
    sheets,
    skipped: ir.skipped,
  };
}
