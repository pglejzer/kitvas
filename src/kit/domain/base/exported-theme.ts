// The theme a package keeps in an object of its code: which of the objects it exports is the one its
// drawn examples paint with. The Sass variables of a project folder's kit are one such object. Pure.

import { colorKey } from '../colors/css-colors.ts';
import { cssVarName } from '../css-vars.ts';
import type { ThemeProperty } from './theme-sheet.ts';

/** A plain object a package exports: its leaves that are strings, each with its path. */
export type ExportedObject = { path: string[]; value: string }[];

/** Black, white and what is fully transparent: any page paints them. */
const PLAIN = /^#(?:000000|ffffff|.{6}00)$/;

/**
 * The leaves of the theme in use among `objects`, each named by its path in kebab case: the object
 * that holds the most of the distinct colours in `painted`, of two that share the count the one with
 * fewer leaves. None when no object holds two of them.
 */
export function exportedTheme(objects: ExportedObject[], painted: string[]): ThemeProperty[] {
  const paints = new Set(painted.map(colorKey).filter((key) => !PLAIN.test(key ?? '')));
  paints.delete(undefined);
  let theme: ExportedObject = [];
  let most = 1;
  for (const object of objects) {
    const keys = new Set(object.map(({ value }) => colorKey(value)));
    const shared = [...keys].filter((key) => paints.has(key)).length;
    if (shared > most || (shared === most && object.length < theme.length)) {
      theme = object;
      most = shared;
    }
  }
  return theme.map(({ path, value }) => ({
    name: cssVarName(path).replace('--kit-', () => '--'),
    value,
  }));
}
