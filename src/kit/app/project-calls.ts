// Use case: the calls the project's own code makes of the provider functions a package exports,
// read from the source files under its `src/` folder, for the run of the package to make again.

import { providerCalls } from '../domain/provider-calls.ts';
import type { ProviderCall } from '../ports/package-reference.ts';
import type { ProjectSetup } from '../ports/project-files.ts';

/** What the reading asks of the project's files. */
export type SourceFiles = Pick<ProjectSetup, 'walk' | 'readBytes' | 'packageVersion'>;

const FOLDER = 'src';
/** A script or a module; a file of types and a test hold no call the application makes. */
const SOURCE = /\.m?[jt]s$/;
const NOT_SOURCE = /\.d\.m?ts$|\.(?:spec|test)\.[^.]+$/;
const FILES_MAX = 20_000;

/**
 * The project's calls of the provider functions of `pkg`: of each function, the call in the first
 * source file by path that makes one. `project` is the project's absolute folder.
 */
export function projectProviderCalls(
  files: SourceFiles,
  project: string,
  pkg: string,
): ProviderCall[] {
  const root = `${project.replaceAll('\\', '/')}/${FOLDER}`;
  const decoder = new TextDecoder();
  const sources = files
    .walk(FOLDER, { skip: ['node_modules', '.*'], cap: FILES_MAX })
    .filter((path) => SOURCE.test(path) && !NOT_SOURCE.test(path))
    .flatMap((path) => {
      const bytes = files.readBytes(`${FOLDER}/${path}`);
      return bytes === undefined ? [] : [{ path: `${root}/${path}`, text: decoder.decode(bytes) }];
    });
  return providerCalls(sources, pkg);
}
