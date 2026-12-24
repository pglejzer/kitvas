// The variables of a project's own Sass files. The sheets are compiled for the files they load;
// each loaded file of the project then has Sass list its variables: computed, maps opened, private
// names left out. A file that cannot be compiled gives nothing.

import { basename, dirname, join, posix, resolve } from 'node:path';
import { type DeclaredResolve, readProjectResolve } from '../../shared/index.ts';
import { NOT_OWN } from '../domain/style-blocks.ts';
import type { ProjectStylesDeps } from '../ports/project-styles.ts';
import { sheetSources } from './project-styles.ts';

export type SassVariablesInput = {
  /** Absolute project folder. */
  project: string;
  /** Project paths of the sheets: style files and files with style blocks. */
  sheets: string[];
  /** The kit's `resolve`. */
  resolve: DeclaredResolve | undefined;
};

/** One leaf for each variable; of two with one name, the one of the file loaded first. */
export type SassVariables = (
  input: SassVariablesInput,
) => Promise<{ path: string[]; value: string }[]>;

/** The rule the variables are printed in: no sheet writes it, so its block is never theirs. */
const MARK = 'kitvas-variables';
const LEAF = /^ {2}--(.+?): (.*);$/gm;

/** A sheet to stand beside `file` that prints each of its variables as a custom property. */
const probeOf = (file: string): string => `@use "sass:meta";
@use ${JSON.stringify(basename(file))} as file;
@mixin leaves($name, $value) {
  @if meta.type-of($value) == "map" {
    @each $key, $one in $value { @include leaves("#{$name}-#{$key}", $one); }
  } @else if $value { --#{$name}: #{meta.inspect($value)}; }
}
${MARK} { @each $name, $value in meta.module-variables("file") { @include leaves($name, $value); } }
`;

export function createSassVariables(deps: ProjectStylesDeps): SassVariables {
  return async ({ project, sheets, resolve: declared }) => {
    const root = project.split('\\').join('/');
    const lookup = deps.lookup(root, readProjectResolve(root, declared));

    const loaded = new Set<string>();
    for (const sheet of sheets) {
      const absolute = posix.join(root, sheet);
      const text = deps.read(absolute);
      if (text === undefined) continue;
      for (const source of sheetSources(sheet, text)) {
        if (source.syntax === undefined) continue;
        try {
          const result = await deps.compile(source.text, absolute, source.syntax, lookup);
          for (const file of result.loaded) {
            // A sheet itself is among what it loads: only another sheet's load counts.
            if (resolve(file) === resolve(absolute) || NOT_OWN.test(file)) continue;
            if (/\.s[ac]ss$/i.test(file)) loaded.add(resolve(file));
          }
        } catch {
          // What the sheet would load stays unknown.
        }
      }
    }

    const variables = new Map<string, string>();
    for (const file of loaded) {
      try {
        // Without the lines the build puts before a sheet: they would not be the file's own.
        const { css } = await deps.compile(probeOf(file), join(dirname(file), MARK), 'scss', {
          paths: lookup.paths,
          loadPaths: lookup.loadPaths,
        });
        // What the file itself prints comes before; with no variable there is no block.
        const at = css.lastIndexOf(`${MARK} {`);
        if (at === -1) continue;
        for (const [, name = '', value = ''] of css.slice(at).matchAll(LEAF)) {
          if (!variables.has(name)) variables.set(name, value);
        }
      } catch {
        // A file that does not compile alone gives nothing.
      }
    }
    return [...variables].map(([name, value]) => ({ path: [name], value }));
  };
}
