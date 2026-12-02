// The examples the compiler writes alone: the component at rest, each other tag of its host, then
// one for each value its look reads. Each has the JSX for the kit, its mount for a run of the real
// package, and, where nothing it reads is a guess, its original. A table part stands in the table
// HTML keeps it in, on both sides.

import type { IrComponent } from '../ir.ts';
import { literal } from './at-rest.ts';
import { held, placed } from './in-place.ts';
import type { Drawn } from './measured.ts';
import { type CompiledMount, mountOf } from './mount.ts';
import type { Catalog } from './names.ts';
import { lookProps, propNames } from './names.ts';
import type { Filled } from './original.ts';
import { escapeText, NOT_FILLED, originalOf } from './original.ts';
import { takesChildren } from './view.ts';

/** The compiler's own examples of one component at most: the judge's time is the limit. */
const MOST = 3;

/** The values file of a component: by example title, by open member, any JSON value. */
export type OpenValues = Record<string, Record<string, unknown>>;

export type Example = {
  title: string;
  code: string;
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

/** `CardHeader` reads as `Card header`. */
const label = (name: string): string =>
  name.replace(/([a-z0-9])([A-Z])/g, (_all, a: string, b: string) => `${a} ${b.toLowerCase()}`);

type Variant = { title: string; values: Record<string, string | boolean>; tag: string | null };

/**
 * At most three examples, and the titles of those the cap left out; `drawn` gives what the
 * package drew of each, by its index.
 */
export function examplesOf(
  component: IrComponent,
  catalog: Catalog,
  given: OpenValues | null,
  all: ReadonlyMap<string, IrComponent>,
  drawn: (index: number) => Drawn | undefined,
): { examples: Example[]; leftOut: string[] } {
  const name = component.name;
  const names = propNames(component);
  const look = lookProps(component);
  const text = takesChildren(component) ? label(name) : '';
  // Where the text stands when the original did not get as far as the slot: in the host itself,
  // as a directive's content or the template's own slot.
  const inHost =
    component.origin.kind === 'directive' ||
    component.template.some((node) => node.kind === 'slot' && node.name === null);
  const variants: Variant[] = [
    { title: 'At rest', values: {}, tag: null },
    ...component.host.tags.slice(1).map((tag) => ({ title: `tag: ${tag}`, values: {}, tag })),
  ];
  for (const prop of component.props) {
    const compared = look.get(prop.name);
    if (compared === undefined) continue;
    const initial = literal(prop.initial);
    const shown = names.get(prop.name) ?? prop.name;
    for (const value of compared)
      if (value !== initial)
        variants.push({ title: `${shown}: ${value}`, values: { [prop.name]: value }, tag: null });
    if (prop.kind === 'boolean' && initial !== true)
      variants.push({ title: shown, values: { [prop.name]: true }, tag: null });
  }
  const examples = variants.slice(0, MOST).map(({ title, values, tag }, index): Example => {
    const props = [
      ...(tag === null ? [] : [` tag=${JSON.stringify(tag)}`]),
      // In braces a value is a JavaScript string: a quote or a backslash in it stays the value.
      ...Object.entries(values).map(
        ([member, value]) =>
          ` ${names.get(member) ?? member}${value === true ? '' : `={${JSON.stringify(value)}}`}`,
      ),
    ].join('');
    const shownAs = tag ?? component.host.tags[0] ?? 'div';
    const filled: Filled = { values, tag, children: escapeText(text), slots: {} };
    const original = originalOf(component, filled, catalog, given?.[title] ?? {}, false);
    // The text stands in the parts each place of the default slot needs; the original held it
    // there. Places that need different parts can hold no one text.
    const [place = inHost ? shownAs : ''] = original.places;
    const split = new Set(original.places.map((one) => held(one, ''))).size > 1;
    // The package's own markup holds the same content as the copy.
    const content = text === '' || split ? '' : held(place, text);
    const element =
      content === '' ? `<${name}${props} />` : `<${name}${props}>${content}</${name}>`;
    const broken = given === null && original.notCompared === NOT_FILLED;
    const theirs = drawn(index);
    return {
      title,
      code: placed(shownAs, element),
      original: split || original.html === null ? null : placed(shownAs, original.html),
      notCompared: split
        ? 'its content stands where it needs different parts'
        : broken
          ? 'the values file does not parse'
          : original.notCompared,
      read: split ? [] : original.read,
      mount: mountOf(component, { tag, values, text: content }, all),
      traced:
        theirs === undefined || split
          ? null
          : originalOf(component, filled, catalog, theirs.values, true).html,
    };
  });
  return { examples, leftOut: variants.slice(MOST).map((variant) => variant.title) };
}
