// The theme a package's drawn pages hold: which of the custom properties on their roots are the
// system's, for every component, and not one component's own. Pure.

import type { ThemeProperty } from './theme-sheet.ts';
import { typedValue } from './value-types.ts';

/**
 * The start of a property named after one of `components`, alone or behind one word
 * (`--button-padding`, `--acme-button-padding`), whichever way the name is split into words.
 */
function ownStart(components: string[]): RegExp {
  const words = components.map((name) => name.replace(/(?!^)(?=[A-Z])/g, () => '-?'));
  return new RegExp(`^--(?:[a-z0-9]+-)??(?:${words.join('|')})-`, 'i');
}

/**
 * The theme's properties among those the roots of `pages` hold, one list a page, in the order met,
 * each with the value it was first met with. Left out: a property on at most half of the pages (a
 * sheet written for the component drawn there), and a component's own ones: named after one of
 * `components`, where the properties of that name hold values of more than one type (a padding, a
 * colour, a radius). Of one type they are a scale or a colour of the theme that shares a
 * component's name (`--text-sm`, `--card-ink`).
 */
export function drawnProperties(pages: ThemeProperty[][], components: string[]): ThemeProperty[] {
  const met = new Map<string, { property: ThemeProperty; pages: number }>();
  for (const property of pages.flat()) {
    const one = met.get(property.name) ?? { property, pages: 0 };
    one.pages += 1;
    met.set(property.name, one);
  }
  const shared = [...met.values()]
    .filter((one) => one.pages * 2 > pages.length)
    .map((one) => one.property);
  const start = ownStart(components);
  const types = new Map<string, Set<string>>();
  for (const { name, value } of shared) {
    const own = start.exec(name)?.[0];
    const type = typedValue(name, value)?.type;
    if (own !== undefined && type !== undefined) {
      types.set(own, (types.get(own) ?? new Set<string>()).add(type));
    }
  }
  return shared.filter(({ name }) => (types.get(start.exec(name)?.[0] ?? '')?.size ?? 0) <= 1);
}
