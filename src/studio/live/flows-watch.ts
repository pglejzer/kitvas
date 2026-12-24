// The flows' eyes (flows design, "Linking in the editor"): a change of a draft's `links.json` or
// of `.kitvas/flows.json`, made by `kitvas link`, `kitvas flow` or another tab, becomes a `flows`
// event, so an open editor, player and start page look again. The watch is over `.kitvas/`.

import { isSlug, LINKS_FILE } from '../../drafts/index.ts';
import { FLOWS_FILE } from '../../shared/index.ts';
import type { WatchPort } from './watcher.ts';

export type FlowsChange = { slug: string | null };

/**
 * What a reported path (relative to `.kitvas/`, either slash) means: `drafts/<slug>/links.json` is
 * that draft's links, `flows.json` is the flows; anything else, a temporary file included, is
 * `undefined`.
 */
export function flowsChangeOf(reported: string): FlowsChange | undefined {
  const parts = reported.split(/[\\/]+/).filter((part) => part !== '' && part !== '.');
  if (parts.length === 1 && parts[0] === FLOWS_FILE) return { slug: null };
  const [folder, slug, file] = parts;
  if (parts.length !== 3 || folder !== 'drafts' || file !== LINKS_FILE) return undefined;
  return slug !== undefined && isSlug(slug) ? { slug } : undefined;
}

export function watchFlows(
  watch: WatchPort,
  publish: (change: FlowsChange) => void,
): { close(): void } {
  // A watch that breaks starts again by itself (`fsWatchPort`); a missed change shows on a reload.
  return watch(
    (path) => {
      const change = path === undefined ? undefined : flowsChangeOf(path);
      if (change !== undefined) publish(change);
    },
    () => undefined,
  );
}
