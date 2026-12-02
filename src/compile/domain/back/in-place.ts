// What an example draws where it stands. An element hidden at rest shows nothing, and so does one
// of its own tag with nothing in it and nothing that styles it: that example is not compared, and
// says why. A table part stands only inside the table HTML keeps it in, and text in a cell.

import type { IrComponent } from '../ir.ts';
import { headsOf, stylesHost } from '../owners.ts';
import type { Catalog } from './names.ts';

/** The example's own element as the original draws it: the attributes by their names. */
type Drawn = { tag: string; classes: string[]; attributes: string[]; inner: string };

/** Why the example's own element shows nothing where it stands; null when it shows something. */
export function shownNothing(
  component: IrComponent,
  catalog: Catalog,
  drawn: Drawn,
): string | null {
  if (drawn.attributes.includes('hidden')) return 'its element is hidden where it stands';
  const styled =
    drawn.classes.length > 0 ||
    drawn.attributes.includes('style') ||
    catalog.owners(component).length > 0 ||
    stylesHost(headsOf(component.styles.join('\n')), component.host);
  return drawn.tag.includes('-') && drawn.inner.trim() === '' && !styled
    ? 'it draws nothing where it stands'
    : null;
}

/** The parents HTML keeps a table part in, from the outside in. */
const AROUND = new Map([
  ['tbody', ['table']],
  ['thead', ['table']],
  ['tfoot', ['table']],
  ['tr', ['table', 'tbody']],
  ['td', ['table', 'tbody', 'tr']],
  ['th', ['table', 'tbody', 'tr']],
]);

/** The parts between a table part and the text it holds, from the outside in. */
const WITHIN = new Map([
  ['table', ['tbody', 'tr', 'td']],
  ['tbody', ['tr', 'td']],
  ['thead', ['tr', 'td']],
  ['tfoot', ['tr', 'td']],
  ['tr', ['td']],
]);

/** `inner` inside the elements `tags` names, the first outermost. */
const wrapped = (tags: string[], inner: string): string =>
  tags.reduceRight((html, tag) => `<${tag}>${html}</${tag}>`, inner);

/** An element of `tag`, as markup, inside the parents HTML keeps it in. */
export const placed = (tag: string, markup: string): string =>
  wrapped(AROUND.get(tag) ?? [], markup);

/** Text, as markup, inside the parts an element of `tag` holds text in. */
export const held = (tag: string, text: string): string => wrapped(WITHIN.get(tag) ?? [], text);
