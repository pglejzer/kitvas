// The examples the compiler writes alone: the component at rest, each other tag of its host, then
// one for each value its look reads; one that draws nothing at rest is shown in each. Each has the
// JSX for the kit, its mount for a run of the real package, and, where nothing it reads is a guess,
// its original. A table part stands in the table HTML keeps it in, on both sides; a part the run
// held whole stands in the parts it stood in, or is the example of the component that draws it.

import { type IrComponent, OPEN_PROP } from '../ir.ts';
import { itemsOf, literal, NotCompared, type Scope, valueAtRest } from './at-rest.ts';
import { contentTag, held, placed } from './in-place.ts';
import { type Drawn, type Measuring, measuredKept, measuredProps } from './measured.ts';
import { givenTexts, heldBy, onlyDrawnIn, passedTo, type Setting } from './mount/by-view.ts';
import { fillerOf } from './mount/filler.ts';
import { viewValues } from './mount/in-view.ts';
import { type CompiledMount, mountOf, namedGiven, namedMarkup } from './mount.ts';
import type { Catalog } from './names.ts';
import { label, lookProps, propNames, slotProp, wordsOf } from './names.ts';
import type { Filled } from './original.ts';
import { escapeText, NOT_FILLED, originalOf, SCOPE_MARK } from './original.ts';
import { asks, type Given, partsGiven, partsHeld } from './parts-given.ts';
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

type Variant = Setting & { title: string };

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
 * Every example a component's look asks for, in order: at rest, each other tag of its host (a
 * button for a directive that names none and whose class makes another of the package: a person
 * opens a tip or a menu by it, and a judge finds no control on a plain element), then each value a
 * prop is compared with and each boolean prop. One that draws nothing at rest is shown
 * in every one: each sets true in the prop that shows it (`shownBy`), which names the first, as
 * the package draws nothing of it to compare until then. The open state a service draws a
 * component in counts as read: the service draws it so, and only so, so its open example is its
 * only one: none stands alone. So is that of one a trigger opens: closed, it draws nothing to
 * compare. Each input made for a text is given its own in every example (`wordsOf`). One only
 * another draws (`within`), standing in nothing of its own, is drawn as that one draws it, with the
 * values that one gives it: its first example is its only one. One only the template of the part it
 * stands in draws (`onlyDrawnIn`) is shown at rest and in each value that template passes on, as no
 * other reaches it. The first three are its examples.
 */
function variantsOf(component: IrComponent, all: ReadonlyMap<string, IrComponent>): Variant[] {
  const names = propNames(component);
  const look = lookProps(component);
  const opened = component.stand.service !== undefined || Boolean(component.stand.trigger);
  if (opened && !look.has(OPEN_PROP)) look.set(OPEN_PROP, new Set());
  const shows = shownBy(component);
  const each: Variant['values'] = {
    ...(shows === undefined ? {} : { [shows]: true }),
    ...wordsOf(component),
  };
  const first = shows === undefined ? 'At rest' : (names.get(shows) ?? shows);
  const { host, origin, carried } = component;
  const pressed = origin.kind === 'directive' && host.tags.length === 0 && carried?.makes;
  const variants: Variant[] = [
    { title: first, values: each, tag: null },
    ...(pressed ? ['button'] : host.tags.slice(1)).map((tag) => ({
      title: `tag: ${tag}`,
      values: each,
      tag,
    })),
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
  if (opened) return variants.filter(({ values }) => values[OPEN_PROP] === true);
  const part = onlyDrawnIn(component, all);
  return part === undefined
    ? variants
    : variants.filter((one, at) => at === 0 || passedTo(part, component, one) !== null);
}

/**
 * The examples a component's copy is measured by (`measuredProps`, `openedOf`): what each sets,
 * its tag, and what the package drew of it; `drawn` gives that by the example's index.
 */
export function measuredBy(
  component: IrComponent,
  drawn: (index: number) => Drawn | undefined,
  all: ReadonlyMap<string, IrComponent>,
): Measuring[] {
  const shown = variantsOf(component, all).slice(0, MOST);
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
  all: ReadonlyMap<string, IrComponent>,
): IrComponent {
  const examples = measuredBy(component, drawn, all);
  return measuredKept(measuredProps(component, examples), examples);
}

/**
 * The parts a parent gives, as the code names each with its text, in itself and in each input
 * `named`, and as their originals draw, on the tag each stands on (`tag`).
 */
function partsOf(given: Given, catalog: Catalog): { code: string; html: string } {
  const { part, texts, named, tag } = given;
  const own = catalog.component(part.name) ?? part;
  const names = propNames(part);
  const tagged = tag === null ? '' : ` tag=${JSON.stringify(tag)}`;
  const drawn = (text: string): string => {
    const values = Object.fromEntries(named.map((name) => [name, text]));
    const filled: Filled = { values, tag, children: escapeText(text), slots: {} };
    return originalOf(own, filled, catalog, {}, false).html ?? '';
  };
  const props = (text: string): string =>
    `${tagged}${named.map((name) => ` ${names.get(name) ?? name}=${JSON.stringify(text)}`).join('')}`;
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
 * as its original does (`stoodIn`), behind what the run stood it behind when it stood it as its
 * mount's `held` gives it (`Drawn.held`, `fillerOf`). One whose view draws nothing but the template
 * its user gives by a reference name is given that template (`namedGiven`). Each example also sets
 * what `set` holds.
 */
function standingOf(
  component: IrComponent,
  catalog: Catalog,
  given: OpenValues | null,
  all: ReadonlyMap<string, IrComponent>,
  drawn: (index: number) => Drawn | undefined,
  set: Variant['values'] = {},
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
  const variants = variantsOf(component, all).map(
    (one): Variant => ({ ...one, values: { ...one.values, ...set } }),
  );
  const copy = catalog.component(name) ?? component;
  const holds = partsHeld(component, all);
  // The parts a parent gives are laid out by its code: it is given what that code starts with.
  const fed =
    byParent === null ? '' : `${listProp(component, byParent.texts)}${startProps(component)}`;
  const beside = byParent === null ? [] : Object.values(component.stand.refers ?? {});
  // The slot whose selection asks for the part a parent gives takes it: it is no other content.
  const asked = component.slots.find(
    ({ select }) => byParent?.definition === null && select !== null && asks(select, byParent.part),
  )?.name;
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
    const made = byParent === null || rows !== null ? null : partsOf(byParent, catalog);
    const [slotted, parts] = asked ? [made, null] : [null, made];
    const props = [
      ...(tag === null ? [] : [` tag=${JSON.stringify(tag)}`]),
      // In braces a value is a JavaScript string: a quote or a backslash in it stays the value.
      ...Object.entries(values).map(
        ([member, value]) =>
          ` ${names.get(member) ?? member}${value === true ? '' : `={${JSON.stringify(value)}}`}`,
      ),
      ...holds.map(({ slot, part }) => ` ${slotProp(slot)}={<${part.name} />}`),
      asked && slotted ? ` ${slotProp(asked)}={<>${slotted.code}</>}` : '',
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
      slots: {
        ...slots,
        ...rows?.slots,
        ...(asked && slotted ? { [asked]: slotted.html } : {}),
      },
    };
    const original = originalOf(copy, filled, catalog, given?.[title] ?? {}, false);
    // The text stands in the parts each place of the default slot needs; the original held it
    // there. Places that need different parts can hold no one text.
    // Content its view hands a part of the package stands where that part draws it (`contentTag`).
    const [place = inHost ? shownAs : contentTag(component, all)] = original.places;
    const split = new Set(original.places.map((one) => held(one, ''))).size > 1;
    // The package's own markup holds the same content as the copy; `mountOf` writes the parts a
    // parent gives.
    const content = own === '' || split ? '' : held(place, own);
    const shown = rows?.children.code ?? parts?.code ?? content;
    const element = shown === '' ? `<${name}${props} />` : `<${name}${props}>${shown}</${name}>`;
    const broken = given === null && original.notCompared === NOT_FILLED;
    const theirs = drawn(index);
    // Held whole by the run, its original is the parts it stood in with what each held: the copy
    // stands in them too, as the run stood it, behind what the run stood it behind (`held`).
    const filler = theirs?.held ? fillerOf(component, all) : null;
    const others = filler !== null && 'parts' in filler ? filler.parts : null;
    const lead = others
      ? partsOf(others, catalog).code
      : filler && 'text' in filler
        ? filler.text
        : '';
    // It is given what it starts with, as in the run, unless it is given that already (`fed`, or
    // what the example sets): its view, or the parts around it, may read it.
    const starts = Object.entries(byParent === null ? (component.stand.starts ?? {}) : {}).filter(
      ([input]) => !Object.hasOwn(filled.values, input),
    );
    // Held by the run and not whole, its original is the part as another component drew it: its
    // code is given each prop that one gave it, where the copy starts it at something else.
    const elsewhere = { set: filled.values, tag, drawn: theirs };
    const seen = (theirs?.held && !theirs.whole ? measuredProps(copy, [elsewhere]) : copy).props
      .filter((prop) => !copy.props.includes(prop))
      .map((prop) => [prop.name, JSON.stringify(theirs?.values[prop.name])] as const);
    const started = withProps(
      element,
      propsOf(component, Object.fromEntries([...starts, ...seen])),
    );
    const stood = theirs?.whole ? stoodIn(component, started, shownAs, all, catalog, lead) : null;
    return {
      title,
      code: `${stood?.code ?? placed(shownAs, started)}${beside.map((one) => `<${one} />`).join('')}`,
      imports: [
        name,
        ...holds.map(({ part }) => part.name),
        ...(rows?.imports ?? (byParent === null ? [] : [byParent.part.name])),
        ...(stood?.imports ?? []),
        ...(stood && others ? [others.part.name] : []),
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

/**
 * The examples of a component (`standingOf`). One that stands alone (in no part, held by none,
 * drawn by no other's code) and that another component's own template draws may draw nothing
 * alone, or throw there: only what that template gives it shows it. So its first example's mount
 * also holds the first example of the first such component (`heldBy`), with no root marked and with
 * the service that draws it, if one does, and the frame a page needs around it, as the stand the run
 * mounts in place of one that draws nothing alone (`held`). So does each later example's, that
 * component given what the example sets, when its template can pass it on. One the part it stands in
 * draws for each item of a list its code fills is held in that part given such a list: empty, the
 * part draws none of it. Held whole there by the run, its original is that
 * component with it, and its copy is that component's example: its copy draws the part as its
 * template does. One that only a view's code draws (`stand.within`), which the run held whole in
 * that view as its mount's `held` gives it, stands as that view's example too, given what the run
 * set on the view to draw it (`viewValues`).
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
  const theirs = drawn(0);
  const inView = inside === null && theirs?.held && theirs.whole;
  const parent = inView ? all.get(within ?? '') : undefined;
  const shown = parent && standingOf(parent, catalog, {}, all, () => undefined).examples[0];
  if (first !== undefined && parent !== undefined && shown !== undefined) {
    const names = propNames(parent);
    // What the view's own example sets already stands in its code.
    const has = variantsOf(parent, all)[0]?.values ?? {};
    const set = Object.keys(viewValues(parent, component)).filter(
      (one) => !Object.hasOwn(has, one),
    );
    const props = set.map((one) => ` ${names.get(one) ?? one}`).join('');
    const code = withProps(shown.code, props);
    return { ...own, examples: [{ ...first, code, imports: shown.imports }, ...others] };
  }
  const alone = inside === null && holder === undefined && within === undefined;
  const holding = heldBy(component, all, alone);
  if (holding === undefined) return own;
  const { view, given: passed } = holding;
  const variants = variantsOf(component, all);
  const examples = own.examples.map((example, index): Example => {
    const set = index === 0 ? {} : passed(variants[index]);
    // Held whole by the run, that component stands in its own parts, as its mount holds it.
    const whole = drawn(index)?.whole ? { html: '', values: {}, whole: true as const } : undefined;
    const seen = set && standingOf(view, catalog, {}, all, () => whole, set).examples[0];
    if (!seen) return example;
    const { service } = seen.mount;
    const held = {
      markup: seen.mount.markup.replace(` ${SCOPE_MARK}="${view.name}"`, () => ''),
      imports: [
        { name: component.name, from },
        ...seen.mount.imports.filter((one) => one.name !== component.name),
      ],
      ...(seen.mount.provides === undefined ? {} : { provides: seen.mount.provides }),
      ...(service === undefined ? {} : { service: givenTexts(service, component) }),
      ...(seen.mount.frame[0] === '' ? {} : { frame: seen.mount.frame }),
    };
    const stood = whole ? { code: seen.code, imports: seen.imports } : {};
    return { ...example, ...stood, mount: { ...example.mount, held } };
  });
  return { ...own, examples };
}
