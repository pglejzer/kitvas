// The kit's CSS with its swapped colours as variables, the old colour behind each one: the order and
// the weight of the design system's rules stay as they were. Pure.

import { type CssColor, cssColors } from './css-colors.ts';
import { type ColorSwap, swapVar, type ThemeSwaps } from './swaps.ts';

/** Whether `selector` names the class `at` (`.toggle__knob`), as a whole name. */
const names = (selector: string, at: string): boolean =>
  new RegExp(`(?<!\\\\)\\${at}(?![\\w\\\\-])`).test(selector);

/** The swap of a colour: the one of a class its rule names, else the plain one. */
export function swapOf(found: CssColor, swaps: readonly ColorSwap[]): ColorSwap | undefined {
  const same = swaps.filter((swap) => swap.color === found.color && swap.role === found.role);
  return (
    same.find((swap) => swap.at !== undefined && names(found.selector, swap.at)) ??
    same.find((swap) => swap.at === undefined)
  );
}

/** `css` with each colour a theme swaps as `var(<its variable>, <the colour>)`. */
export function swapColors(css: string, swaps: ThemeSwaps): string {
  const all = Object.values(swaps).flat();
  if (all.length === 0) return css;
  const parts: string[] = [];
  let from = 0;
  for (const found of cssColors(css)) {
    const swap = swapOf(found, all);
    if (swap === undefined) continue;
    parts.push(css.slice(from, found.start), `var(${swapVar(swap)}, ${found.literal})`);
    from = found.end;
  }
  return [...parts, css.slice(from)].join('');
}
