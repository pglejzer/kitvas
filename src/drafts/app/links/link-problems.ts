// Why a link is broken (flows design, "Broken links"): worked out on each read, never stored.

import { KitvasError, type LinkTarget } from '../../../shared/index.ts';
import { latestVersion } from '../../domain/draft.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { loadDraft } from '../load-draft.ts';
import { versionInfo } from '../version-info.ts';
import type { LinkNow } from './links.ts';

export type TargetProblem = 'draft' | 'state';
export type LinkProblem = 'element' | TargetProblem;

/**
 * What is wrong with a place a link or a flow leads to: `draft` when it does not exist (or is in
 * the trash) or is a craft draft, `state` when the draft has no such state.
 */
export function targetProblem(drafts: DraftStore, to: LinkTarget): TargetProblem | null {
  let draft: ReturnType<typeof loadDraft>;
  try {
    draft = loadDraft(drafts, to.draft);
  } catch (error) {
    if (error instanceof KitvasError) return 'draft';
    throw error;
  }
  if (draft.kind === 'craft') return 'draft';
  if (to.state === undefined) return null;
  const { states } = versionInfo(drafts, to.draft, latestVersion(draft)).states;
  return states.some((state) => state.id === to.state) ? null : 'state';
}

/** `built`: the element ids of the draft's latest build, `null` when it has none (not broken then). */
export function linkProblem(
  drafts: DraftStore,
  link: LinkNow,
  built: Set<string> | null,
): LinkProblem | null {
  if (link.current === null || (built !== null && !built.has(link.current))) return 'element';
  return targetProblem(drafts, link.to);
}
