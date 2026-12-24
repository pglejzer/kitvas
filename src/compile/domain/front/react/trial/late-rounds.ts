// The late rounds of the trial: after the end rounds, an open part in SVG or in a parent that has
// data; last of all, a component that drew only the words it was given, holding an element.

import type { DescribedComponent } from '../../../described.ts';
import { bareLevel, wrappedIn, wrappersOf } from './chains.ts';
import { heldIn } from './elements.ts';
import { withChild } from './holder.ts';
import { SVG_PARTS } from './html-content.ts';
import { type Round, roundOf, type Trial, type Variant } from './trial.ts';
import { withButton, withLists, withOwnList, withSamples } from './variants.ts';
import { chosenVariants, openOf, settled } from './verdicts.ts';

/** Every number of a part of SVG: twice it fits in the 300 by 150 an `svg` with no size has. */
const SVG_NUMBER = 50;

/** `c` as an element of SVG, which draws only in an `svg`: with numbers above nothing, then plain. */
function inSvg({ shapeOf }: Round, c: DescribedComponent): Variant[] {
  const { tag = '', held } = shapeOf(c);
  if (held === null || !SVG_PARTS.has(tag)) return [];
  return [withSamples(c, held, SVG_NUMBER), held].map((one) => wrappedIn([bareLevel('svg')], one));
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

/** The round after the end rounds: `inSvg` and `inFed` of each component still open and not `settled`. */
export function partRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const kit = roundOf(components, trial, unmarked);
  const open = new Set(openOf(components, trial, unmarked));
  const round = new Map<string, Variant[]>();
  for (const c of kit.kit) {
    if (!open.has(c.name) || settled(trial.get(c.name) ?? [], c.name)) continue;
    const variants = new Map(
      [...inSvg(kit, c), ...inFed(kit, c)].map((one) => [one.example.code, one]),
    );
    if (variants.size > 0) round.set(c.name, [...variants.values()]);
  }
  return round;
}

/**
 * The last round: each component whose kept example made only text of the words it holds, with an
 * element in their place, as one that has no element of its own shows nothing of what it does with
 * words. `chosenVariants` keeps the element when it drew.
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
    const next = withChild(kept, `>${words}${end}`, element, []);
    const tried = trial.get(c.name) ?? [];
    if (tried.some((t) => t.example.code === next.example.code)) continue;
    round.set(c.name, [next]);
  }
  return round;
}
