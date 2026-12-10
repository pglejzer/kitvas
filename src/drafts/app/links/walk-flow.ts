// The order of a flow's screens, worked out without a browser (flows design, "Flows"): from the
// start, breadth first over the links; within a draft, its links in the order of their elements in
// the source (layout section order, then the element's place in `build/json/ids.json`). A link counts
// in every state of its draft. Each (draft, state) appears once, where it is first reached.

import { type Flow, type LinkTarget, z } from '../../../shared/index.ts';
import { latestVersion } from '../../domain/draft.ts';
import { parseLayout } from '../../domain/layout.ts';
import { pascalCase, versionFolder } from '../../domain/names.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { loadDraft } from '../load-draft.ts';
import { versionInfo } from '../version-info.ts';
import { builtIds } from '../view.ts';
import {
  type LinkProblem,
  linkProblem,
  type TargetProblem,
  targetProblem,
} from './link-problems.ts';
import { type LinkNow, linksNow } from './links.ts';

export type Stop = { draft: string; state: string };
export type BrokenLink = { draft: string; element: string; to: LinkTarget; problem: LinkProblem };
/** `start`: what is wrong with the place the flow starts at, `null` when nothing. */
export type FlowWalk = { screens: Stop[]; broken: BrokenLink[]; start: TargetProblem | null };

const IdsSchema = z.object({
  ids: z.record(z.string(), z.object({ line: z.number(), column: z.number() })),
});

const LAST = Number.MAX_SAFE_INTEGER;

/** Where each element of a version's build is written. */
function places(drafts: DraftStore, slug: string, version: number) {
  try {
    const parsed = IdsSchema.safeParse(
      drafts.readJson(slug, `${versionFolder(version)}/build/json/ids.json`),
    );
    if (parsed.success) return new Map(Object.entries(parsed.data.ids));
  } catch {
    // Not JSON: the build is unread, the links keep the order they were made in.
  }
  return new Map<string, { line: number; column: number }>();
}

/** A draft's links in the order of their elements: section order, then line, then column. */
function orderedLinks(drafts: DraftStore, slug: string, latest: number): LinkNow[] {
  const layout = parseLayout(drafts.readText(slug, `${versionFolder(latest)}/md/layout.md`) ?? '');
  const sections = new Map(
    layout.sections.map((one, at) => [`sections/${pascalCase(one.id)}`, at]),
  );
  const at = places(drafts, slug, latest);
  const rank = (link: LinkNow): [number, number, number] => {
    const id = link.current ?? link.element;
    const place = at.get(id);
    return [
      sections.get(id.slice(0, id.indexOf(':'))) ?? LAST,
      place?.line ?? LAST,
      place?.column ?? LAST,
    ];
  };
  return linksNow(drafts, slug, latest).sort((one, other) => {
    const [a, b] = [rank(one), rank(other)];
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  });
}

const latestOf = (drafts: DraftStore, slug: string): number =>
  latestVersion(loadDraft(drafts, slug));

export function walkFlow(drafts: DraftStore, start: LinkTarget): FlowWalk {
  const wrong = targetProblem(drafts, start);
  if (wrong !== null) return { screens: [], broken: [], start: wrong };
  const screens: Stop[] = [];
  const broken: BrokenLink[] = [];
  const expanded = new Set<string>();
  const reach = (to: LinkTarget): void => {
    const state =
      to.state ?? versionInfo(drafts, to.draft, latestOf(drafts, to.draft)).states.default;
    if (!screens.some((stop) => stop.draft === to.draft && stop.state === state)) {
      screens.push({ draft: to.draft, state });
    }
  };
  reach(start);
  // The list grows while it is read: a screen reached is read after the ones before it.
  for (const { draft } of screens) {
    if (expanded.has(draft)) continue;
    expanded.add(draft);
    const latest = latestOf(drafts, draft);
    const built = builtIds(drafts, draft, latest);
    for (const link of orderedLinks(drafts, draft, latest)) {
      const problem = linkProblem(drafts, link, built);
      if (problem === null) reach(link.to);
      else {
        broken.push({ draft, element: link.current ?? link.element, to: link.to, problem });
      }
    }
  }
  return { screens, broken, start: null };
}

/** How many parts of a walk are broken: its broken links, and the start when that is broken. */
export const brokenCount = (walk: Pick<FlowWalk, 'broken' | 'start'>): number =>
  walk.broken.length + (walk.start === null ? 0 : 1);

/** A flow with the number of its screens and of its broken parts. */
export function flowSummary(
  drafts: DraftStore,
  flow: Flow,
): Flow & { screens: number; broken: number } {
  const walk = walkFlow(drafts, flow.start);
  return { ...flow, screens: walk.screens.length, broken: brokenCount(walk) };
}
