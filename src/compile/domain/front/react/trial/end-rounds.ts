// The end rounds of the trial: once the phases offer nothing, the last variants of the components
// still open, drawn in one round, and one more round for the ones that mounted and stayed empty.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import { insideEach, wrapped } from './chains.ts';
import { heldIn, tagEnd, tagOf } from './elements.ts';
import { inParentStates, propStates } from './enum-values.ts';
import { familyOf, nameChain, nameParent } from './family.ts';
import { asChosen, inDrawn, rewritten } from './holder.ts';
import { NO_TEXT, PARENT_TAGS } from './html-content.ts';
import { ownWords } from './shown-words.ts';
import { providerSample, type Trial, type Tried, type Variant } from './trial.ts';
import {
  asBase,
  elementFor,
  pushed,
  withAttrs,
  withButton,
  withDefaults,
  withFlags,
  withOwnFlags,
  withValue,
} from './variants.ts';
import {
  changes,
  chosenVariants,
  emptyOf,
  hostsOf,
  notesOf,
  openOf,
  renderedOf,
  settled,
  shownClean,
  tagsOf,
  UNRENDERED,
} from './verdicts.ts';
import { inWholeTable } from './whole-table.ts';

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
 * optional enum. One prop at a time keeps the others from closing it. The first wrapper written
 * whole and closed with nothing in it too, unless its children are required: it may draw its own
 * parts. In a wrapper written whole the component is written whole (`full`) too, when it has such a
 * form: what the wrapper maps may need it. Not covered: a part that needs two props of a wrapper at
 * once, and a wrapper whose list has two items, as a key in `full` then stands twice.
 */
function statesOf(c: DescribedComponent, { example, chain }: Tried, kit: Kit): Variant[] {
  const { alone, full: own } = c;
  const forms = [example];
  if (alone !== null && own !== null && example.code.includes(alone.code)) {
    forms.push({
      ...example,
      code: example.code.replace(alone.code, () => own.code),
      imports: union(example.imports, own.imports),
    });
  }
  const examples = chain
    .flatMap((name) => kit.byName.get(name) ?? [])
    .flatMap((w): DescribedExample[] => {
      const tag = tagOf(w.name, example.code);
      if (tag === '') return [];
      const { full, fullOpening } = w;
      return [
        ...(full === null || fullOpening === null
          ? []
          : forms.map((form) => ({
              ...form,
              code: form.code.replace(tag, () => fullOpening),
              imports: union(form.imports, full.imports),
            }))),
        ...propStates(w, example),
      ];
    });
  const closed = chain
    .flatMap((name) => kit.byName.get(name) ?? [])
    .find((w) => w.full !== null && w.fullOpening !== null);
  const nothing: DescribedExample[] =
    closed === undefined ||
    closed.full === null ||
    closed.fullOpening === null ||
    closed.props.some((p) => p.name === 'children' && p.required === true)
      ? []
      : [
          {
            ...example,
            code: `${closed.fullOpening.slice(0, -1)} />`,
            imports: closed.full.imports,
          },
        ];
  return [...examples, ...nothing].map((one) => ({ example: one, chain }));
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
 * Something to hold for a mounted, empty component whose `alone` holds nothing, as one may draw only
 * what it is given: its button in each chain it was mounted in (`empties`), the flags of each wrapper
 * on; for one that provides a context and declares no children, its name in words as a child its
 * type does not name, which counts when it shows.
 */
function given(c: DescribedComponent, empties: Tried[], kit: Kit): Variant[] {
  const { alone } = c;
  if (alone === null || heldIn(c.name, alone.code) !== '') return [];
  const button = withButton(c);
  if (button !== null) {
    const chains = new Map(empties.map(({ chain }) => [chain.join(), chain]));
    chains.delete('');
    return [...chains.values()].map((chain) =>
      wrapped(chain.flatMap((name) => kit.byName.get(name) ?? []).map(withOwnFlags), button),
    );
  }
  const provides = empties.some((t) => (t.drawing.provides[c.name] ?? []).length > 0);
  if (!provides || c.props.some((p) => p.name === 'children')) return [];
  const shows = inWords(c.name);
  const code = withAttrs(c.name, alone.code, ` {...{ children: "${shows}" }}`);
  return [{ example: { ...alone, code }, chain: [], shows }];
}

/**
 * For a component one of whose variants threw on a context no component provides (`provided`): `held`
 * in its name chain inside each component that takes a pushed item, once for each push, as the
 * context may be given only round an item. Not covered: a context given only after two pushes.
 */
function inPushed(
  c: DescribedComponent,
  held: DescribedExample,
  tried: Tried[],
  provided: ReadonlySet<number>,
  kit: Kit,
): Variant[] {
  const lost = tried.some(
    ({ drawing }) =>
      !drawing.shown && drawing.missing.slice(-1).some((context) => !provided.has(context)),
  );
  if (!lost) return [];
  const family = nameChain(c.name, kit.names).flatMap((name) => kit.byName.get(name) ?? []);
  return kit.components.flatMap((h) => {
    const { alone } = h;
    if (alone === null || h.opening === null || h.name === c.name) return [];
    const inside = family.filter((one) => one.name !== h.name);
    return (h.pushes ?? []).map((push) =>
      wrapped([asChosen(h, pushed(h, alone.code, push)), ...inside], held),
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
 * For a component React never rendered anything of: its first shown, clean variant whose page holds a
 * text field, one that mounted it before one that did not, with the declared default of a string
 * prop of it, else of the nearest wrapper that has one, else its name in lower case typed into that
 * field; it counts when its mark lands or the words between its tags show (the field may echo what is
 * typed, which are never those words). Not covered: a default only the package's code holds, and a
 * field that is no `input` or `textarea`.
 */
function typedOf(c: DescribedComponent, tried: Tried[], kit: Kit): Variant[] {
  if (tried.some((t) => renderedOf(t.drawing, c.name) !== undefined)) return [];
  const inFields = tried.filter(
    ({ drawing }) =>
      shownClean(drawing) &&
      Object.values(drawing.hosts).some((tags) => tags.some((tag) => FIELDS.has(tag))),
  );
  const inField = inFields.find((t) => c.name in t.drawing.rendered) ?? inFields[0];
  if (inField === undefined) return [];
  const { example, chain } = inField;
  const [type = inWords(c.name).toLowerCase()] = [
    c,
    ...chain.flatMap((name) => kit.byName.get(name) ?? []).reverse(),
  ]
    .flatMap((one) => one.props)
    .flatMap((p) =>
      (p.type === 'string' || p.type === 'union') && typeof p.default === 'string'
        ? [p.default]
        : [],
    );
  return [{ example, chain, act: { type }, shows: ownWords(c.name, example.code) }];
}

/** How many values at most an enum has that may set a state of the page: a longer one is a list, such as the colours. */
const STATES = 10;

/**
 * The `alone` of a component with no name parent (a part changes its holder, not the whole page)
 * that made no host element and changed nothing, with each value of each enum of `STATES`, and with
 * its flags on, written before each chosen example the provider judge would sample (`providerSample`),
 * plainly drawn: it counts when one of those pages shows something else than the example's own.
 */
function beforeOthers(c: DescribedComponent, kit: Kit): Variant[] {
  const { alone } = c;
  if (alone === null || !alone.code.startsWith(`<${c.name}`)) return [];
  if (nameParent(c.name, kit.names) !== undefined) return [];
  const codes = [
    ...c.props.flatMap(({ name, type, values = [] }) =>
      type === 'enum' && values.length <= STATES
        ? values.map((value) => withValue(c, alone.code, name, value))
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
 * - Mounted and empty (`emptyOf`): `statesOf`, then `inFamily`, then `given`.
 * - No example of its own (`alone` is null): its name parent's example in each state (`inParentStates`).
 * - A missed context nobody provides: `inPushed`.
 * - A family whose parts drew each level of a table: `inWholeTable`.
 * - No host element, and a lookup that matched nothing: `withTargets`.
 * - Nothing rendered, on a page that holds a text field: `typedOf`.
 * - No host element, no change, and a listener or an observer given to the page: the variant that
 *   gave it once more, each of them fired.
 * - No host element, no change, and a name parent not chosen that showed clean (phase one puts it only
 *   in a chosen one): `inDrawn` in that parent, what it gives the page fired.
 * - No host element but a script, style, link or meta, and no change: its first shown, clean variant
 *   drawn by the server renderer, as React runs no script it renders in the browser.
 * - No host element, no note at all and no name parent: `beforeOthers`.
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
  const tags = tagsOf(components, trial);
  const provided = new Set(
    [...trial.values()]
      .flat()
      .flatMap(({ drawing }) => (drawing.clean ? Object.values(drawing.provides).flat() : [])),
  );
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    if (!open.has(c.name)) continue;
    const tried = trial.get(c.name) ?? [];
    const held = NO_TEXT.has(tags.get(c.name) ?? '') ? c.bare : c.alone;
    const first = tried.find((t) => shownClean(t.drawing));
    const empties = tried.filter((t) => shownClean(t.drawing) && t.drawing.rendered[c.name] === '');
    const mounted = empties.find((t) => t.chain.length > 0) ?? empties[0];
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
    const parent = nameParent(c.name, kit.names) ?? '';
    const holder = kit.chosen.has(parent)
      ? undefined
      : trial.get(parent)?.find((t) => shownClean(t.drawing));
    const variants: Variant[] = [
      ...(first?.drawing.expands === true
        ? [{ ...rewritten(first, first.example), opens: true as const }]
        : []),
      ...(empty.has(c.name) && mounted !== undefined
        ? [...statesOf(c, mounted, kit), ...inFamily(c, kit), ...given(c, empties, kit)]
        : []),
      ...inParentStates(c, kit),
      ...(held === null
        ? []
        : [...inPushed(c, held, tried, provided, kit), ...inWholeTable(c, held, components, tags)]),
      ...(first !== undefined && hosts.length === 0 ? withTargets(c, tried, first) : []),
      ...typedOf(c, tried, kit),
      ...(wired !== undefined && hosts.length === 0 && quiet
        ? [{ example: wired.example, chain: wired.chain, act: { fire: true as const } }]
        : []),
      ...(holder !== undefined && held !== null && hosts.length === 0 && quiet
        ? inDrawn(kit.byName.get(parent) ?? { name: parent, opening: null }, holder, held).map(
            (one) => ({ ...one, act: { fire: true as const } }),
          )
        : []),
      ...(first !== undefined &&
      quiet &&
      hosts.every((tag) => tag !== 'template' && UNRENDERED.has(tag))
        ? [{ ...rewritten(first, first.example), server: true as const }]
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
