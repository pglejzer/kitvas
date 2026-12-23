// The order of a flow's screens, worked out without a browser (flows design, "Flows"): from the
// start, breadth first over the links; within a draft, its links in the order of their elements in
// the source (layout section order, then the element's place in `build/json/ids.json`), then the
// addresses its pages link to. The screens of routes nothing led to follow, in the table's order. A
// link counts in every state of its draft. Each (draft, state) appears once, where it is first
// reached.

import { type Flow, type LinkTarget, matchRoute, z } from '../../../shared/index.ts';
import { latestVersion } from '../../domain/draft.ts';
import { parseLayout } from '../../domain/layout.ts';
import { pascalCase, versionFolder } from '../../domain/names.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { loadDraft } from '../load-draft.ts';
import { versionInfo } from '../version-info.ts';
import { builtIds } from '../view.ts';
import { pageAddresses } from './addresses.ts';
import {
  type LinkProblem,
  linkProblem,
  type TargetProblem,
  targetProblem,
} from './link-problems.ts';
import { type LinkNow, linksNow } from './links.ts';

export type Stop = { draft: string; state: string };
export type BrokenLink = { draft: string; element: string; to: LinkTarget; problem: LinkProblem };
/** A route whose screen is gone. */
export type GoneRoute = { path: string; to: LinkTarget; problem: TargetProblem };
/** `start`: what is wrong with the place the flow starts at, `null` when nothing. */
export type FlowWalk = {
  screens: Stop[];
  broken: BrokenLink[];
  gone: GoneRoute[];
  start: TargetProblem | null;
};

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

export function walkFlow(drafts: DraftStore, flow: Pick<Flow, 'start' | 'routes'>): FlowWalk {
  const gone: GoneRoute[] = [];
  const open = flow.routes.filter((route) => {
    const problem = targetProblem(drafts, route.to);
    if (problem !== null) gone.push({ ...route, problem });
    return problem === null;
  });
  const wrong = targetProblem(drafts, flow.start);
  if (wrong !== null) return { screens: [], broken: [], gone, start: wrong };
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
  // The list grows while it is read: a screen reached is read after the ones before it.
  const read = (): void => {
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
      for (const address of pageAddresses(drafts, draft, latest)) {
        const route = matchRoute(open, address);
        if (route !== null) reach(route.to);
      }
    }
  };
  reach(flow.start);
  read();
  for (const route of open) reach(route.to);
  read();
  return { screens, broken, gone, start: null };
}

/** How many parts of a walk are broken: its links, its routes, and the start when that is. */
export const brokenCount = (walk: Pick<FlowWalk, 'broken' | 'gone' | 'start'>): number =>
  walk.broken.length + walk.gone.length + (walk.start === null ? 0 : 1);

/** The drafts a flow holds: those its walk reaches, its start and the screens of its routes. */
export const flowSlugs = (flow: Flow, walk: Pick<FlowWalk, 'screens'>): string[] => [
  ...new Set([
    ...walk.screens.map((stop) => stop.draft),
    flow.start.draft,
    ...flow.routes.map((route) => route.to.draft),
  ]),
];

/** A flow with its drafts, the number of its screens and of its broken parts. */
export function flowSummary(
  drafts: DraftStore,
  flow: Flow,
): Flow & { screens: number; broken: number; drafts: string[] } {
  const walk = walkFlow(drafts, flow);
  return {
    ...flow,
    screens: walk.screens.length,
    broken: brokenCount(walk),
    drafts: flowSlugs(flow, walk),
  };
}
