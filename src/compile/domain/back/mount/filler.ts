// What an example stands behind, in the part it stands in, when that part draws no area of it alone.

import type { IrComponent } from '../../ir.ts';
import { textIn } from '../in-place.ts';
import { label } from '../names.ts';
import { type Given, givenMarkup, partsGiven } from '../parts-given.ts';
import { takesChildren } from '../view.ts';

/** The text it stands behind, or the other parts. */
export type Filler = { text: string } | { parts: Given };

/**
 * What an example of `component` stands behind in the part it stands in. In a part that takes text:
 * that part's name, as the part's own example holds it, which gives the part the height a part out
 * of flow takes from it. In one a parent fills with other parts (`partsGiven`), those: a bar that
 * draws its strip only once it holds tabs draws nothing of what stands in it alone. Null for any
 * other, for one of those parts, for the part it stands beside anyway (`requires`), and for one that
 * stands for a column (`stand.asColumn`): the package draws no element of it, so nothing beside it
 * gives it an area.
 */
export function fillerOf(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): Filler | null {
  const part = all.get(component.stand.inside ?? '');
  if (part === undefined || component.stand.asColumn !== undefined) return null;
  if (takesChildren(part)) return { text: textIn(part, all, label(part.name)) };
  const parts = partsGiven(part, all);
  if (parts === null || parts.definition !== null) return null;
  return [component.name, part.stand.requires].includes(parts.part.name) ? null : { parts };
}

/** That in the source's own markup, with the classes it uses. */
export const fillerMarkup = (filler: Filler | null): { markup: string; uses: IrComponent[] } => {
  if (filler === null) return { markup: '', uses: [] };
  if ('text' in filler) return { markup: filler.text, uses: [] };
  return { markup: givenMarkup(filler.parts), uses: [filler.parts.part] };
};
