// What the trial judges from its drawings: which variant of a component drew, which example it
// keeps, and which components stay open.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import { NO_TEXT } from './html-content.ts';
import type { Drawing, Trial, Tried } from './trial.ts';

/** Component `name` itself shows in the drawing: its mark landed, or its element id as a class. */
export const landed = (drawing: Drawing, name: string): boolean =>
  name in drawing.tags || drawing.classed.includes(name);

const shownClean = (drawing: Drawing): boolean => drawing.shown && drawing.clean;

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** The page of `drawing` shows the words of component `name` as whole words: no letter or digit right before or after them. */
function showsWords(drawing: Drawing, name: string): boolean {
  const words = inWords(name);
  const { text } = drawing;
  for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + 1)) {
    const before = text[at - 1] ?? '';
    const after = text[at + words.length] ?? '';
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true;
  }
  return false;
}

/**
 * Each component's first variant that drew shown and clean where the component landed, or, written
 * unmarked, where the page shows something when its chain-less `alone` did (the probe wrote it), else
 * where the page shows its words (`lateUnmarked` wrote it).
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
    const drew = (drawing: Drawing): boolean =>
      landed(drawing, c.name) ||
      (unmarked.has(c.name) && (probed ? drawing.content : showsWords(drawing, c.name)));
    const one = tried.find(({ drawing }) => shownClean(drawing) && drew(drawing));
    if (one !== undefined) chosen.set(c.name, one);
  }
  return chosen;
}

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

/**
 * Once the rounds end, the components none of whose variants drew, one of whose shown, clean
 * variants has a page that shows their own words (the trial writes them inside as children or as its
 * button's label): React gives them no element of their own, and what they render is on the page.
 * They are written unmarked with no page drawn. Not covered: a component whose words stay hidden
 * (a closed portal) or that draws only data.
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
        trial.get(c.name)?.some((t) => shownClean(t.drawing) && showsWords(t.drawing, c.name)),
    )
    .map((c) => c.name);
}

/** Each component's fact of one kind: the first any drawing gave for its name, its own variants' first, then the others' in kit order. */
export function firstOf<T>(
  components: DescribedComponent[],
  trial: Trial,
  facts: (drawing: Drawing) => Record<string, T>,
): Map<string, T> {
  const all = components.flatMap((c) => trial.get(c.name) ?? []);
  const found = new Map<string, T>();
  for (const c of components) {
    const fact = [...(trial.get(c.name) ?? []), ...all]
      .map((t) => facts(t.drawing)[c.name])
      .find((f) => f !== undefined);
    if (fact !== undefined) found.set(c.name, fact);
  }
  return found;
}

export const tagsOf = (components: DescribedComponent[], trial: Trial): Map<string, string> =>
  firstOf(components, trial, (drawing) => drawing.tags);

type Kept = { example: DescribedExample | null; open: boolean };

/**
 * Each component's example after the trial (`unmarked`: the components written with no mark), and
 * whether it is open: none of its variants drew and no chosen example holds it where it landed. An
 * open one keeps its first variant that showed clean, as the compiled one may throw; else null.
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
    // A chosen example that holds it, where it landed.
    const holder = components
      .map((h) => chosen.get(h.name))
      .find((t) => t?.chain.includes(c.name) && landed(t.drawing, c.name));
    const example = (empty ? undefined : own?.example) ?? holder?.example ?? own?.example;
    const clean = trial.get(c.name)?.find((t) => t.drawing.shown && t.drawing.clean);
    kept.set(
      c.name,
      example === undefined
        ? { example: clean?.example ?? null, open: true }
        : { example, open: false },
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

/** The components left open after the trial, in kit order: none of their variants drew and no chosen example holds them where they landed. */
export const openOf = (
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] =>
  [...keptExamples(components, trial, unmarked)].flatMap(([name, { open }]) =>
    open ? [name] : [],
  );
