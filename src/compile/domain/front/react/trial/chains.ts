// The wrappers of a trial's variants, and the ones HTML's table model asks for: which component
// (or bare element) stands at each level around an element of a tag.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { commonPrefix } from '../words.ts';
import { tagEnd } from './elements.ts';
import { INTERACTIVE, PARENT_TAGS } from './html-content.ts';
import type { Holder, Variant } from './trial.ts';

/** One level around an example: a component's opening, what closes it and its imports, or a bare element (its tag as the name, no imports). */
export type Wrapper = { name: string; opening: string; closing: string; imports: string[] };

/** What closes a render function's fragment. */
export const FUNCTION_END = '</>}';

/**
 * The wrappers of a chain that hold an element, with the imports their opening needs (`alone`'s): one
 * whose opening is null is left out. One whose children are a render function holds the element in what
 * the function returns; a holder with its own `closing` opens and closes as it says.
 */
export const wrappersOf = (chain: Holder[]): Wrapper[] =>
  chain.flatMap(({ name, opening, closing, alone, props }) => {
    if (opening === null || alone === null) return [];
    const { imports } = alone;
    if (closing !== undefined) return [{ name, opening, closing, imports }];
    return props.some((p) => p.name === 'children' && p.type === 'callback')
      ? [{ name, opening: `${opening}{() => <>`, closing: `${FUNCTION_END}</${name}>`, imports }]
      : [{ name, opening, closing: `</${name}>`, imports }];
  });

/** The code wrappers write before what they hold, outermost first, and after it. */
function edgesOf(wrappers: Wrapper[]): { opening: string; closing: string } {
  return {
    opening: wrappers.map((w) => w.opening).join(''),
    closing: wrappers
      .map((w) => w.closing)
      .reverse()
      .join(''),
  };
}

/** `inner` in each wrapper's opening, outermost first; the wrappers' imports, then the inner's, each once. */
function inWrappers(wrappers: Wrapper[], inner: DescribedExample): DescribedExample {
  const { opening, closing } = edgesOf(wrappers);
  return {
    title: inner.title,
    code: `${opening}${inner.code}${closing}`,
    imports: [...new Set([...wrappers.flatMap((w) => w.imports), ...inner.imports])],
  };
}

/** `inner` in the openings of a chain's components. */
export const inChain = (chain: DescribedComponent[], inner: DescribedExample): DescribedExample =>
  inWrappers(wrappersOf(chain), inner);

/** What `inChain` wrapped in `chain`, its imports kept: undefined when the code does not start with the wrappers' openings and end with their closings. */
export function outOfChain(
  chain: DescribedComponent[],
  example: DescribedExample,
): DescribedExample | undefined {
  const { opening, closing } = edgesOf(wrappersOf(chain));
  const { code } = example;
  if (!code.startsWith(opening) || !code.endsWith(closing)) return undefined;
  return { ...example, code: code.slice(opening.length, code.length - closing.length) };
}

/** `inner` in the wrappers; the chain names the components among them, not a bare element (a kit name starts with a capital). */
export const wrappedIn = (wrappers: Wrapper[], inner: DescribedExample): Variant => ({
  example: inWrappers(wrappers, inner),
  chain: wrappers.map((w) => w.name).filter((n) => /^[A-Z]/.test(n)),
});

export const wrapped = (chain: DescribedComponent[], inner: DescribedExample): Variant =>
  wrappedIn(wrappersOf(chain), inner);

/** The level a table model asks for that no component draws: the element itself. */
const bareLevel = (tag: string): Wrapper => ({
  name: tag,
  opening: `<${tag}>`,
  closing: `</${tag}>`,
  imports: [],
});

/** `inner` as the last child of each element of `code` named in `names` that has a closing tag (in what the function returns, where its child is one): one result each, in the order they stand. */
export function insideEach(code: string, names: ReadonlySet<string>, inner: string): string[] {
  const open: number[] = [];
  const found: { from: number; code: string }[] = [];
  for (const { 1: slash, 2: name = '', index } of code.matchAll(/<(\/?)([A-Za-z]\w*)/g)) {
    if (!names.has(name)) continue;
    if (slash === '') {
      if (!code.slice(index, tagEnd(code, index)).endsWith('/>')) open.push(index);
      continue;
    }
    const before = code.slice(0, index);
    const at = before.endsWith(FUNCTION_END) ? index - FUNCTION_END.length : index;
    found.push({ from: open.pop() ?? 0, code: `${code.slice(0, at)}${inner}${code.slice(at)}` });
  }
  return found.sort((a, b) => a.from - b.from).map((one) => one.code);
}

/**
 * `chain` without the wrappers that may not hold an element of `tag`: HTML lets a button or a link
 * hold no other one.
 */
export const outsideInteractive = (
  chain: DescribedComponent[],
  tag: string | undefined,
  tags: Map<string, string>,
): DescribedComponent[] =>
  INTERACTIVE.has(tag ?? '')
    ? chain.filter((c) => !INTERACTIVE.has(tags.get(c.name) ?? ''))
    : chain;

/** Of `candidates`, the longest common prefix with `name`, then the shortest name, then kit order. */
export function closest(
  name: string,
  candidates: DescribedComponent[],
): DescribedComponent | undefined {
  let best: DescribedComponent | undefined;
  for (const w of candidates) {
    const better =
      best === undefined ||
      commonPrefix(w.name, name) > commonPrefix(best.name, name) ||
      (commonPrefix(w.name, name) === commonPrefix(best.name, name) &&
        w.name.length < best.name.length);
    if (better) best = w;
  }
  return best;
}

/**
 * The wrappers an element of `tag` needs to stand in, outermost first, each picked by `closest`:
 * a component whose tag is the needed one, with the wrappers that tag needs in turn; else one whose
 * element holds an element of that tag (`inner`), which stands for what holds it too. With `bare`
 * a level no component draws is the bare element of the first tag it may stand in, with what that
 * needs in turn; without it, undefined when a needed tag has no component.
 */
export function htmlChain(
  name: string,
  tag: string,
  components: DescribedComponent[],
  tags: Map<string, string>,
  inner: Map<string, string[]>,
  bare: boolean,
): Wrapper[] | undefined {
  const parents = PARENT_TAGS[tag];
  if (parents === undefined) return [];
  for (const parentTag of parents) {
    const own = closest(
      name,
      components.filter((w) => tags.get(w.name) === parentTag),
    );
    const outer =
      own === undefined ? undefined : htmlChain(name, parentTag, components, tags, inner, bare);
    if (own !== undefined && outer !== undefined) return [...outer, ...wrappersOf([own])];
    const holds = components.filter((w) => inner.get(w.name)?.includes(parentTag) === true);
    const holder = closest(name, holds);
    if (holder !== undefined) return wrappersOf([holder]);
  }
  if (!bare) return undefined;
  return parents
    .slice(0, 1)
    .flatMap((first) => [
      ...(htmlChain(name, first, components, tags, inner, bare) ?? []),
      bareLevel(first),
    ]);
}

/**
 * The wrappers HTML's table model puts between an element of `holderTag` and one of `tag`,
 * outermost first, each picked by `closest` (a component of the level's tag, else the bare
 * element): [] when it stands right in it, undefined when no chain of levels leads there.
 */
function between(
  name: string,
  tag: string,
  holderTag: string,
  components: DescribedComponent[],
  tags: Map<string, string>,
): Wrapper[] | undefined {
  const parents = PARENT_TAGS[tag] ?? [];
  for (const parentTag of parents) {
    if (parentTag === holderTag) return [];
    const own = closest(
      name,
      components.filter((w) => tags.get(w.name) === parentTag),
    );
    const outer =
      own === undefined ? undefined : between(name, parentTag, holderTag, components, tags);
    if (own !== undefined && outer !== undefined) return [...outer, ...wrappersOf([own])];
  }
  for (const parentTag of parents) {
    const outer = between(name, parentTag, holderTag, components, tags);
    if (outer !== undefined) return [...outer, bareLevel(parentTag)];
  }
  return undefined;
}

/**
 * `wrappers` around the component `name` of `tag`, with the levels of `between` put between each two
 * neighbours that are table parts, the last wrapper and the component too. Two with no such levels
 * between them stay as they are.
 */
export const withLevels = (
  wrappers: Wrapper[],
  name: string,
  tag: string | undefined,
  components: DescribedComponent[],
  tags: Map<string, string>,
): Wrapper[] =>
  wrappers.flatMap((w, i) => {
    const next = wrappers[i + 1];
    const holderTag = tags.get(w.name);
    const heldTag = next === undefined ? tag : tags.get(next.name);
    return holderTag === undefined || heldTag === undefined
      ? [w]
      : [w, ...(between(next?.name ?? name, heldTag, holderTag, components, tags) ?? [])];
  });
