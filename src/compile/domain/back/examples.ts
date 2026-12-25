// The examples the compiler writes alone: the component at rest, each other tag of its host, then
// one for each value its look reads; one that draws nothing at rest is shown in each. Each has the
// JSX for the kit, its mount for a run of the real package, and, where nothing it reads is a guess,
// its original. A table part stands in the table HTML keeps it in, on both sides; a part the run
// held whole stands in the parts it stood in, or is the example of the component that draws it.

import { type IrComponent, OPEN_PROP } from '../ir.ts';
import { placesOf } from '../ir-walk.ts';
import { itemsOf, literal, NotCompared, type Scope, valueAtRest } from './at-rest.ts';
import { held, placed } from './in-place.ts';
import { type Drawn, type Measuring, measuredKept, measuredProps } from './measured.ts';
import {
  type CompiledMount,
  fillerOf,
  mountOf,
  namedGiven,
  namedMarkup,
  viewValues,
} from './mount.ts';
import type { Catalog } from './names.ts';
import { label, lookProps, propNames, slotProp } from './names.ts';
import type { Filled } from './original.ts';
import { escapeText, NOT_FILLED, originalOf, SCOPE_MARK } from './original.ts';
import { type Given, partsGiven, partsHeld } from './parts-given.ts';
import { rowsWritten, withProps } from './rows.ts';
import { listProp, propsOf, startProps, stoodIn } from './stood.ts';
import { takesChildren } from './view.ts';

/** The compiler's own examples of one component at most: the judge's time is the limit. */
const MOST = 3;

/** The values file of a component: by example title, by open member, any JSON value. */
export type OpenValues = Record<string, Record<string, unknown>>;

export type Example = {
  title: string;
  code: string;
  /**
   * The components the code names: the component, then each part its content is made of, then the
   * part a parent gives it, then each part it stands in when the run held it whole, with what
   * that part holds beside it, and the components those parts' inputs, or its own, take.
   */
  imports: string[];
  /** The original's HTML, or null with the reason it could not be written. */
  original: string | null;
  notCompared: string | null;
  /** The open members its original reads that have no value at rest. */
  read: string[];
  mount: CompiledMount;
  /**
   * Its original drawn with what the package's instance held, each element with its place; null
   * when the package did not draw it, or the compiler could not.
   */
  traced: string | null;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The key of the marker the values skeleton writes for a member not filled yet. */
const FILL = '$fill';

/** The marker of a member not filled yet: `{ "$fill": <how the view reads it> }`. */
export const fillMarker = (how: string): Record<string, string> => ({ [FILL]: how });

/** Only an object whose one key is `$fill` is the marker: any other JSON is a value. */
const isFill = (value: unknown): boolean =>
  isObject(value) && Object.keys(value).length === 1 && Object.hasOwn(value, FILL);

/**
 * The values file's text as values; `{}` with no file, null for one that is no JSON object. A
 * marker is left out, so its member stays not filled.
 */
export function openValues(text: string | undefined): OpenValues | null {
  if (text === undefined) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Each example that needs the file says it does not parse.
    return null;
  }
  if (!isObject(parsed)) return null;
  const values: OpenValues = {};
  for (const [title, members] of Object.entries(parsed))
    if (isObject(members))
      values[title] = Object.fromEntries(
        Object.entries(members).filter(([, value]) => !isFill(value)),
      );
  return values;
}

type Variant = { title: string; values: Record<string, string | boolean>; tag: string | null };

/** The value of each style that hides the element it is set on. */
const HIDES = new Map([
  ['visibility', 'hidden'],
  ['display', 'none'],
]);

/**
 * The prop that shows a component that draws nothing at rest: the one its code shows it by
 * (`stand.shows`), else, for one its own host hides at rest, the prop with which a binding of its
 * host gives a style the value that hides (`HIDES`) with nothing set, and another once that prop
 * is true. The first such prop that may be true (a boolean, or one of no known kind), the binding
 * read as an original reads it at rest, an open member with no value. Undefined for any other
 * component.
 */
function shownBy(component: IrComponent): string | undefined {
  if (component.stand.shows !== undefined) return component.stand.shows;
  const flags = component.props.filter(({ kind }) => kind === 'boolean' || kind === 'unknown');
  for (const { target, name, value } of component.host.bound) {
    const hides = target === 'style' ? HIDES.get(name) : undefined;
    if (hides === undefined) continue;
    const hidden = (values: Record<string, unknown>): boolean => {
      const scope: Scope = {
        component,
        filled: { values, tag: null },
        locals: {},
        open: { given: {}, read: [] },
      };
      return valueAtRest(scope, value) === hides;
    };
    try {
      const shows = hidden({}) ? flags.find((prop) => !hidden({ [prop.name]: true })) : undefined;
      if (shows !== undefined) return shows.name;
    } catch (error) {
      // A binding no original can read at rest hides nothing the compiler knows of.
      if (!(error instanceof NotCompared)) throw error;
    }
  }
  return undefined;
}

/**
 * Every example a component's look asks for, in order: at rest, each other tag of its host, then
 * each value a prop is compared with and each boolean prop. One that draws nothing at rest is shown
 * in every one: each sets true in the prop that shows it (`shownBy`), which names the first, as
 * the package draws nothing of it to compare until then. The open state a service draws a
 * component in counts as read: the service draws it so, and only so, so its open example is its
 * only one: none stands alone. One only another draws (`within`), standing in nothing of its own,
 * is drawn as that one draws it, with the values that one gives it: its first example is its only
 * one. The first three are its examples.
 */
function variantsOf(component: IrComponent): Variant[] {
  const names = propNames(component);
  const look = lookProps(component);
  const served = component.stand.service !== undefined;
  if (served && !look.has(OPEN_PROP)) look.set(OPEN_PROP, new Set());
  const shows = shownBy(component);
  const each: Variant['values'] = shows === undefined ? {} : { [shows]: true };
  const first = shows === undefined ? 'At rest' : (names.get(shows) ?? shows);
  const variants: Variant[] = [
    { title: first, values: each, tag: null },
    ...component.host.tags.slice(1).map((tag) => ({ title: `tag: ${tag}`, values: each, tag })),
  ];
  for (const prop of component.props) {
    const compared = look.get(prop.name);
    if (compared === undefined || prop.name === shows) continue;
    const initial = literal(prop.initial);
    const shown = names.get(prop.name) ?? prop.name;
    for (const value of compared)
      if (value !== initial)
        variants.push({
          title: `${shown}: ${value}`,
          values: { ...each, [prop.name]: value },
          tag: null,
        });
    if (prop.kind === 'boolean' && initial !== true)
      variants.push({ title: shown, values: { ...each, [prop.name]: true }, tag: null });
  }
  if (component.stand.within !== undefined && component.stand.inside === null)
    return variants.slice(0, 1);
  return served ? variants.filter(({ values }) => values[OPEN_PROP] === true) : variants;
}

/**
 * The examples a component's copy is measured by (`measuredProps`, `openedOf`): what each sets,
 * its tag, and what the package drew of it; `drawn` gives that by the example's index.
 */
export function measuredBy(
  component: IrComponent,
  drawn: (index: number) => Drawn | undefined,
): Measuring[] {
  const shown = variantsOf(component).slice(0, MOST);
  return shown.map(({ values, tag }, index) => ({ set: values, tag, drawn: drawn(index) }));
}

/**
 * The component as every drawing of it draws it (its own originals, its view, and the originals of
 * the others that draw it): each prop starts at what the package's render gave it where its
 * examples leave it (`measuredProps`), and each part its code keeps holds what every part held
 * alike there (`measuredKept`). `drawn` gives what the package drew of each, by its index.
 */
export function copyOf(
  component: IrComponent,
  drawn: (index: number) => Drawn | undefined,
): IrComponent {
  const examples = measuredBy(component, drawn);
  return measuredKept(measuredProps(component, examples), examples);
}

/**
 * The parts a parent gives, as the code names each with its text, in itself and in each input
 * `named`, and as their originals draw.
 */
function partsOf({ part, texts, named }: Given, catalog: Catalog): { code: string; html: string } {
  const own = catalog.component(part.name) ?? part;
  const names = propNames(part);
  const drawn = (text: string): string => {
    const values = Object.fromEntries(named.map((name) => [name, text]));
    const filled: Filled = { values, tag: null, children: escapeText(text), slots: {} };
    return originalOf(own, filled, catalog, {}, false).html ?? '';
  };
  const props = (text: string): string =>
    named.map((name) => ` ${names.get(name) ?? name}=${JSON.stringify(text)}`).join('');
  return {
    code: texts.map((text) => `<${part.name}${props(text)}>${text}</${part.name}>`).join(''),
    html: texts.map(drawn).join(''),
  };
}

/**
 * At most three examples, and the titles of those the cap left out; `drawn` gives what the
 * package drew of each, by its index. The originals draw the component as the catalog gives it
 * (`copyOf`); the code and the mounts stay as the source makes them. A component whose content is
 * made of its parts (`partsHeld`) holds each, at rest, in its slot. One a parent of the package
 * fills with a part (`partsGiven`: three, or the one it cannot start without) holds them in place
 * of its text, each with its own, and is given, as the run's mount feeds it, what its class starts
 * with and the components its inputs take, which stand after it all (`startProps`); one that draws
 * them from a definition is given the list of their texts too (`listProp`); one that
 * draws rows from definitions holds the rows its run
 * draws, written out in the slots of their outlets (`rowsWritten`). The code of one the run held
 * whole (`Drawn.whole`) stands in the parts its mount stands in, each holding what the run gave it,
 * as its original does (`stoodIn`), behind the text the run stood it behind when it stood it as its
 * mount's `held` gives it (`Drawn.held`, `fillerOf`). One whose view draws nothing but the template
 * its user gives by a reference name is given that template (`namedGiven`).
 */
function standingOf(
  component: IrComponent,
  catalog: Catalog,
  given: OpenValues | null,
  all: ReadonlyMap<string, IrComponent>,
  drawn: (index: number) => Drawn | undefined,
): { examples: Example[]; leftOut: string[] } {
  const name = component.name;
  const names = propNames(component);
  // An outlet draws what the parent builds there, never what stands inside the element.
  const outlet = component.slots.some((slot) => slot.outlet === true);
  const byParent = partsGiven(component, all);
  const takes = takesChildren(component);
  // The part a parent's definition draws holds what that parent gives the first of it: the run
  // finds that one (`mountOf`).
  const parent = all.get(component.stand.within ?? '');
  const fromParent = parent === undefined ? null : partsGiven(parent, all);
  const first = fromParent?.part.name === name ? fromParent.texts[0] : undefined;
  // One its parent's code makes holds what that parent gives it, else nothing.
  const unmade = parent === undefined ? label(name) : '';
  const text = takes && !outlet && byParent === null ? (first ?? unmade) : '';
  // An example of one a service draws (each is open) holds the text the run hands the service, as
  // the service draws it there, in an outlet too.
  const served = component.stand.service !== undefined && takes && byParent === null;
  // Where the text stands when the original did not get as far as the slot: in the host itself,
  // as a directive's content or the template's own slot.
  const inHost =
    component.origin.kind === 'directive' ||
    component.template.some((node) => node.kind === 'slot' && node.name === null);
  const variants = variantsOf(component);
  const copy = catalog.component(name) ?? component;
  const holds = partsHeld(component, all);
  // The parts a parent gives are laid out by its code: it is given what that code starts with.
  const fed =
    byParent === null ? '' : `${listProp(component, byParent.texts)}${startProps(component)}`;
  const beside = byParent === null ? [] : Object.values(component.stand.refers ?? {});
  // Each part as its own original draws it at rest.
  const rest: Filled = { values: {}, tag: null, children: '', slots: {} };
  const slots = Object.fromEntries(
    holds.map(({ slot, part }): [string, string] => {
      const own = originalOf(catalog.component(part.name) ?? part, rest, catalog, {}, false);
      return [slot, own.html ?? ''];
    }),
  );
  // A list the view iterates that holds nothing is given the items the run is given (`itemsOf`).
  const items = byParent === null ? itemsOf(component) : {};
  // The template its user gives by a reference name, when its view draws nothing but it.
  const named = namedGiven(component);
  const standIn = named === null ? '' : ` ${slotProp(named.slot)}={<>${named.held}</>}`;
  const standInMarkup = namedMarkup(component);
  const examples = variants.slice(0, MOST).map(({ title, values, tag }, index): Example => {
    const shownAs = tag ?? component.host.tags[0] ?? 'div';
    const listed = Object.entries(items).filter(([member]) => !Object.hasOwn(values, member));
    const itemProps = listed.map(([member, list]) => [member, JSON.stringify(list)] as const);
    const rows =
      byParent === null
        ? null
        : rowsWritten(component, all, catalog, byParent.texts, shownAs, null);
    const parts = byParent === null || rows !== null ? null : partsOf(byParent, catalog);
    const props = [
      ...(tag === null ? [] : [` tag=${JSON.stringify(tag)}`]),
      // In braces a value is a JavaScript string: a quote or a backslash in it stays the value.
      ...Object.entries(values).map(
        ([member, value]) =>
          ` ${names.get(member) ?? member}${value === true ? '' : `={${JSON.stringify(value)}}`}`,
      ),
      ...holds.map(({ slot, part }) => ` ${slotProp(slot)}={<${part.name} />}`),
      standIn,
      rows?.props ?? '',
      fed,
      propsOf(component, Object.fromEntries(itemProps)),
    ].join('');
    const own = served ? label(name) : text;
    const children = rows?.children.html ?? parts?.html ?? escapeText(own);
    const filled: Filled = {
      values: { ...Object.fromEntries(listed), ...values },
      tag,
      children,
      slots: { ...slots, ...rows?.slots },
    };
    const original = originalOf(copy, filled, catalog, given?.[title] ?? {}, false);
    // The text stands in the parts each place of the default slot needs; the original held it
    // there. Places that need different parts can hold no one text.
    const [place = inHost ? shownAs : ''] = original.places;
    const split = new Set(original.places.map((one) => held(one, ''))).size > 1;
    // The package's own markup holds the same content as the copy; `mountOf` writes the parts a
    // parent gives.
    const content = own === '' || split ? '' : held(place, own);
    const shown = rows?.children.code ?? parts?.code ?? content;
    const element = shown === '' ? `<${name}${props} />` : `<${name}${props}>${shown}</${name}>`;
    const broken = given === null && original.notCompared === NOT_FILLED;
    const theirs = drawn(index);
    // Held whole by the run, its original is the parts it stood in with what each held: the copy
    // stands in them too, as the run stood it, behind the text the run stood it behind (`held`).
    const lead = theirs?.held ? fillerOf(component, all) : '';
    // It is given what it starts with, as in the run, unless it is given that already (`fed`, or
    // what the example sets): the parts around it may read it.
    const starts = Object.entries(byParent === null ? (component.stand.starts ?? {}) : {}).filter(
      ([input]) => !Object.hasOwn(filled.values, input),
    );
    const started = withProps(element, propsOf(component, Object.fromEntries(starts)));
    const stood = theirs?.whole ? stoodIn(component, started, shownAs, all, catalog, lead) : null;
    return {
      title,
      code: `${stood?.code ?? placed(shownAs, element)}${beside.map((one) => `<${one} />`).join('')}`,
      imports: [
        name,
        ...holds.map(({ part }) => part.name),
        ...(rows?.imports ?? (byParent === null ? [] : [byParent.part.name])),
        ...(stood?.imports ?? []),
        ...beside,
      ],
      original: split || original.html === null ? null : placed(shownAs, original.html),
      notCompared: split
        ? 'its content stands where it needs different parts'
        : broken
          ? 'the values file does not parse'
          : original.notCompared,
      read: split ? [] : original.read,
      mount: mountOf(component, { tag, values, text: `${content}${standInMarkup}` }, all),
      traced:
        theirs === undefined || split
          ? null
          : originalOf(copy, filled, catalog, theirs.values, true).html,
    };
  });
  return { examples, leftOut: variants.slice(MOST).map((variant) => variant.title) };
}

/** The first other component of the package whose own template draws `component`. */
const drawnIn = (
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent | undefined =>
  [...all.values()].find(
    (other) =>
      other.name !== component.name &&
      [...placesOf(other).keys()].some(
        (node) => node.kind === 'component' && node.name === component.name,
      ),
  );

/**
 * The examples of a component (`standingOf`). One that stands alone (in no part, held by none,
 * drawn by no other's code) and that another component's own template draws may draw nothing
 * alone, or throw there: only what that template gives it shows it. So its first example's mount
 * also holds the first example of the first such component (`drawnIn`), with no root marked and with
 * the service that draws it, if one does, as the stand the run
 * mounts in place of one that draws nothing alone (`held`). Held whole there by the run, its
 * original is that component with it, and its copy is that component's example: its copy draws
 * the part as its template does. One that only a view's code draws (`stand.within`), which the run
 * held whole in that view as its mount's `held` gives it, stands as that view's example too, given
 * what the run set on the view to draw it (`viewValues`).
 */
export function examplesOf(
  component: IrComponent,
  catalog: Catalog,
  given: OpenValues | null,
  all: ReadonlyMap<string, IrComponent>,
  drawn: (index: number) => Drawn | undefined,
): { examples: Example[]; leftOut: string[] } {
  const own = standingOf(component, catalog, given, all, drawn);
  const [first, ...others] = own.examples;
  const { inside, holder, within, from } = component.stand;
  const parent = inside === null && drawn(0)?.held ? all.get(within ?? '') : undefined;
  const shown = parent && standingOf(parent, catalog, {}, all, () => undefined).examples[0];
  if (first !== undefined && parent !== undefined && shown !== undefined) {
    const names = propNames(parent);
    // What the view's own example sets already stands in its code.
    const ownShows = shownBy(parent);
    const set = Object.keys(viewValues(parent, component)).filter((one) => one !== ownShows);
    const props = set.map((one) => ` ${names.get(one) ?? one}`).join('');
    const code = withProps(shown.code, props);
    return { ...own, examples: [{ ...first, code, imports: shown.imports }, ...others] };
  }
  const alone = inside === null && holder === undefined && within === undefined;
  const view = alone ? drawnIn(component, all) : undefined;
  const seen = view && standingOf(view, catalog, {}, all, () => undefined).examples[0];
  if (first === undefined || view === undefined || seen === undefined) return own;
  const held = {
    markup: seen.mount.markup.replace(` ${SCOPE_MARK}="${view.name}"`, () => ''),
    imports: [
      { name: component.name, from },
      ...seen.mount.imports.filter((one) => one.name !== component.name),
    ],
    ...(seen.mount.provides === undefined ? {} : { provides: seen.mount.provides }),
    ...(seen.mount.service === undefined ? {} : { service: seen.mount.service }),
  };
  const stood = drawn(0)?.whole ? { code: seen.code, imports: seen.imports } : {};
  const example: Example = { ...first, ...stood, mount: { ...first.mount, held } };
  return { ...own, examples: [example, ...others] };
}
