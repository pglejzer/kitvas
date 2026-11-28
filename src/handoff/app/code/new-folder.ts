// Use case: `kitvas handoff target --root <path> --new`. A new project goes into a folder that is not
// there yet or holds no file at all (empty subfolders count as empty; a dot file is a file). Nothing
// of the project is read (ADR 0097).

import type { ProjectSetup } from '../../../kit/index.ts';
import { KitvasError } from '../../../shared/index.ts';
import type { HandoffFiles } from '../../ports/handoff-files.ts';

const NAMES_SHOWN = 5;

export type NewFolderDeps = { files: HandoffFiles; project: ProjectSetup };

/** `new`: nothing is at `root`. `empty`: a folder with no file. Else `HANDOFF_NOT_EMPTY`. */
export function readNewFolder(deps: NewFolderDeps, root: string): 'new' | 'empty' {
  const kind = deps.files.kindOf(root);
  if (kind === undefined) return 'new';
  const names =
    kind === 'file'
      ? [root.split(/[\\/]/).pop() ?? root]
      : deps.project.walk('', { skip: [], cap: NAMES_SHOWN });
  if (names.length > 0) {
    throw new KitvasError('HANDOFF_NOT_EMPTY', { path: root, entries: names.join(', ') });
  }
  return 'empty';
}
