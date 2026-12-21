// The compiler as the kit module sees it (ADR 0112): an installed package of the project in, its
// components as kit files out, each view checked, and those that do not parse left out.

import type { Described, Drawn } from '../../compile/index.ts';
import type { DeclaredResolve } from '../../shared/index.ts';
import type { KitCompiled } from '../domain/compiled-entry.ts';

export interface KitCompiler {
  /**
   * Compiles an installed package of the project; undefined when no front end reads it. `values`
   * gives the text of the kit's `components/<name>.values.json`, when it has one; `drawn` what the
   * package drew of each example (its index from 0), for a compile after a run.
   */
  compile(
    project: string,
    pkg: string,
    values: (name: string) => string | undefined,
    drawn?: (component: string, index: number) => Drawn | undefined,
  ): Promise<KitCompiled | undefined>;

  /**
   * Describes the components of an installed package or of a folder of the project from their
   * types; undefined when no front end reads the source. `neighbours`: the names of the installed
   * packages that may give an `npm` source the style sheet its own sheets lack. `workspace`: the
   * folder that takes the reader's files, `project` itself or another; `project` is only read.
   */
  describe(
    project: string,
    source: { type: 'npm'; package: string } | { type: 'repo'; path: string },
    resolve: DeclaredResolve | undefined,
    neighbours: string[],
    workspace: string,
  ): Promise<Described | undefined>;
}
