// Use case: `kitvas handoff target --root <path> --new`. A new project goes into a folder that is not
// there yet, holds no file at all (empty subfolders count as empty, so does the `.git` folder of a
// fresh clone) or holds only the starter files of a new repository: a README, a licence, `.gitignore`
// and `.gitattributes` at its root. Any other file, a dot file too, is a file. Nothing of the project
// is read (ADR 0097, changed in part by ADR 0152).

import type { ProjectSetup } from '../../../kit/index.ts';
import { KitvasError } from '../../../shared/index.ts';
import type { HandoffFiles } from '../../ports/handoff-files.ts';

const NAMES_SHOWN = 5;
const WALK_CAP = 50;
const STARTER = /^(readme|licen[cs]e|copying)(\.[^/]*)?$|^\.git(ignore|attributes)$/i;

export const isStarter = (name: string): boolean => STARTER.test(name);

export type NewFolderDeps = { files: HandoffFiles; project: ProjectSetup };
export type NewFolder = { state: 'new' | 'empty' | 'starter'; starter: string[] };

/**
 * `new`: nothing is at `root`. `empty`: a folder with no file (a `.git` folder is not looked into).
 * `starter`: only starter files, listed. Else `HANDOFF_NOT_EMPTY`, naming the other files.
 */
export function readNewFolder(deps: NewFolderDeps, root: string): NewFolder {
  const kind = deps.files.kindOf(root);
  if (kind === undefined) return { state: 'new', starter: [] };
  const names =
    kind === 'file'
      ? [root.split(/[\\/]/).pop() ?? root]
      : deps.project.walk('', { skip: ['.git'], cap: WALK_CAP });
  const other = names.filter((name) => kind === 'file' || !isStarter(name));
  if (other.length > 0) {
    throw new KitvasError('HANDOFF_NOT_EMPTY', {
      path: root,
      entries: other.slice(0, NAMES_SHOWN).join(', '),
    });
  }
  return { state: names.length > 0 ? 'starter' : 'empty', starter: names };
}
