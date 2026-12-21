// Builders of the type reader's plain facts, with neutral defaults, and a fake package, for the
// React front end's tests. Every name in them is invented.

import type { Described } from '../../../src/compile/domain/described.ts';
import type { PackageSource } from '../../../src/compile/domain/source.ts';
import type {
  ExportFacts,
  PropFacts,
  ReadTypes,
  TypeFacts,
} from '../../../src/compile/ports/types.ts';

export function typeFacts(partial: Partial<TypeFacts> = {}): TypeFacts {
  return {
    literals: [],
    kinds: [],
    returns: [],
    node: false,
    element: false,
    elementType: false,
    takesTag: false,
    generic: false,
    unknown: false,
    enumeration: false,
    named: '',
    family: '',
    takesEmpty: false,
    takesElement: false,
    elements: [],
    ...partial,
  };
}

/** An own, optional prop; `declaration` is unique to the name unless given. */
export function prop(name: string, partial: Partial<PropFacts> = {}): PropFacts {
  return {
    name,
    optional: true,
    type: typeFacts(),
    fromReact: false,
    declaredBy: [],
    declaration: `own:${name}`,
    doc: '',
    tags: [],
    ...partial,
  };
}

/** A component export of the module `fixture-ui`, with its own key and no props. */
export function exported(name: string, partial: Partial<ExportFacts> = {}): ExportFacts {
  return {
    name,
    module: 'fixture-ui',
    key: `key:${name}`,
    component: true,
    callable: true,
    constructs: false,
    base: false,
    pushes: [],
    context: false,
    signatures: [],
    members: [],
    doc: '',
    tags: [],
    valueType: '',
    makes: '',
    params: [],
    argument: null,
    rest: [],
    propsFamilies: [],
    ...partial,
  };
}

export const NPM_SOURCE: Described['source'] = {
  type: 'npm',
  package: 'fixture-ui',
  version: '1.0.0',
};

export const REPO_SOURCE: Described['source'] = { type: 'repo', path: 'src/ui' };

export function readOf(exports: ExportFacts[], missing: string[] = []): ReadTypes {
  return { exports, missing };
}

/**
 * A package from a map of path to text; `list` gives the names directly in a folder, folders too.
 * Paths are relative to the package folder; a path that starts with the package's own name (a repo
 * folder as a project path) reads the same files.
 */
export function fakeSource(
  name: string,
  version: string,
  files: Record<string, string>,
): PackageSource {
  const within = (path: string) =>
    path === name ? '' : path.startsWith(`${name}/`) ? path.slice(name.length + 1) : path;
  return {
    name,
    version,
    list(folder) {
      let base = within(folder);
      while (base.endsWith('/')) base = base.slice(0, -1);
      if (base === '.') base = '';
      const prefix = base === '' ? '' : `${base}/`;
      const names = new Set<string>();
      for (const path of Object.keys(files)) {
        if (path.startsWith(prefix)) names.add(path.slice(prefix.length).split('/')[0] ?? '');
      }
      return [...names].sort();
    },
    read: (path) => files[within(path)],
  };
}
