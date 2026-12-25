// The view a part only its code draws stands within (`stand.within`), as the run stands it: what it
// is given to draw the part, and the text it holds when it is a directive that makes the part.

import { type IrComponent, OPEN_PROP } from '../../ir.ts';
import { textIn } from '../in-place.ts';
import { label, wordsOf } from '../names.ts';
import { shownBy } from '../within.ts';

/**
 * What the run sets on the view whose code draws `part` to draw it: the text of each input made for
 * one (`wordsOf`), open, when a trigger opens the view, and each input the view tests before it
 * draws the part (`shownBy`).
 */
export function viewValues(view: IrComponent, part: IrComponent): Record<string, string | boolean> {
  const shown = Object.fromEntries(shownBy(view, part.name).map((prop) => [prop, true]));
  return { ...wordsOf(view), ...(view.stand.trigger ? { [OPEN_PROP]: true } : {}), ...shown };
}

/**
 * The text a directive whose class makes the part holds, its name, as its own example does; nothing
 * for a component, whose view draws the part.
 */
export const viewText = (view: IrComponent, all: ReadonlyMap<string, IrComponent>): string =>
  view.origin.kind === 'directive' ? textIn(view, all, label(view.name)) : '';
