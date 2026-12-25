// Use case: the calls the project's own code makes, read from the source files under its `src/`
// folder, to be made again: of a package's provider functions for the run of the package, of `use`
// for a package's kit, and of all its application is given for a kit of its own components.

import type { AppUse } from '../../compile/index.ts';
import { applicationOf, appUses } from '../domain/calls/app-calls.ts';
import { providerCalls } from '../domain/calls/provider-calls.ts';
import type { ProviderCall } from '../ports/package-reference.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import { nuxtApplication } from './vue/nuxt-application.ts';

/** What the reading asks of the project's files. */
export type SourceFiles = Pick<ProjectSetup, 'walk' | 'readBytes' | 'packageVersion'>;

const FOLDER = 'src';
/** A script or a module; a file of types and a test hold no call the application makes. */
const SOURCE = /\.m?[jt]s$/;
const NOT_SOURCE = /\.d\.m?ts$|\.(?:spec|test)\.[^.]+$/;
const FILES_MAX = 20_000;
/** A `<style>` tag of a `.vue` file that holds for the whole page. */
const GLOBAL_STYLE = /<style\b(?![^>]*\s(?:scoped|module)\b)[^>]*>/;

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
 * All the project's application is given, by Nuxt or in the first source file by path that calls
 * `createApp`, each as something `use` takes, and in `sheets` the file of its root component when
 * that file has a sheet that dresses every page. `project` as `projectAppUses` takes it, `aliased`
 * as `applicationOf` does.
 */
export function folderApplication(
  files: SourceFiles,
  project: string,
  aliased: (specifier: string) => string[],
): { uses: AppUse[]; sheets: string | undefined } {
  const { uses, roots } =
    nuxtApplication(files, project) ?? applicationOf(sourcesOf(files, project), aliased);
  const sheets = roots.find((root) => {
    // A root outside the project has no bytes here.
    const bytes = files.readBytes(root.slice(project.replaceAll('\\', '/').length + 1));
    return bytes !== undefined && GLOBAL_STYLE.test(new TextDecoder().decode(bytes));
  });
  return { uses, sheets };
}
