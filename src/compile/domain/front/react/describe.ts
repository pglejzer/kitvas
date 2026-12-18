// The React front end: the type reader's facts to one description per component. It reads types
// only and writes no copy: which exports are components, their parts, the props every component
// shares, and an example of each.

import type { Described, DescribedComponent, DescribedExample } from '../../described.ts';
import type { ExportFacts, ReadTypes } from '../../type-facts.ts';
import { describeComponent, type Entry, lastProps, sharedStyleProps } from './component.ts';
import { exampleOf, nests } from './example.ts';
import { firstSentence, inWords } from './words.ts';

/** A name the kit can hold; React reads a lower-case JSX tag as an HTML element, so one is no component. */
const KIT_NAME = /^[A-Z][A-Za-z0-9]*$/;
const LOWER_NAME = /^[a-z]/;
const HOOK_NAME = /^use[A-Z]/;

/** A context, or a provider: a component whose `value` is React's own provider prop. */
const isContext = (facts: ExportFacts): boolean =>
  facts.context ||
  lastProps(facts).some(
    (p) => p.name === 'value' && p.fromReact && p.declaredBy.includes('ProviderProps'),
  );

export function describeReact(
  read: ReadTypes,
  source: Described['source'],
): Omit<Described, 'styles' | 'missing'> {
  const skipped: Described['skipped'] = [];
  const helpers: Described['helpers'] = [];
  const from = (module: string): string =>
    source.type === 'repo' && /\.[jt]sx?$/.test(module)
      ? module.slice(0, module.lastIndexOf('.'))
      : module;

  const flat: Entry[] = [];
  const byKey = new Map<string, Entry>();
  // The kit names in use: the first module of the request keeps a name, for exports and members.
  const taken = new Set<string>();
  for (const facts of read.exports) {
    const { name } = facts;
    const earlier = byKey.get(facts.key);
    if (isContext(facts)) skipped.push({ name, why: 'context' });
    else if (facts.callable && HOOK_NAME.test(name)) {
      const description = firstSentence(facts.doc) || inWords(name);
      helpers.push({ name, import: { from: from(facts.module), name }, description });
    } else if (!facts.component || LOWER_NAME.test(name)) {
      skipped.push({ name, why: 'not a component' });
    } else if (!KIT_NAME.test(name)) skipped.push({ name, why: 'not a kit name' });
    else if (earlier !== undefined) skipped.push({ name, why: `same as ${earlier.name}` });
    else if (taken.has(name)) skipped.push({ name, why: 'name taken' });
    else {
      const entry: Entry = { name, facts, import: { from: from(facts.module), name }, parts: [] };
      flat.push(entry);
      byKey.set(facts.key, entry);
      taken.add(name);
    }
  }

  const entries: Entry[] = [];
  for (const parent of flat) {
    entries.push(parent);
    for (const member of parent.facts.members) {
      const same = byKey.get(member.key);
      if (same === parent) continue;
      if (same !== undefined) {
        parent.parts.push(same.name);
        continue;
      }
      const name = `${parent.name}${member.name}`;
      if (isContext(member)) {
        skipped.push({ name, why: 'context' });
        continue;
      }
      if (!KIT_NAME.test(name)) {
        skipped.push({ name, why: 'not a kit name' });
        continue;
      }
      if (taken.has(name)) {
        skipped.push({ name, why: 'name taken' });
        continue;
      }
      taken.add(name);
      parent.parts.push(name);
      entries.push({
        name,
        facts: member,
        import: { from: from(parent.facts.module), name: parent.name, member: member.name },
        parts: [],
      });
    }
  }

  const styleProps = sharedStyleProps(entries.map((entry) => lastProps(entry.facts)));
  const described = entries.map((entry) => describeComponent(entry, styleProps));
  const propsOf = new Map(entries.map((entry) => [entry.name, lastProps(entry.facts)]));
  const alone = (c: DescribedComponent, parts: DescribedExample[]) =>
    exampleOf(c, propsOf.get(c.name) ?? [], parts);
  const bases = new Map(described.map((c) => [c.name, alone(c, [])]));
  // A parent whose children is no node (a render function, or none) nests no part.
  const nesting = described.filter((c) => c.parts.length > 0 && nests(propsOf.get(c.name) ?? []));
  const wholes = new Map(
    nesting.map((c) => [
      c.name,
      alone(
        c,
        c.parts.flatMap((part) => bases.get(part) ?? []),
      ),
    ]),
  );
  // A part of a nesting parent is never shown alone: React's parts read their parent's context.
  const parentOf = new Map<string, string>();
  for (const c of nesting) {
    for (const part of c.parts) if (!parentOf.has(part)) parentOf.set(part, c.name);
  }
  const components: DescribedComponent[] = described.map((component) => {
    const holder = parentOf.get(component.name) ?? component.name;
    const example = (wholes.has(holder) ? wholes : bases).get(holder) ?? null;
    return {
      ...component,
      example,
      open: example === null ? [...component.open, 'example'] : component.open,
    };
  });

  return { source, components, helpers, styleProps, skipped };
}
