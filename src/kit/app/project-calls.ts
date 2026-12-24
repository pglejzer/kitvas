// Use case: the calls the project's own code makes, read from the source files under its `src/`
// folder, to be made again: of a package's provider functions for the run of the package, of `use`
// for a package's kit, and of all its application is given for a kit of its own components.

import type { AppUse } from '../../compile/index.ts';
import { applicationUses, appUses } from '../domain/calls/app-calls.ts';
import { providerCalls } from '../domain/calls/provider-calls.ts';
import type { ProviderCall } from '../ports/package-reference.ts';
import type { ProjectSetup } from '../ports/project-files.ts';

/** What the reading asks of the project's files. */
export type SourceFiles = Pick<ProjectSetup, 'walk' | 'readBytes' | 'packageVersion'>;

const FOLDER = 'src';
/** A script or a module; a file of types and a test hold no call the application makes. */
const SOURCE = /\.m?[jt]s$/;
const NOT_SOURCE = /\.d\.m?ts$|\.(?:spec|test)\.[^.]+$/;
const FILES_MAX = 20_000;

/** The project's source files, each by its path from where the way `project` to the project starts. */
function sourcesOf(files: SourceFiles, project: string): { path: string; text: string }[] {
  const root = `${project.replaceAll('\\', '/')}/${FOLDER}`;
  const decoder = new TextDecoder();
  return files
    .walk(FOLDER, { skip: ['node_modules', '.*'], cap: FILES_MAX })
    .filter((path) => SOURCE.test(path) && !NOT_SOURCE.test(path))
    .flatMap((path) => {
      const bytes = files.readBytes(`${FOLDER}/${path}`);
      return bytes === undefined ? [] : [{ path: `${root}/${path}`, text: decoder.decode(bytes) }];
    });
}

/**
 * The project's calls of the provider functions of `pkg`: of each function, the call in the first
 * source file by path that makes one. `project` is the project's absolute folder.
 */
export function projectProviderCalls(
  files: SourceFiles,
  project: string,
  pkg: string,
): ProviderCall[] {
  return providerCalls(sourcesOf(files, project), pkg);
}

/**
 * What the project's own code gives its application from `pkg` with `use`. `project` is the way to
 * the project's folder from the file that makes the calls again.
 */
export function projectAppUses(disk: SourceFiles, project: string, pkg: string): AppUse[] {
  return appUses(sourcesOf(disk, project), pkg);
}

/**
 * All the project's application is given, in the first source file by path that calls `createApp`,
 * each as something `use` takes. `project` as `projectAppUses` takes it.
 */
export function folderAppUses(files: SourceFiles, project: string): AppUse[] {
  return applicationUses(sourcesOf(files, project));
}
