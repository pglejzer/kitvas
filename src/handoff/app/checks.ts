// What the checks of a version said, for a hand-off's answer.

import { readChecks } from '../../checks/index.ts';
import { type DraftStore, versionFolder } from '../../drafts/index.ts';
import type { HandoffChecks } from '../domain/checks.ts';

/** `none`, `stale`, `findings` or `clean`: the date of the shots against the date of the sources. */
export function checksOf(drafts: DraftStore, slug: string, version: number): HandoffChecks {
  const file = readChecks(drafts, slug, version);
  if (file === undefined) return { state: 'none', errors: 0, warnings: 0 };
  const base = versionFolder(version);
  const shots = drafts.modifiedAt(slug, `${base}/build/shots`);
  const source = drafts.modifiedAt(slug, `${base}/src`);
  const errors = file.summary.fix;
  const warnings = file.summary.review;
  if (shots === undefined || (source !== undefined && source > shots)) {
    return { state: 'stale', errors, warnings };
  }
  return { state: errors + warnings === 0 ? 'clean' : 'findings', errors, warnings };
}
