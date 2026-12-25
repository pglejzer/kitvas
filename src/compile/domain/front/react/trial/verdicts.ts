// What the trial judges from its drawings: which variant of a component drew, which example it
// keeps, and which components stay open.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import { heldIn } from './elements.ts';
import { NO_TEXT } from './html-content.ts';
import type { Drawing, Trial, Tried, Variant } from './trial.ts';

/**
 * Component `name` itself shows in the drawing: its mark landed on an element with a box, or its
 * element id shows as a class. Not covered: a class under the probe on an element with no box.
 */
export const landed = (drawing: Drawing, name: string): boolean =>
  (name in drawing.tags && drawing.drawn.includes(name)) || drawing.classed.includes(name);

export const shownClean = (drawing: Drawing): boolean => drawing.shown && drawing.clean;

/**
 * What React made of `name` that is in layout: the tag of its first host element, `#text` for text
 * only. Undefined when nothing of it is in layout, when React never mounted it, and when that
 * element is a live region with nothing to read.
 */
export const renderedOf = (drawing: Drawing, name: string): string | undefined => {
  const made = drawing.rendered[name];
  return made === undefined || made === '' || drawing.silent.includes(name) ? undefined : made;
};

/**
 * `name` shows in a box: the page shows something, and its mark is in layout or something React made
 * of it is. A class may land on an element out of layout, and one in layout may have no size. The
 * box may be empty.
 */
const hasBox = (drawing: Drawing, name: string): boolean =>
  drawing.content && (drawing.drawn.includes(name) || renderedOf(drawing, name) !== undefined);

/** `name` shows in a box with a text, a graphic or a control in it. */
export const hasFilledBox = (drawing: Drawing, name: string): boolean =>
  hasBox(drawing, name) && !drawing.blank.includes(name);

/**
 * One of the variants of `name` showed clean with something React made of it in layout: with no mark
 * landed, `lateUnmarked` writes it, so it is asked only its own variants of both phases and its clean
 * ones opened, by their initial state and by the mount: what React made may be the trigger of a
 * closed overlay. Not covered: one whose page shows only its words.
 */
export const settled = (tried: Tried[], name: string): boolean =>
  tried.some(({ drawing }) => shownClean(drawing) && renderedOf(drawing, name) !== undefined);

/** The elements HTML renders nothing of. */
export const UNRENDERED: ReadonlySet<string> = new Set([
  'style',
  'script',
  'link',
  'meta',
  'template',
]);

/** The tags of every host element React made under `name`, in all its variants. */
export const hostsOf = (tried: Tried[], name: string): string[] =>
  tried.flatMap((t) => t.drawing.hosts[name] ?? []);

/** What `name` did to the page outside its own boxes. */
export const notesOf = (drawing: Drawing, name: string): string[] => drawing.effects[name] ?? [];

const CHANGE = /^(?:head:|html@|body@|storage:|rules:[1-9])/;

/** `name` changed the page outside its boxes: a node under `head`, a style rule, an attribute of `html` or `body`, a stored key. */
export const changes = (drawing: Drawing, name: string): boolean =>
  notesOf(drawing, name).some((note) => CHANGE.test(note));

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** `text` shows `words` as whole words: no letter or digit right before or after them. No words show nothing. */
function showsWords(text: string, words: string): boolean {
  if (words === '') return false;
  for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + 1)) {
    const before = text[at - 1] ?? '';
    const after = text[at + words.length] ?? '';
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true;
  }
  return false;
}

/** The head of a render function that returns an element: its braces, parameters and arrow are code. */
const RENDER_HEAD = /^\{\s*\(.*?\)\s*=>\s*\(?(?=<)/s;

/**
 * The words `code` writes between its tags, white space made single. A render function writes the
 * words its result writes: its head and its closing brace are no words.
 */
const wordsIn = (code: string): string =>
  (RENDER_HEAD.test(code.trim())
    ? code
        .trim()
        .replace(RENDER_HEAD, () => '')
        .replace(/\)?\s*\}$/, () => '')
    : code
  )
    .replace(/<[^>]*>/g, () => ' ')
    .replace(/\s+/g, () => ' ')
    .trim();

/**
 * The words `code` writes between the tags of its first element named `name`, when it writes them
 * nowhere else (a tag's name is no word); else `''`: words another attribute or element writes too
 * prove nothing of this one.
 */
export function ownWords(name: string, code: string): string {
  const held = heldIn(name, code);
  const words = wordsIn(held);
  const rest = code.replace(held, () => '').replace(/<\/?[A-Za-z][\w.]*/g, () => ' ');
  return words === '' || rest.includes(words) ? '' : words;
}

/**
 * What a drawing says of a component with no mark to land: React rendered something of it, or the
 * page shows the words between its tags, wherever React put them: what holds it may read its props
 * and draw them itself, or mount it in a hidden copy only. The words prove nothing in a variant that
 * asks for the render (`renders`).
 */
const drewUnmarked = ({ drawing, example, renders }: Tried, name: string): boolean =>
  renderedOf(drawing, name) !== undefined ||
  (renders !== true && showsWords(drawing.text, ownWords(name, example.code)));

const sorted = (facts: Record<string, unknown>): [string, unknown][] =>
  Object.entries(facts).sort(([a], [b]) => (a < b ? -1 : 1));

/** What a page shows of the components on it: its text, the marks, the classes and what the marked elements hold. */
const shownOn = (drawing: Drawing): string =>
  JSON.stringify([
    drawing.text,
    sorted(drawing.tags),
    [...drawing.classed].sort(),
    sorted(drawing.inner),
  ]);

/**
 * Each component's first variant that drew, shown and clean, one of `modelRound` that drew a box
 * before any other, as the box of a closed one may be its trigger's, then one with something in its
 * box, then one with an empty box before one with none, as a mark may land by class on an element
 * out of layout, and of those with none one around a part that reads what it gives (`holds`); when React made only text of the
 * component there, its first one with an element of it in layout, if any. A variant that asks for the render
 * (`renders`) drew only where React rendered something of the component, or mounted it (a key in
 * `rendered`, with nothing of its own in layout: what holds it may draw the item from a hidden copy)
 * and the page shows its words: a landed mark and the rest prove nothing there, and neither do
 * words where React never mounted it, as what holds it may read it as data and spread its props on
 * an element of its own. Any other drew where the component landed;
 * where the page shows the words the variant names (`shows`); for one that makes no element HTML
 * renders and shows no text in any variant and never landed, where React made such an element of it (a script, a
 * style: all it draws) or it changed the page outside its boxes; for one
 * drawn by the server renderer, where its markup changed the page or gave `window` a key; where the
 * page fired a listener or an observer it gave it and that ran clean, which proves the wiring runs,
 * not what it changes; written unmarked, where the page shows something when its chain-less `alone`
 * did (the probe wrote it), else where React rendered something of it or the page shows the words
 * between its tags (`lateUnmarked` wrote it). Last, a component written before a chosen example,
 * plainly drawn, drew where that page shows something else than the example's own. Not covered: a
 * change made by a component of the package that is no kit component, which is put down to the kit
 * component around it.
 */
export function chosenVariants(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Tried> {
  const chosen = new Map<string, Tried>();
  for (const c of components) {
    const tried = trial.get(c.name) ?? [];
    const probed = tried.some(
      (t) =>
        t.chain.length === 0 &&
        t.example.code === c.alone?.code &&
        shownClean(t.drawing) &&
        t.drawing.content,
    );
    const injects =
      hostsOf(tried, c.name).every((tag) => UNRENDERED.has(tag)) &&
      !tried.some(
        ({ drawing }) => landed(drawing, c.name) || renderedOf(drawing, c.name) !== undefined,
      );
    const drew = (t: Tried): boolean => {
      const { drawing } = t;
      if (t.renders === true) {
        return (
          renderedOf(drawing, c.name) !== undefined ||
          (c.name in drawing.rendered && showsWords(drawing.text, inWords(c.name)))
        );
      }
      const notes = notesOf(drawing, c.name);
      return (
        landed(drawing, c.name) ||
        showsWords(drawing.text, t.shows ?? '') ||
        (injects && (changes(drawing, c.name) || (drawing.hosts[c.name] ?? []).length > 0)) ||
        (t.server === true &&
          (changes(drawing, c.name) || notes.some((note) => note.startsWith('window:')))) ||
        (t.act?.fire === true && notes.some((note) => note.startsWith('fired:'))) ||
        (unmarked.has(c.name) && (probed ? drawing.content : drewUnmarked(t, c.name)))
      );
    };
    const all = tried.filter((t) => shownClean(t.drawing) && drew(t));
    const [first] = all;
    if (first === undefined) continue;
    const models = all.filter((t) => t.model === true);
    const best =
      models.find((t) => t.drawing.drawn.includes(c.name)) ??
      models.find((t) => renderedOf(t.drawing, c.name) !== undefined) ??
      all.find((t) => hasFilledBox(t.drawing, c.name)) ??
      all.find((t) => hasBox(t.drawing, c.name)) ??
      all.find((t) => t.holds === true && t.drawing.content) ??
      first;
    const element =
      best.drawing.rendered[c.name] === '#text'
        ? all.find((t) => (renderedOf(t.drawing, c.name) ?? '#text') !== '#text')
        : undefined;
    chosen.set(c.name, element ?? best);
  }
  const plain = [...chosen.values()].filter(
    (t) => t.opens === undefined && t.server === undefined && t.act === undefined,
  );
  for (const c of components) {
    if (chosen.has(c.name)) continue;
    const first = new RegExp(`^<><${c.name}[\\s/>]`);
    const one = (trial.get(c.name) ?? []).find(
      ({ drawing, example }) =>
        shownClean(drawing) &&
        first.test(example.code) &&
        plain.some(
          (sample) =>
            example.code.endsWith(`${sample.example.code}</>`) &&
            shownOn(drawing) !== shownOn(sample.drawing),
        ),
    );
    if (one !== undefined) chosen.set(c.name, one);
  }
  return chosen;
}

/** The example of a variant as kit.json writes it: marked for the mount to open, or for the server renderer to draw. */
export const asWritten = ({ example, opens, server }: Variant): DescribedExample => ({
  ...example,
  ...(opens === true ? { opens } : {}),
  ...(server === true ? { server } : {}),
});

/** The components whose `alone` drew, none of whose variants is chosen, and not yet probed: to be drawn again with no mark on them. */
export function unmarkedCandidates(
  components: DescribedComponent[],
  trial: Trial,
  probed: ReadonlySet<string>,
): string[] {
  // Every component written unmarked was probed: no unmarked set changes which others are chosen.
  const chosen = chosenVariants(components, trial, new Set());
  return components
    .filter(
      (c) =>
        c.alone !== null &&
        !chosen.has(c.name) &&
        !probed.has(c.name) &&
        trial.get(c.name)?.some((t) => t.chain.length === 0 && t.example.code === c.alone?.code),
    )
    .map((c) => c.name);
}

/** Another's chosen example where `name` landed or React rendered something of it, in its chain or not. */
const holderOf = (
  name: string,
  components: DescribedComponent[],
  chosen: Map<string, Tried>,
): Tried | undefined =>
  components
    .filter((h) => h.name !== name)
    .map((h) => chosen.get(h.name))
    .find(
      (t) =>
        t !== undefined && (landed(t.drawing, name) || renderedOf(t.drawing, name) !== undefined),
    );

/**
 * Another's chosen example that writes the whole `alone` of `c` and whose page shows its words: its
 * holder may read it as data, so React makes nothing of it. The words may stand there more than once.
 */
function dataHolderOf(
  c: DescribedComponent,
  components: DescribedComponent[],
  chosen: Map<string, Tried>,
): Tried | undefined {
  const { alone } = c;
  if (alone === null) return undefined;
  const words = wordsIn(heldIn(c.name, alone.code));
  return components
    .filter((h) => h.name !== c.name)
    .map((h) => chosen.get(h.name))
    .find(
      (t) =>
        t?.example.code.includes(alone.code) === true &&
        showsWords(
          t.drawing.text.replace(/\s+/g, () => ' '),
          words,
        ),
    );
}

/** What a drawing shows of one component: its first element's tag and role, and the tags of all its elements. */
type Shown = { tag: string | undefined; role: string | undefined; hosts: string[] };

/**
 * What each component shows in its own chosen example, else in another's chosen example that drew
 * it; none for a component no chosen example shows. Not covered: a component drawn only in an
 * example that is not chosen.
 */
export function shownIn(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Shown> {
  const chosen = chosenVariants(components, trial, unmarked);
  const found = new Map<string, Shown>();
  for (const { name } of components) {
    const one = chosen.get(name) ?? holderOf(name, components, chosen);
    if (one === undefined) continue;
    const { drawing } = one;
    found.set(name, {
      tag: renderedOf(drawing, name),
      role: drawing.roles[name],
      hosts: drawing.hosts[name] ?? [],
    });
  }
  return found;
}

/**
 * Once the rounds end, the components none of whose variants drew, one of whose shown, clean
 * variants React rendered something of (its mark landed nowhere: it passes no mark on, or has no
 * element of its own and draws what it holds), or whose page shows the words between their tags;
 * and the ones only another's chosen example draws, from their words (`dataHolderOf`). They are
 * written unmarked with no page drawn. Not covered: a component nothing of which is in layout and
 * whose words the page does not show (a closed portal), and one whose live region has nothing to
 * read.
 */
export function lateUnmarked(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] {
  const chosen = chosenVariants(components, trial, unmarked);
  return components
    .filter(
      (c) =>
        !chosen.has(c.name) &&
        (trial.get(c.name)?.some((t) => shownClean(t.drawing) && drewUnmarked(t, c.name)) ||
          (holderOf(c.name, components, chosen) === undefined &&
            dataHolderOf(c, components, chosen) !== undefined)),
    )
    .map((c) => c.name);
}

/**
 * The components a variant of `modelRound` drew with no mark landed, to be written unmarked at once:
 * they are done, and their parts stand in them so opened.
 */
export function openedUnmarked(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] {
  const chosen = chosenVariants(components, trial, unmarked);
  return components.flatMap(({ name }) =>
    !chosen.has(name) &&
    trial.get(name)?.some((t) => t.model === true && shownClean(t.drawing) && drewUnmarked(t, name))
      ? [name]
      : [],
  );
}

/**
 * The open components React mounted in a shown, clean variant with nothing of them in layout in any
 * (`rendered` holds their name with `''`), in kit order: they may draw in a state of what holds
 * them. One React never mounted (no key in `rendered`) is not among them.
 */
export function emptyOf(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] {
  return openOf(components, trial, unmarked).filter((name) => {
    const made = (trial.get(name) ?? []).flatMap((t) =>
      shownClean(t.drawing) && name in t.drawing.rendered ? [t.drawing.rendered[name]] : [],
    );
    return made.length > 0 && made.every((tag) => tag === '');
  });
}

/** Each component's fact of one kind: the first any drawing gave for its name, its own variants' first, then the others' in kit order. */
export function firstOf<T>(
  components: DescribedComponent[],
  trial: Trial,
  facts: (drawing: Drawing) => Record<string, T>,
): Map<string, T> {
  const others = new Map<string, T>();
  for (const c of components) {
    for (const t of trial.get(c.name) ?? []) {
      for (const [name, fact] of Object.entries(facts(t.drawing))) {
        if (fact !== undefined && !others.has(name)) others.set(name, fact);
      }
    }
  }
  const found = new Map<string, T>();
  for (const c of components) {
    const own = (trial.get(c.name) ?? [])
      .map((t) => facts(t.drawing)[c.name])
      .find((f) => f !== undefined);
    const fact = own === undefined ? others.get(c.name) : own;
    if (fact !== undefined) found.set(c.name, fact);
  }
  return found;
}

/**
 * Each component's tag: the one its mark landed on, else the first host element React made of it in
 * layout in a variant of its own that writes no element inside it, so the element is its own and
 * not one it was handed.
 */
export function tagsOf(components: DescribedComponent[], trial: Trial): Map<string, string> {
  const tags = firstOf(components, trial, (drawing) => drawing.tags);
  for (const { name } of components) {
    if (tags.has(name)) continue;
    const made = (trial.get(name) ?? [])
      .filter((t) => !heldIn(name, t.example.code).includes('<'))
      .map((t) => t.drawing.rendered[name])
      .find((tag) => tag !== undefined && tag !== '' && tag !== '#text');
    if (made !== undefined) tags.set(name, made);
  }
  return tags;
}

type Kept = { example: DescribedExample | null; open: boolean };

/**
 * Each component's example after the trial (`unmarked`: the components written with no mark), and
 * whether it is open: none of its variants drew and no chosen example landed or rendered it, or
 * drew it from its words. An open one keeps its first variant that showed clean, as the compiled one may throw; else null.
 * Not covered: a component no drawn example renders.
 */
function keptExamples(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Kept> {
  const chosen = chosenVariants(components, trial, unmarked);
  const tags = tagsOf(components, trial);
  const kept = new Map<string, Kept>();
  for (const c of components) {
    const own = chosen.get(c.name);
    const tag = tags.get(c.name);
    // An element that takes no text, drawn bare, shows nothing: a parent's example holds its parts.
    const empty =
      own !== undefined &&
      own.chain.length === 0 &&
      own.example.code === c.bare?.code &&
      tag !== undefined &&
      NO_TEXT.has(tag);
    // One with no example and no variant of its own is held by another's too.
    const drew =
      (empty ? undefined : own) ??
      holderOf(c.name, components, chosen) ??
      own ??
      dataHolderOf(c, components, chosen);
    const clean = trial.get(c.name)?.find((t) => shownClean(t.drawing));
    kept.set(
      c.name,
      drew === undefined
        ? { example: clean === undefined ? null : asWritten(clean), open: true }
        : { example: asWritten(drew), open: false },
    );
  }
  return kept;
}

/** Each component's example after the trial (`unmarked`: the components written with no mark); null: the compiled one stays. */
export const chosenExamples = (
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, DescribedExample | null> =>
  new Map(
    [...keptExamples(components, trial, unmarked)].map(([name, { example }]) => [name, example]),
  );

/** The components left open after the trial, in kit order: none of their variants drew and no chosen example landed, rendered or drew them from their words. */
export const openOf = (
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] =>
  [...keptExamples(components, trial, unmarked)].flatMap(([name, { open }]) =>
    open ? [name] : [],
  );
