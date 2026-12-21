// The React front end's use case: a source and the type reader to a description of its components,
// or undefined when the source is not a React source.

import type { Described } from '../domain/described.ts';
import { describeReact } from '../domain/front/react/describe.ts';
import { reactModules, rootStyles } from '../domain/front/react/modules.ts';
import { themeSheet, unsetLeft } from '../domain/front/react/theme-sheet.ts';
import type { PackageSource } from '../domain/source.ts';
import type { TypeReader } from '../ports/types.ts';

/**
 * `neighbours`: the installed packages beside the source. An `npm` source that declares no sheet of
 * its own takes the declared sheet of one of them that sets the custom properties its own sheets
 * read and leave unset.
 */
export async function describeSource(input: {
  source: PackageSource;
  kind: 'npm' | 'repo';
  read: TypeReader;
  neighbours: PackageSource[];
}): Promise<Described | undefined> {
  const { source, kind, neighbours } = input;
  const modules = reactModules(source, kind);
  if (modules === undefined) return undefined;
  const { exports, missing } = await input.read({ kind, modules });
  const origin: Described['source'] =
    kind === 'npm'
      ? { type: 'npm', package: source.name, version: source.version }
      : { type: 'repo', path: source.name };
  const own = rootStyles(source);
  const taken = kind === 'npm' && own.length === 0 ? themeSheet(source, neighbours) : [];
  return {
    ...describeReact({ exports, missing }, origin),
    styles: [...own, ...taken],
    unset: kind === 'npm' ? unsetLeft(source, neighbours, taken) : 0,
    missing,
  };
}
