// The functions a module of a compiled package declares at its top level: those that throw, and
// those that write an element's display (`../read-package.ts` keeps them with each class).

import { balancedAt, pattern } from '../members.ts';

/**
 * The functions a module declares at its top level that throw: one whose body holds a `throw`, and
 * one that calls such a function, however far.
 */
export function throwersOf(text: string): string[] {
  const bodies = new Map<string, string>();
  for (const found of text.matchAll(/^function ([\w$]+)\([^)]*\) \{/gm)) {
    const [head, name = ''] = found;
    bodies.set(name, balancedAt(text, (found.index ?? 0) + head.length - 1));
  }
  const throwing = new Set(
    [...bodies].flatMap(([name, body]) => (/\bthrow\b/.test(body) ? [name] : [])),
  );
  for (let grown = true; grown; ) {
    grown = false;
    for (const [name, body] of bodies) {
      if (throwing.has(name)) continue;
      const calls = [...throwing].some((one) =>
        new RegExp(`(?<![\\w$.])${pattern(one)}\\(`).test(body),
      );
      if (calls) {
        throwing.add(name);
        grown = true;
      }
    }
  }
  return [...throwing];
}

/** A write of an element's display. */
export const WRITES_DISPLAY = /\.style\.display\s*=|\.style\.setProperty\(\s*['"]display['"]/;

/** The functions a module declares at its top level whose body writes an element's display. */
export function displayWritersOf(text: string): string[] {
  return [...text.matchAll(/^function ([\w$]+)\([^)]*\) \{/gm)].flatMap((found) => {
    const [head, name = ''] = found;
    return WRITES_DISPLAY.test(balancedAt(text, (found.index ?? 0) + head.length - 1))
      ? [name]
      : [];
  });
}
