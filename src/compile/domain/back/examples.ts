// The examples the compiler writes alone: the component at rest, each other tag of its host, then
// one for each value its look reads. Each has the JSX for the kit and, where nothing it reads is a
// guess, its original. A table part stands in the table HTML keeps it in, on both sides.

import type { IrComponent } from '../ir.ts';
import { held, placed } from './in-place.ts';
import type { Catalog } from './names.ts';
import { lookProps, propNames } from './names.ts';
import type { Filled, Value } from './original.ts';
import { escapeText, literal, NOT_FILLED, originalOf } from './original.ts';
import { takesChildren } from './view.ts';

/** The compiler's own examples of one component at most: the judge's time is the limit. */
const MOST = 3;

/** The values file of a component: by example title, by open member. */
export type OpenValues = Record<string, Record<string, Value>>;

export type Example = {
  title: string;
  code: string;
  /** The original's HTML, or null with the reason it could not be written. */
  original: string | null;
  notCompared: string | null;
  /** The open members its original reads that have no value at rest. */
  read: string[];
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isValue = (value: unknown): value is Value =>
  value === null || ['string', 'number', 'boolean'].includes(typeof value);

/**
 * The values file's text as values; `{}` with no file, null for one that is no JSON object. A
 * value that is no literal is left out, so its member stays not filled.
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
        Object.entries(members).filter((entry): entry is [string, Value] => isValue(entry[1])),
      );
  return values;
}

/** `CardHeader` reads as `Card header`. */
const label = (name: string): string =>
  name.replace(/([a-z0-9])([A-Z])/g, (_all, a: string, b: string) => `${a} ${b.toLowerCase()}`);

type Variant = { title: string; values: Record<string, string | boolean>; tag: string | null };

/** At most three examples, and the titles of those the cap left out. */
export function examplesOf(
  component: IrComponent,
  catalog: Catalog,
  given: OpenValues | null,
): { examples: Example[]; leftOut: string[] } {
  const name = component.name;
  const names = propNames(component);
  const look = lookProps(component);
  const text = takesChildren(component) ? label(name) : '';
  // The text stands in the host itself: a directive's content, or the template's own slot.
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
  const examples = variants.slice(0, MOST).map(({ title, values, tag }): Example => {
    const props = [
      ...(tag === null ? [] : [` tag=${JSON.stringify(tag)}`]),
      ...Object.entries(values).map(
        ([member, value]) =>
          ` ${names.get(member) ?? member}${value === true ? '' : `=${JSON.stringify(value)}`}`,
      ),
    ].join('');
    const shownAs = tag ?? component.host.tags[0] ?? 'div';
    const within = (words: string): string => (inHost ? held(shownAs, words) : words);
    const element =
      text === '' ? `<${name}${props} />` : `<${name}${props}>${within(text)}</${name}>`;
    const children = text === '' ? '' : within(escapeText(text));
    const filled: Filled = { values, tag, children, slots: {} };
    const original = originalOf(component, filled, catalog, given?.[title] ?? {});
    const broken = given === null && original.notCompared === NOT_FILLED;
    return {
      title,
      code: placed(shownAs, element),
      original: original.html === null ? null : placed(shownAs, original.html),
      notCompared: broken ? 'the values file does not parse' : original.notCompared,
      read: original.read,
    };
  });
  return { examples, leftOut: variants.slice(MOST).map((variant) => variant.title) };
}
