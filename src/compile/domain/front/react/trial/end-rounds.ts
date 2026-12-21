// The end rounds of the trial: once the phases offer nothing, the last variants of the components
// still open, drawn in one round, and one more round for the ones that mounted and stayed empty.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import { insideEach, wrapped } from './chains.ts';
import { tagEnd, tagOf } from './elements.ts';
import { familyOf } from './family.ts';
import { NO_TEXT, PARENT_TAGS } from './html-content.ts';
import { providerSample, type Trial, type Tried, type Variant } from './trial.ts';
import { asBase, elementFor, withAttrs, withDefaults, withFlags, withValue } from './variants.ts';
import {
  changes,
  chosenVariants,
  emptyOf,
  hostsOf,
  notesOf,
  openOf,
  ownWords,
  renderedOf,
  settled,
  shownClean,
  tagsOf,
  UNRENDERED,
} from './verdicts.ts';

/** A block taller than the window: what stands after it is scrolled out of view. */
const TALL = '<div style={{ height: "200vh" }} />';

/** The elements a person types text into. */
const FIELDS: ReadonlySet<string> = new Set(['input', 'textarea']);

/** How the opening of a holder whose child is a render function goes on. */
const FUNCTION_START = '{() => <>';

/** What the end rounds read of the kit and its trial. */
type Kit = {
  components: DescribedComponent[];
  names: string[];
  byName: Map<string, DescribedComponent>;
  chosen: Map<string, Tried>;
  /** The kit components that hold an element. */
  holders: ReadonlySet<string>;
};

function kitOf(components: DescribedComponent[], trial: Trial, unmarked: ReadonlySet<string>): Kit {
  return {
    components,
    names: components.map((c) => c.name),
    byName: new Map(components.map((c) => [c.name, c])),
    chosen: chosenVariants(components, trial, unmarked),
    holders: new Set(components.filter((c) => c.opening !== null).map((c) => c.name)),
  };
}

const union = (...lists: string[][]): string[] => [...new Set(lists.flat())];

/**
 * A mounted, empty component's variant with each wrapper of its chain in another state, one at a
 * time: written whole (`fullOpening`), with each optional boolean alone on, with each value of each
 * optional enum. One prop at a time keeps the others from closing it. Not covered: a part that
 * needs two props of a wrapper at once.
 */
function statesOf({ example, chain }: Tried, kit: Kit): Variant[] {
  const examples = chain
    .flatMap((name) => kit.byName.get(name) ?? [])
    .flatMap((w): DescribedExample[] => {
      const tag = tagOf(w.name, example.code);
      if (tag === '') return [];
      const { full, fullOpening } = w;
      const optional = w.props.filter((p) => p.required !== true);
      return [
        ...(full === null || fullOpening === null
          ? []
          : [
              {
                ...example,
                code: example.code.replace(tag, () => fullOpening),
                imports: union(example.imports, full.imports),
              },
            ]),
        ...optional
          .filter((p) => p.type === 'boolean' && !new RegExp(` ${p.name}(?=[\\s>/=])`).test(tag))
          .map((p) => ({ ...example, code: withAttrs(w.name, example.code, ` ${p.name}`) })),
        ...optional.flatMap((p) =>
          p.type === 'enum'
            ? (p.values ?? []).map((value) => ({
                ...example,
                code: withValue(w, example.code, p.name, value),
              }))
            : [],
        ),
      ];
    });
  return examples.map((one) => ({ example: one, chain }));
}

/**
 * The `alone` of a mounted, empty component as the last child of each element of a kit component
 * that holds one, in each distinct chosen example of its family: a part often draws only inside a
 * sibling that draws.
 */
function inFamily(c: DescribedComponent, kit: Kit): Variant[] {
  const { alone } = c;
  if (alone === null) return [];
  const family = familyOf(c.name, kit.names);
  const seen = new Set<string>();
  return kit.components.flatMap((member) => {
    const drew = kit.chosen.get(member.name);
    if (drew === undefined || familyOf(member.name, kit.names) !== family) return [];
    if (seen.has(drew.example.code)) return [];
    seen.add(drew.example.code);
    return insideEach(drew.example.code, kit.holders, alone.code).map(
      (code): Variant => ({
        example: { ...drew.example, code, imports: union(drew.example.imports, alone.imports) },
        chain: drew.chain,
        ...(drew.opens === true ? { opens: true as const } : {}),
      }),
    );
  });
}

/**
 * The first shown, clean variant of a component that made no host element and looked in the
 * document for an element the page lacks, with an element each such selector matches written
 * before it, then the same with its flags on. A selector `elementFor` cannot write gives none.
 */
function withTargets(c: DescribedComponent, tried: Tried[], first: Tried): Variant[] {
  const selectors = new Set(
    tried
      .flatMap((t) => notesOf(t.drawing, c.name))
      .flatMap((note) => (note.startsWith('missed:') ? [note.slice('missed:'.length)] : [])),
  );
  const codes = new Set([first.example.code, withFlags(c, first.example).code]);
  return [...selectors].flatMap((selector) => {
    const target = elementFor(selector);
    return target === null
      ? []
      : [...codes].map((code) => ({
          example: { ...first.example, code: `<>${target}${code}</>` },
          chain: first.chain,
        }));
  });
}

/**
 * For a component React never rendered anything of: its first shown, clean variant inside a chain
 * that showed a text field, with the declared default of a string prop of it, else of the nearest
 * wrapper that has one, typed into that field; it counts when the words between its tags show.
 * Not covered: a default only the package's code holds, and a field that is no `input` or
 * `textarea`.
 */
function typedOf(c: DescribedComponent, tried: Tried[], kit: Kit): Variant[] {
  if (tried.some((t) => renderedOf(t.drawing, c.name) !== undefined)) return [];
  const inField = tried.find(
    ({ drawing, chain }) =>
      shownClean(drawing) &&
      chain.some(
        (name) =>
          FIELDS.has(drawing.tags[name] ?? '') ||
          FIELDS.has(drawing.rendered[name] ?? '') ||
          (drawing.inner[name] ?? []).some((tag) => FIELDS.has(tag)),
      ),
  );
  if (inField === undefined) return [];
  const shows = ownWords(c.name, inField.example.code);
  const [type] = [c, ...inField.chain.flatMap((name) => kit.byName.get(name) ?? []).reverse()]
    .flatMap((one) => one.props)
    .flatMap((p) =>
      (p.type === 'string' || p.type === 'union') && typeof p.default === 'string'
        ? [p.default]
        : [],
    );
  return shows === '' || type === undefined
    ? []
    : [{ example: inField.example, chain: inField.chain, act: { type }, shows }];
}

/**
 * The `alone` of a component that made no host element and changed nothing, with each value of
 * each of its enums, and with its flags on, written before each chosen example the provider judge
 * would sample (`providerSample`), plainly drawn: it counts when one of those pages shows something
 * else than the example's own.
 */
function beforeOthers(c: DescribedComponent, kit: Kit): Variant[] {
  const { alone } = c;
  if (alone === null || !alone.code.startsWith(`<${c.name}`)) return [];
  const codes = [
    ...c.props.flatMap((p) =>
      p.type === 'enum'
        ? (p.values ?? []).map((value) => withValue(c, alone.code, p.name, value))
        : [],
    ),
    withFlags(c, alone).code,
  ].filter((code) => code !== alone.code);
  const plain = kit.names.filter((name) => {
    const drew = kit.chosen.get(name);
    return (
      drew !== undefined &&
      drew.opens === undefined &&
      drew.server === undefined &&
      drew.act === undefined
    );
  });
  const sample = providerSample(
    { import: { from: c.import.from, name: c.name }, props: {}, bindings: {} },
    plain,
  ).flatMap((name) => kit.chosen.get(name)?.example ?? []);
  return codes.flatMap((code) =>
    sample.map((one) => ({
      example: {
        title: alone.title,
        code: `<>${code}${one.code}</>`,
        imports: union(alone.imports, one.imports),
      },
      chain: [],
    })),
  );
}

/**
 * The one end round: for each component still open (`unmarked`: the components written with no
 * mark), every variant that may yet prove it draws, the ones a mark proves first; for a `settled`
 * one only the variant the mount opens. None goes through the phases' test of codes: one with
 * `opens`, `server` or `act` has the code of one already drawn.
 *
 * - Its first shown, clean variant once more with the mount opening it, when that page holds a
 *   closed expander button. Not covered: a trigger that is no such button, hover or key only, a
 *   right-click.
 * - Mounted and empty (`emptyOf`): `statesOf`, then `inFamily`.
 * - No host element, and a lookup that matched nothing: `withTargets`.
 * - Nothing rendered, in a chain that showed a text field: `typedOf`.
 * - No host element, no change, and a listener or an observer given to the page: the variant that
 *   gave it once more, each of them fired.
 * - No host element but a script, style, link or meta, and no change: its first shown, clean variant
 *   drawn by the server renderer, as React runs no script it renders in the browser.
 * - No host element and no note at all: `beforeOthers`.
 * - A base class React cannot draw: a subclass that renders its name in words.
 */
export function endRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const kit = kitOf(components, trial, unmarked);
  const open = new Set(openOf(components, trial, unmarked));
  const empty = new Set(emptyOf(components, trial, unmarked));
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    if (!open.has(c.name)) continue;
    const tried = trial.get(c.name) ?? [];
    const first = tried.find((t) => shownClean(t.drawing));
    const mounted = tried.find((t) => shownClean(t.drawing) && t.drawing.rendered[c.name] === '');
    const hosts = hostsOf(tried, c.name);
    const quiet = !tried.some((t) => changes(t.drawing, c.name));
    const wired = tried.find(
      (t) =>
        shownClean(t.drawing) &&
        notesOf(t.drawing, c.name).some(
          (note) => note.startsWith('listens:') || note.startsWith('observes:'),
        ),
    );
    const silent = !tried.some((t) => notesOf(t.drawing, c.name).length > 0);
    const variants: Variant[] = [
      ...(first?.drawing.expands === true
        ? [{ example: first.example, chain: first.chain, opens: true as const }]
        : []),
      ...(empty.has(c.name) && mounted !== undefined
        ? [...statesOf(mounted, kit), ...inFamily(c, kit)]
        : []),
      ...(first !== undefined && hosts.length === 0 ? withTargets(c, tried, first) : []),
      ...typedOf(c, tried, kit),
      ...(wired !== undefined && hosts.length === 0 && quiet
        ? [{ example: wired.example, chain: wired.chain, act: { fire: true as const } }]
        : []),
      ...(first !== undefined &&
      quiet &&
      hosts.every((tag) => tag !== 'template' && UNRENDERED.has(tag))
        ? [{ example: first.example, chain: first.chain, server: true as const }]
        : []),
      ...(first !== undefined && hosts.length === 0 && silent ? beforeOthers(c, kit) : []),
      ...(c.base === true ? [{ example: asBase(c), chain: [], shows: inWords(c.name) }] : []),
    ];
    const asked = settled(tried, c.name) ? variants.filter((one) => one.opens === true) : variants;
    if (asked.length > 0) round.set(c.name, asked);
  }
  return round;
}

/** What the first element named `root` in `code` holds when the code is that element; else the code. */
function inRoot(root: string, code: string): string {
  const open = tagOf(root, code);
  const close = `</${root}>`;
  return open !== '' && code.startsWith(open) && code.endsWith(close)
    ? code.slice(open.length, code.length - close.length)
    : code;
}

/**
 * The family of `root` as one example: the root's opening with its initial state, holding in kit
 * order what each member's chosen example holds inside the root. A member whose tag HTML lets stand
 * only in certain tags is written by itself inside the member that draws such a tag (the root
 * when it does).
 */
function familyWhole(root: DescribedComponent, tags: Map<string, string>, kit: Kit): Variant {
  const members = kit.components.filter(
    (m) =>
      m.name !== root.name && familyOf(m.name, kit.names) === root.name && kit.chosen.has(m.name),
  );
  const pieces: string[] = [];
  let waiting: { into: ReadonlySet<string>; code: string }[] = [];
  for (const m of members) {
    const tag = tags.get(m.name) ?? '';
    const parents = PARENT_TAGS[tag] ?? [];
    const own = (NO_TEXT.has(tag) ? m.bare : m.alone)?.code;
    const into = members
      .filter((h) => h !== m && parents.includes(tags.get(h.name) ?? ''))
      .map((h) => h.name);
    if (own !== undefined && parents.includes(tags.get(root.name) ?? '')) pieces.push(own);
    else if (own !== undefined && into.length > 0) waiting.push({ into: new Set(into), code: own });
    else pieces.push(inRoot(root.name, kit.chosen.get(m.name)?.example.code ?? ''));
  }
  let body = pieces.join('');
  // One that stands in another waiting one goes in once that one stands.
  for (let moved = true; moved; ) {
    moved = false;
    for (const one of waiting) {
      const [held] = insideEach(body, one.into, one.code);
      if (held === undefined) continue;
      body = held;
      waiting = waiting.filter((other) => other !== one);
      moved = true;
    }
  }
  body += waiting.map((one) => one.code).join('');
  return wrapped([{ ...root, opening: withDefaults(root, root.opening ?? '') }], {
    title: 'Default',
    code: body,
    imports: union(...members.map((m) => kit.chosen.get(m.name)?.example.imports ?? [])),
  });
}

/**
 * `alone` as the last child of each kit element of `code` that holds one, each three times: as it
 * is, with a tall block as the first child of that element, and with one right before `alone`.
 */
function past(code: string, holders: ReadonlySet<string>, alone: string): string[] {
  const starts = [...code.matchAll(/<([A-Za-z]\w*)/g)].flatMap(({ 1: name = '', index }) => {
    const end = tagEnd(code, index);
    return holders.has(name) && !code.slice(index, end).endsWith('/>') ? [end] : [];
  });
  const before = insideEach(code, holders, `${TALL}${alone}`);
  return insideEach(code, holders, alone).flatMap((one, i) => {
    const end = starts[i] ?? 0;
    const at = one.startsWith(FUNCTION_START, end) ? end + FUNCTION_START.length : end;
    return [one, `${one.slice(0, at)}${TALL}${one.slice(at)}`, before[i] ?? one];
  });
}

/**
 * The second end round, only for the components still mounted and empty (`emptyOf`) after the
 * first: `familyWhole` with their `alone` put in by `past`. Not covered: a state only a pointer or
 * a timer sets, and a family whose root holds no element.
 */
export function wholeFamily(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const kit = kitOf(components, trial, unmarked);
  const tags = tagsOf(components, trial);
  const empty = new Set(emptyOf(components, trial, unmarked));
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    const root = kit.byName.get(familyOf(c.name, kit.names));
    if (!empty.has(c.name) || c.alone === null) continue;
    if (root === undefined || root.opening === null || root.alone === null) continue;
    const { example, chain } = familyWhole(root, tags, kit);
    const { imports } = c.alone;
    round.set(
      c.name,
      past(example.code, kit.holders, c.alone.code).map((code) => ({
        example: { ...example, code, imports: union(example.imports, imports) },
        chain,
      })),
    );
  }
  return round;
}
