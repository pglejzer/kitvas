// The structural engine (`apply-structure.ts`) inside a request: its answer as the request's own,
// and its change kept in the request's texts with the kit import made to follow use (spec 4b,
// decisions 3 and 8; plan 14, task B3).

import {
  applyStructure,
  type Located,
  type Stood,
  type TreeOp,
} from '../../domain/structure/apply-structure.ts';
import type { OffsetMap } from '../../domain/types.ts';
import { commit, compose, type Stop, same, syncImports, type Work } from '../request-state.ts';

/** `stood`: where a removal's element stood (plan 31). */
export type Applied = { text: string; moved: OffsetMap; created: number[]; stood?: Stood };
/** The anchor's text made ready for a child, and where its offsets went on the way. */
export type Ready = { text: string; moved: OffsetMap };

export function engine(
  file: string,
  text: string,
  at: Located,
  op: TreeOp,
  work: Work,
): Applied | Stop {
  const result = applyStructure(text, at, op, work.options);
  if ('conflict' in result) return { conflict: 'changed', file };
  if ('refused' in result) return { refused: result.refused };
  return result;
}

/** Keeps an engine's change of `file`; `before`: the opening of a self-closing anchor. */
export function keep(
  work: Work,
  file: string,
  index: number,
  applied: Applied,
  created: boolean,
  before: OffsetMap = same,
): void {
  commit(work, file, index, applied.text, compose(before, applied.moved));
  if (created) for (const at of applied.created) work.created.push({ file, at });
  syncImports(work, file, index);
}
