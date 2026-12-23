// How each component of a `code` kit was compared (`verify.json`, `compared`). Pure.

import type { ComparedEntry, LookEntry, OriginalEntry } from './kit-verify.ts';

/** A component whose styles could not be drawn, or drawn only in part: it is read, not measured. */
export type Drawn = { component: string; why: 'notDrawn' | 'partial' };

/** The component of an example key, `Button.1`. */
export const componentOf = (key: string): string => key.slice(0, key.lastIndexOf('.'));

/**
 * `app` when one of its examples was scored against a picture from the app; else `package` when
 * every example compared with its original in numbers has the package's own drawing (`packaged`:
 * the example keys); else `code` when one was compared; else `read`, with the reason. An example
 * not compared gives no level, so it never raises one.
 */
export function comparedLevels(
  kit: { components: { name: string }[] },
  look: LookEntry[],
  originals: OriginalEntry[],
  drawn: Drawn[],
  packaged: ReadonlySet<string>,
): ComparedEntry[] {
  const scored = new Set(look.map((entry) => componentOf(entry.key)));
  const measured = new Set(originals.map((entry) => componentOf(entry.key)));
  const byCompiler = new Set(
    originals.filter((entry) => !packaged.has(entry.key)).map((entry) => componentOf(entry.key)),
  );
  return kit.components.map(({ name }): ComparedEntry => {
    if (scored.has(name)) return { component: name, level: 'app' };
    if (measured.has(name))
      return { component: name, level: byCompiler.has(name) ? 'code' : 'package' };
    return {
      component: name,
      level: 'read',
      why: drawn.find((entry) => entry.component === name)?.why ?? 'none',
    };
  });
}
