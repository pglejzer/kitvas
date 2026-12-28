// The React front end: the type reader's facts to one description per component. It reads types
// only and writes no copy: which exports are components, their parts, the props every component
// shares, an example of each with its pieces, and the providers a page may be wrapped in.

import type { Described, DescribedComponent } from '../../described.ts';
import type { ExportFacts, ReadTypes } from '../../type-facts.ts';
import { nests } from './children.ts';
import { describeComponent, type Entry, isHook, lastProps, sharedStyleProps } from './component.ts';
import { exampleOf, piecesOf } from './example.ts';
import { handedExamples } from './handed.ts';
import { itemExamples } from './items.ts';
import { providerCandidates } from './providers.ts';
import { takersOf } from './takers.ts';
import { inWords, summaryOf } from './words.ts';

/** A name the kit can hold; React reads a lower-case JSX tag as an HTML element, so one is no component. */
const KIT_NAME = /^[A-Z][A-Za-z0-9]*$/;
const LOWER_NAME = /^[a-z]/;

/** A context, or a provider: a component whose `value` is React's own provider prop. */
const isContext = (facts: ExportFacts): boolean =>
  facts.context ||
  lastProps(facts).some(
    (p) => p.name === 'value' && p.fromReact && p.declaredBy.includes('ProviderProps'),
  );

export function describeReact(
  read: ReadTypes,
  source: Described['source'],
): Omit<Described, 'styles' | 'unset' | 'missing'> {
  const skipped: Described['skipped'] = [];
  const helpers: Described['helpers'] = [];
  const from = (module: string): string =>
    source.type === 'repo' && /\.[jt]sx?$/.test(module)
      ? module.slice(0, module.lastIndexOf('.'))
      : module;
  const helperOf = (
    facts: ExportFacts,
    kind: Described['helpers'][number]['kind'],
  ): Described['helpers'][number] => ({
    name: facts.name,
    import: { from: from(facts.module), name: facts.name },
    kind,
    description: [summaryOf(facts), facts.called].filter(Boolean).join(' ') || inWords(facts.name),
  });

  const flat: Entry[] = [];
  const byKey = new Map<string, Entry>();
  // The kit names in use: the first module of the request keeps a name, for exports and members.
  const taken = new Set<string>();
  for (const facts of read.exports) {
    const { name } = facts;
    const earlier = byKey.get(facts.key);
    if (isContext(facts)) skipped.push({ name, why: 'context' });
    else if (isHook(facts)) {
      if (taken.has(name)) skipped.push({ name, why: 'name taken' });
      else {
        taken.add(name);
        helpers.push(helperOf(facts, 'hook'));
      }
    } else if (!facts.component && facts.members.length > 0) {
      // An object that holds components is none itself: it is here only for its members.
      flat.push({ name, facts, import: { from: from(facts.module), name }, parts: [] });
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
    if (parent.facts.component) entries.push(parent);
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
  // A prop no kind fills is made by a function or a class of its component's module.
  const makers = read.exports.filter((facts) => facts.makes !== '' || facts.constructs);
  const makersOf = new Map(
    entries.map((entry) => [
      entry.name,
      makers.filter((maker) => maker.module === entry.facts.module),
    ]),
  );
  const takers = takersOf(described, propsOf, makersOf);
  const pieces = new Map(
    described.map((c) => [
      c.name,
      piecesOf(c, propsOf.get(c.name) ?? [], makersOf.get(c.name) ?? [], takers),
    ]),
  );
  // Required children that must be the elements of kit components are written with their examples.
  const items = itemExamples(
    described,
    propsOf,
    new Map([...pieces].map(([name, piece]) => [name, piece.alone])),
    new Map(entries.map((entry) => [entry.name, entry.facts.propsFamilies])),
    makersOf,
    takers,
  );
  for (const [name, alone] of items) {
    const own = pieces.get(name);
    // Its `full` was written from the alone example without these children: none now.
    if (own !== undefined)
      pieces.set(name, { ...own, alone, full: null, fullOpening: null, last: [] });
  }
  const handed = handedExamples(entries, described, propsOf, makersOf, takers);
  // A deprecated part is left out of its parent's whole, and keeps its own example.
  const deprecated = new Set(described.filter((c) => c.deprecated).map((c) => c.name));
  const shown = (c: DescribedComponent): string[] => c.parts.filter((p) => !deprecated.has(p));
  // A parent whose children take no node (a render function alone, deprecated, or none) nests no part.
  const nesting = described.filter((c) => c.parts.length > 0 && nests(propsOf.get(c.name) ?? []));
  const wholes = new Map(
    nesting.map((c) => [
      c.name,
      exampleOf(
        c,
        propsOf.get(c.name) ?? [],
        shown(c).flatMap((part) => pieces.get(part)?.alone ?? []),
        makersOf.get(c.name) ?? [],
        takers,
      ),
    ]),
  );
  // A part of a nesting parent is never shown alone: React's parts read their parent's context.
  const parentOf = new Map<string, string>();
  for (const c of nesting) {
    for (const part of shown(c)) if (!parentOf.has(part)) parentOf.set(part, c.name);
  }
  const components: DescribedComponent[] = described.map((component) => {
    const own = pieces.get(component.name) ?? {
      alone: null,
      opening: null,
      bare: null,
      full: null,
      fullOpening: null,
      last: [],
    };
    const holder = parentOf.get(component.name) ?? component.name;
    const example = wholes.has(holder) ? (wholes.get(holder) ?? null) : own.alone;
    const inHolder = handed.get(component.name);
    return {
      ...component,
      ...own,
      ...(inHolder === undefined ? {} : { handed: inHolder }),
      example,
      open: example === null ? [...component.open, 'example'] : component.open,
    };
  });
  const providers = providerCandidates(entries, read.exports);
  // What an example or its piece calls or gives a prop, and what the trial calls to add an item, is
  // a helper the kit's entry exports, and no skip.
  const pushes = components.flatMap((c) => c.pushes ?? []).filter((push) => push.of === '');
  const pushed = new Set(pushes.map((push) => push.path[0]));
  const used = new Set(
    components.flatMap((c) => [
      ...(c.example?.imports ?? []),
      ...(c.alone?.imports ?? []),
      ...(c.full?.imports ?? []),
      ...(c.called?.imports ?? []),
      ...(c.handed === undefined ? [] : [c.handed.holder, c.handed.part]).flatMap(
        (one) => one.imports,
      ),
      ...c.last.flatMap((one) => one.imports),
    ]),
  );
  // A helper name is held once: the first module of the request keeps it, as a component's name.
  const given = read.exports.filter(
    ({ name }, index) =>
      (used.has(name) || pushed.has(name)) &&
      !taken.has(name) &&
      read.exports.findIndex((first) => first.name === name) === index,
  );
  for (const facts of given) {
    const calls = facts.callable || pushed.has(facts.name);
    helpers.push(helperOf(facts, calls ? 'function' : 'value'));
  }
  // A function of another package, which no export of the read holds.
  for (const { path, from: other } of pushes) {
    const [name] = path;
    if (other === undefined || name === undefined || taken.has(name)) continue;
    if (helpers.some((helper) => helper.name === name)) continue;
    helpers.push({
      name,
      import: { from: other, name },
      kind: 'function',
      description: inWords(name),
    });
  }
  const kept = skipped.filter((one) => !given.some((facts) => facts.name === one.name));

  return { source, components, helpers, styleProps, skipped: kept, providers };
}
