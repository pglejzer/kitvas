// The React front end's use case: a source and the type reader to a description of its components,
// or undefined when the source is not a React source.

import type { Described } from '../domain/described.ts';
import { describeReact } from '../domain/front/react/describe.ts';
import { reactModules, rootStyles } from '../domain/front/react/modules.ts';
import type { PackageSource } from '../domain/source.ts';
import type { TypeReader } from '../ports/types.ts';

export async function describeSource(input: {
  source: PackageSource;
  kind: 'npm' | 'repo';
  read: TypeReader;
}): Promise<Described | undefined> {
  const { source, kind } = input;
  const modules = reactModules(source, kind);
  if (modules === undefined) return undefined;
  const { exports, missing } = await input.read({ kind, modules });
  const origin: Described['source'] =
    kind === 'npm'
      ? { type: 'npm', package: source.name, version: source.version }
      : { type: 'repo', path: source.name };
  return {
    ...describeReact({ exports, missing }, origin),
    styles: rootStyles(source),
    missing,
  };
}
