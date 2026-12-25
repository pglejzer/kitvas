// The late rounds of the trial: after the end rounds, an open part in SVG, in a parent that has
// data, in a parent's own prop, in a plain table, in what provides each context it threw on, one after
// another, or in a state of what provides one it missed, and a component given functions; then a
// component kept with no box or an empty one, given what it does not require; last of all, a component that
// drew only the words it was given, holding an element.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import {
  bareLevel,
  closest,
  htmlChain,
  inChain,
  outsideInteractive,
  withLevels,
  wrapped,
  wrappedIn,
  wrappersOf,
} from './chains.ts';
import { elementOf, heldIn } from './elements.ts';
import { propStates } from './enum-values.ts';
import { familyOf } from './family.ts';
import { missedBy, siblingsOf } from './first-phase.ts';
import { inDrawn, withChild } from './holder.ts';
import { NO_TEXT, PARENT_TAGS, SVG_PARTS } from './html-content.ts';
import { withChoice } from './models.ts';
import { fullerForms } from './second-phase.ts';
import { type Holder, type Round, roundOf, type Trial, type Tried, type Variant } from './trial.ts';
import {
  withAttrs,
  withButton,
  withDefaults,
  withFlags,
  withLists,
  withOneMore,
  withOwnFlags,
  withOwnList,
  withoutAttr,
  withSamples,
  withValue,
} from './variants.ts';
import {
  chosenVariants,
  hasFilledBox,
  openOf,
  renderedOf,
  settled,
  shownClean,
} from './verdicts.ts';

/** Every number a late try writes, one a person can see: twice it fits in the 300 by 150 an `svg` with no size has. */
const SIZE = 50;

/** How many components at most may provide a context for it to say whose parts read it. */
const FEW = 2;

/** `c` as an element of SVG, which draws only in an `svg`: with numbers above nothing, then plain. */
function inSvg({ shapeOf }: Round, c: DescribedComponent): Variant[] {
  const { tag = '', held } = shapeOf(c);
  if (held === null || !SVG_PARTS.has(tag)) return [];
  return [withSamples(c, held, SIZE), held].map((one) => wrappedIn([bareLevel('svg')], one));
}

/**
 * `c` in its name chain with one list of one wrapper written, as a part may stand only where its
 * parent has data: with its own lists, plain, then its `full`; each of them in a `tbody` too where
 * the wrapper around it draws a table. Not covered: a list a wrapper requires, two lists that must
 * be given together, and a part that is a cell.
 */
function inFed({ shapeOf, tags, inner }: Round, c: DescribedComponent): Variant[] {
  const { held, family } = shapeOf(c);
  if (held === null) return [];
  const parent = family.at(-1)?.name ?? '';
  const table = tags.get(parent) === 'table' || inner.get(parent)?.includes('table') === true;
  const levels = table ? [[], [bareLevel('tbody')]] : [[]];
  const forms = [withLists(c, held), held, ...(c.full === null ? [] : [c.full])];
  return family
    .flatMap((w) => withOwnList(w).map((fed) => family.map((one) => (one === w ? fed : one))))
    .flatMap((chain) =>
      levels.flatMap((level) =>
        forms.map((form) => wrappedIn([...wrappersOf(chain), ...level], form)),
      ),
    );
}

/**
 * `p` as it stands with a prop to fill: as it drew, else its `alone`; then opened as a person opens
 * it: holding a button the mount clicks, a click named where a prop of it takes one, its initial
 * state on. Not covered: one only a pointer over it or a right-click opens.
 */
function standing({ of, chosen }: Round, p: Holder): Variant[] {
  const drew = chosen.get(p.name);
  const example = drew?.example ?? p.alone;
  // One kept with an item pushed opens with more than its own tag.
  const button = p.closing === undefined ? withButton(p) : null;
  const chain = drew?.chain ?? [];
  const forms: Variant[] = example === null ? [] : [{ example, chain }];
  if (button === null) return forms;
  const { clicked } = p;
  const code = clicked === undefined ? button.code : withValue(p, button.code, clicked, 'click');
  const open = { ...button, code: withDefaults(p, code) };
  return [...forms, { ...wrapped(of(chain), open), opens: true }];
}

/**
 * `c` in each prop that takes an element (`slots`) of each wrapper of its name chain, the wrappers
 * below that one around it, and of each other component that provides the context `c` threw on: two
 * tries for each such prop (`standing`).
 */
function inSlots(round: Round, c: DescribedComponent, tried: Tried[]): Variant[] {
  const { held, family } = round.shapeOf(c);
  if (held === null) return [];
  const contexts = tried.filter((t) => !t.drawing.shown).flatMap((t) => missedBy(round, c, t));
  const providers = new Set(contexts.flatMap((id) => round.providing.get(id) ?? []));
  for (const { name } of [...family, c]) providers.delete(name);
  const places = [
    ...family.map((p, i) => ({ p, inner: wrapped(family.slice(i + 1), held) })),
    ...round.of([...providers]).map((p) => ({ p, inner: wrapped([], held) })),
  ];
  return places.flatMap(({ p, inner }) =>
    (p.slots ?? []).flatMap((slot) =>
      standing(round, p)
        .filter((one) => !one.example.imports.includes(c.name))
        .map((one) => ({
          ...one,
          example: {
            ...one.example,
            code: withAttrs(
              p.name,
              withoutAttr(p.name, one.example.code, slot),
              ` ${slot}={${inner.example.code}}`,
            ),
            imports: [...new Set([...one.example.imports, ...inner.example.imports])],
          },
          chain: [...one.chain, p.name, ...inner.chain],
        })),
    ),
  );
}

/** `held`, which writes `c`, inside `h` as that one drew, opened as it was; none where `h` holds `c` already. */
function inKept(
  { chosen }: Round,
  h: DescribedComponent,
  c: DescribedComponent,
  held: DescribedExample,
): Variant[] {
  const drew = chosen.get(h.name);
  if (drew === undefined || drew.example.imports.includes(c.name)) return [];
  const opens = drew.opens === true ? { opens: true as const } : {};
  return inDrawn(h, drew, held).map((one) => ({ ...one, ...opens }));
}

/**
 * `c` inside each sibling as that one drew, and inside its parent where that one drew only beside
 * another component: one a late round drew has held nothing yet.
 */
function inLateHolders(round: Round, c: DescribedComponent): Variant[] {
  const { parents, chosen, tags } = round;
  const { tag, held, family } = round.shapeOf(c);
  if (held === null) return [];
  const beside = family.slice(-1).filter(({ name }) => {
    const drew = chosen.get(name);
    return drew !== undefined && drew.example.imports.length > drew.chain.length + 1;
  });
  const holders = [...siblingsOf(round, c, parents.get(c.name)), ...beside];
  return outsideInteractive(holders, tag, tags).flatMap((h) => inKept(round, h, c, held));
}

/** The components with a kept example that provide one of the contexts `ids`, may hold `t` and are not in it. */
function keptProviders(
  { of, chosen, providing }: Round,
  c: DescribedComponent,
  t: Tried,
  ids: number[],
): Holder[] {
  const all = of([...new Set(ids.flatMap((id) => providing.get(id) ?? []))]);
  return all.filter(
    (h) =>
      h.opening !== null &&
      !t.example.imports.includes(h.name) &&
      chosen.get(h.name)?.example.imports.includes(c.name) === false,
  );
}

/** What `code` holds past each wrapper around all of it, outermost first, that is one of `names`. */
function beyond(code: string, names: string[]): string {
  const [, name = ''] = /^<([A-Z]\w*)/.exec(code) ?? [];
  return names.includes(name) && elementOf(name, code) === code
    ? beyond(heldIn(name, code), names)
    : code;
}

/**
 * For each context a try of `c` threw on, the plainest such try, whole, inside the kept example of the
 * two `closest` components that provide it, a wrapper both write written once. Its next try reads the
 * next context, and the round after goes on from there. A page may show though a part of it threw.
 * The plainest: the fewest components of other families, then the shortest, and always one that holds
 * the component as a wrapper does, in the level its tag needs. Not covered: a wrapper both write that
 * holds a render function.
 */
function inMissed(round: Round, c: DescribedComponent, tried: Tried[]): Variant[] {
  const { kit, names, chosen, tags, inner } = round;
  const { tag = '', held } = round.shapeOf(c);
  if (held === null) return [];
  const level = (htmlChain(c.name, tag, kit, tags, inner, true) ?? []).slice(-1);
  const form = wrappedIn(level, held).example.code;
  const family = familyOf(c.name, names);
  const foreign = ({ example }: Tried): number =>
    example.imports.filter((name) => familyOf(name, names) !== family).length;
  const threw = tried
    .filter(
      ({ example, drawing }) =>
        !drawing.clean && renderedOf(drawing, c.name) === undefined && example.code.includes(form),
    )
    .sort((a, b) => foreign(a) - foreign(b) || a.example.code.length - b.example.code.length);
  const plainest = new Map<number, Tried>();
  for (const t of threw) {
    for (const id of missedBy(round, c, t)) if (!plainest.has(id)) plainest.set(id, t);
  }
  return [...plainest].flatMap(([id, t]) => {
    const providers = keptProviders(round, c, t, [id]);
    const near = closest(c.name, providers);
    const next = closest(
      c.name,
      providers.filter((h) => h !== near),
    );
    return [near, next].flatMap((h) => {
      if (h === undefined) return [];
      const written = chosen.get(h.name)?.example.imports ?? [];
      const rest = t.chain.filter((name) => !written.includes(name));
      const code = beyond(t.example.code, written);
      return inKept(round, h, c, { ...t.example, code }).map((one) => ({
        ...one,
        chain: [...one.chain, ...rest],
      }));
    });
  });
}

/**
 * `c`, mounted clean and empty, inside the `closest` component that provides a context it missed, as
 * that one drew, in each of its other states (`propStates`): what it read by default says where it
 * stands, and that one may draw it in one state only.
 */
function inProviderStates(round: Round, c: DescribedComponent, tried: Tried[]): Variant[] {
  const { held } = round.shapeOf(c);
  const empties = tried.filter(
    ({ drawing }) => shownClean(drawing) && drawing.rendered[c.name] === '',
  );
  const mounted = empties.find((t) => t.chain.length > 0) ?? empties[0];
  if (held === null || mounted === undefined) return [];
  const near = closest(c.name, keptProviders(round, c, mounted, missedBy(round, c, mounted)));
  if (near === undefined) return [];
  return inKept(round, near, c, held).flatMap((one) =>
    propStates(near, one.example).map((example) => ({ ...one, example })),
  );
}

/** `c` in its name chain with its functions in place of the other kind its props take (`called`), each number that is a whole value or a function's answer `SIZE`: one try. */
function asCalled({ shapeOf }: Round, c: DescribedComponent): Variant[] {
  if (c.called === undefined) return [];
  const code = c.called.code.replace(/(?<=\{|=> )0(?=\})/g, () => `${SIZE}`);
  return [wrapped(shapeOf(c).family, { ...c.called, code })];
}

/**
 * `c`, a part of a table, in a table of plain elements, as the kit's own table may draw its rows from
 * data and show no part it is given. One that takes no text holds a plain cell, with the levels it
 * needs.
 */
function inPlainTable({ shapeOf, tags, inner }: Round, c: DescribedComponent): Variant[] {
  const { tag = '', held } = shapeOf(c);
  if (c.alone === null || PARENT_TAGS[tag] === undefined) return [];
  const own = NO_TEXT.has(tag) ? withLevels(wrappersOf([c]), c.name, 'td', [], tags) : [];
  const cell = { ...c.alone, code: `<td>${inWords(c.name)}</td>` };
  const filled = own.length > 0 ? wrappedIn(own, cell).example : held;
  const around = htmlChain(c.name, tag, [], tags, inner, true) ?? [];
  return filled === null ? [] : [wrappedIn(around, filled)];
}

/** Those of `variants` whose code is not among `tried`, each code once. */
function untried(tried: Tried[], variants: Variant[]): Variant[] {
  const fresh = new Map(variants.map((one) => [one.example.code, one]));
  for (const { example } of tried) fresh.delete(example.code);
  return [...fresh.values()];
}

/**
 * The round after the end rounds: `inSvg`, `inFed`, `inSlots`, `inLateHolders`, `asCalled`,
 * `inPlainTable`, `inMissed` and `inProviderStates` of each component still open and not `settled`,
 * no code twice. Played until it offers nothing, a few times at most: a part may draw only inside one
 * an earlier time drew, or miss one context after another.
 */
export function partRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const kit = roundOf(components, trial, unmarked);
  const open = new Set(openOf(components, trial, unmarked));
  const round = new Map<string, Variant[]>();
  for (const c of kit.kit) {
    const tried = trial.get(c.name) ?? [];
    if (!open.has(c.name) || settled(tried, c.name)) continue;
    const variants = untried(tried, [
      ...inSvg(kit, c),
      ...inFed(kit, c),
      ...inSlots(kit, c, tried),
      ...inLateHolders(kit, c),
      ...asCalled(kit, c),
      ...inPlainTable(kit, c),
      ...inMissed(kit, c, tried),
      ...inProviderStates(kit, c, tried),
    ]);
    if (variants.length > 0) round.set(c.name, variants);
  }
  return round;
}

/**
 * `c` around the element of each component that missed a context of `c` where it was kept, in that
 * example: a holder may show nothing until it holds a part that reads what it gives. A context more
 * than `FEW` provide is one of a base they share, which says nothing of its parts.
 */
function aroundReaders(round: Round, c: Holder): Variant[] {
  const { kit, chosen, providing } = round;
  const gives = [...providing].flatMap(([id, all]) =>
    all.includes(c.name) && all.length <= FEW ? [id] : [],
  );
  return kit.flatMap((reader) => {
    const kept = chosen.get(reader.name);
    if (kept === undefined || kept.example.imports.includes(c.name)) return [];
    if (!missedBy(round, reader, kept).some((id) => gives.includes(id))) return [];
    const own = elementOf(reader.name, kept.example.code);
    const { code, imports } = inChain([c], { ...kept.example, code: own });
    return own === '' ? [] : [{ ...withChild(kept, own, code, imports), holds: true as const }];
  });
}

/** `alone` of `c` with the attributes of its `content`; null when it has none. */
function withContent(c: DescribedComponent, alone: DescribedExample): DescribedExample | null {
  if (c.content === undefined) return null;
  const { attrs, imports } = c.content;
  return {
    ...alone,
    code: withAttrs(c.name, alone.code, attrs),
    imports: [...new Set([...alone.imports, ...imports])],
  };
}

/**
 * The round after `partRound`: each component with a kept example, none of whose clean drawings
 * shows it in a box with something in it: with what it may show alone (`content`), then so in its
 * chain, then with one thing it does not require at a time (`withOneMore`), as an example says no
 * more than it needs, then with all of it (`fullerForms`, then its `full` with its flags on too),
 * then with a button in place of its words, which its styles may hide, then in the chain its example
 * stands in, else its name chain: as the part its parent chooses (`withChoice`), then those fuller
 * forms, then around the parts that read what it gives (`aroundReaders`). `chosenVariants` keeps the
 * first with something in its box, else the first with a box, else the first of the last kind
 * whose page shows something, else the example it had. Not covered: a bare element between the
 * wrappers of that chain, which is left out.
 */
export function boxRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const kit = roundOf(components, trial, unmarked);
  const round = new Map<string, Variant[]>();
  for (const c of kit.kit) {
    const kept = kit.chosen.get(c.name);
    const tried = trial.get(c.name) ?? [];
    if (kept === undefined || c.alone === null) continue;
    if (tried.some((t) => shownClean(t.drawing) && hasFilledBox(t.drawing, c.name))) continue;
    const family = kept.chain.length > 0 ? kit.of(kept.chain) : kit.shapeOf(c).family;
    const chain = family.map(withOwnFlags);
    const forms = fullerForms(c, c.alone, chain);
    if (c.full !== null) {
      const example = withFlags(c, c.full);
      forms.push({ example, chain: [] }, wrapped(chain, example));
    }
    const button = withButton(c);
    const chosen = withChoice(family, c, c.alone);
    const shown = withContent(c, c.alone);
    const variants = untried(tried, [
      ...(shown === null ? [] : [{ example: shown, chain: [] }, wrapped(chain, shown)]),
      ...withOneMore(c, c.alone).map((example) => ({ example, chain: [] })),
      ...forms.filter((one) => one.chain.length === 0),
      ...(button === null ? [] : [{ example: button, chain: [] }]),
      ...(chosen === null ? [] : [chosen]),
      ...forms.filter((one) => one.chain.length > 0),
      ...aroundReaders(kit, c),
    ]);
    if (variants.length > 0) round.set(c.name, variants);
  }
  return round;
}

/**
 * The last round: each component whose kept example starts with the words it holds, first holding
 * nothing, as what it holds may stand in place of what it draws itself, then with an element in
 * their place, as one that has no element of its own shows nothing of what it does with words.
 * `chosenVariants` keeps the first of them that drew.
 */
export function elementRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const chosen = chosenVariants(components, trial, unmarked);
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    const kept = chosen.get(c.name);
    const button = withButton(c);
    if (kept === undefined || button === null) continue;
    const words = heldIn(c.name, kept.example.code);
    if (kept.drawing.rendered[c.name] !== '#text' || words === '' || words.includes('<')) continue;
    const end = `</${c.name}>`;
    const element = `>${heldIn(c.name, button.code)}${end}`;
    const own = elementOf(c.name, kept.example.code);
    const next = untried(trial.get(c.name) ?? [], [
      ...(c.bare === null ? [] : [withChild(kept, own, c.bare.code, [])]),
      withChild(kept, `>${words}${end}`, element, []),
    ]);
    if (next.length > 0) round.set(c.name, next);
  }
  return round;
}
