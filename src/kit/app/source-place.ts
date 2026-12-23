// Where a folder the person names as a kit's source lies: inside the folder kitvas runs in, or in
// another project, which the kit then names as its `root`.

import { dirname, parse, relative, resolve } from 'node:path';
import { KitvasError, pathInside, sameFolder } from '../../shared/index.ts';
import { PROJECT_PATH } from '../domain/contract.ts';
import type { ProjectSetup } from '../ports/project-files.ts';

export type SourcePlace = {
  /** The files of the project the folder lies in. */
  files: ProjectSetup;
  /** That project from the folder kitvas runs in; absent when it is that folder. */
  root?: string;
  /** The folder from the project's root: a project path. */
  path: string;
};

const invalid = (detail: string): KitvasError => new KitvasError('KIT_SOURCE_INVALID', { detail });

/** `path` from `dir`, forward slashes; the absolute path when it is on another Windows drive. */
const fromFolder = (dir: string, path: string): string => relative(dir, path).replaceAll('\\', '/');

/** `dir` and every folder above it, nearest first. */
function upFrom(dir: string): string[] {
  const above = dirname(dir);
  return above === dir ? [dir] : [dir, ...upFrom(above)];
}

/**
 * The project the folder `folder` (from `project`, or absolute) lies in. Outside `project` that is
 * the nearest folder with a package.json, else with a `.git`, else the one above the folder.
 * KIT_SOURCE_INVALID for a folder that is not there, is a whole project, or whose project would be
 * the home folder or the disk's root.
 */
export function sourcePlace(
  projectFiles: (project: string) => ProjectSetup,
  { project, home }: { project: string; home: string },
  folder: string,
): SourcePlace {
  const at = resolve(project, folder);
  const outside = pathInside(project, at) === undefined;
  const nearest = (name: string): string | undefined =>
    upFrom(at).find((dir) => projectFiles(dir).exists(name));
  const root = outside ? (nearest('package.json') ?? nearest('.git') ?? dirname(at)) : project;
  const path = fromFolder(root, at);
  const files = projectFiles(root);
  const noProject = `"${folder}" lies in no project of its own (that would be ${root}); give a folder inside a project with a package.json, such as ../design-system/src/components`;
  if (sameFolder(root, parse(root).root)) throw invalid(noProject);
  if (path === '') {
    throw invalid(
      `"${folder}" is a whole project; give the folder of its components, such as ${folder}/src/components`,
    );
  }
  if (!PROJECT_PATH.test(path)) {
    throw invalid(
      `"${folder}" cannot be a source: inside its project the path may hold no space, no special character and no node_modules`,
    );
  }
  if (!outside) return { files, path };
  if (!files.exists(path)) throw invalid(`"${folder}" does not exist`);
  // The home folder, or one above it, is no project; the home folder itself as a source ends here too.
  if (pathInside(root, resolve(home)) !== undefined) throw invalid(noProject);
  return { files, root: fromFolder(project, root), path };
}
