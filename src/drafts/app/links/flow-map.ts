// The map of a flow, worked out on each read and never stored: its screens with their addresses,
// what leads where (by an element's link or by an address in a page), the addresses with no screen
// and the screens nothing leads to.

import { type Flow, matchRoute } from '../../../shared/index.ts';
import { latestVersion } from '../../domain/draft.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { loadDraft } from '../load-draft.ts';
import { builtIds } from '../view.ts';
import { pageAddresses } from './addresses.ts';
import { linkProblem, type TargetProblem, targetProblem } from './link-problems.ts';
import { linksNow } from './links.ts';
import { flowSlugs, walkFlow } from './walk-flow.ts';

export type FlowMap = {
  screens: {
    draft: string;
    title: string;
    paths: { path: string; state: string | null }[];
    problem: TargetProblem | null;
  }[];
  /** `at`: the element id or the address. */
  leads: { from: string; to: string; by: 'link' | 'address'; at: string }[];
  /** The addresses the pages link to that have no screen. */
  missing: { path: string; from: string[] }[];
  /** The screens nothing leads to, the start left out. */
  unreached: string[];
};

export function flowMap(drafts: DraftStore, flow: Flow): FlowMap {
  const targets = [flow.start, ...flow.routes.map((route) => route.to)];
  const screens: FlowMap['screens'] = flowSlugs(flow, walkFlow(drafts, flow)).map((draft) => {
    let problem = targetProblem(drafts, { draft });
    if (
      problem === null &&
      targets.some((to) => to.draft === draft && targetProblem(drafts, to) !== null)
    ) {
      problem = 'state';
    }
    return {
      draft,
      title: problem === 'draft' ? draft : loadDraft(drafts, draft).title,
      paths: flow.routes
        .filter((route) => route.to.draft === draft)
        .map((route) => ({ path: route.path, state: route.to.state ?? null })),
      problem,
    };
  });

  const leads: FlowMap['leads'] = [];
  const missing = new Map<string, string[]>();
  for (const { draft, problem } of screens) {
    if (problem === 'draft') continue;
    const latest = latestVersion(loadDraft(drafts, draft));
    const built = builtIds(drafts, draft, latest);
    for (const link of linksNow(drafts, draft, latest)) {
      if (linkProblem(drafts, link, built) !== null) continue;
      leads.push({ from: draft, to: link.to.draft, by: 'link', at: link.current ?? link.element });
    }
    for (const address of pageAddresses(drafts, draft, latest)) {
      const route = matchRoute(flow.routes, address);
      if (route === null) missing.set(address, [...(missing.get(address) ?? []), draft]);
      else leads.push({ from: draft, to: route.to.draft, by: 'address', at: address });
    }
  }
  return {
    screens,
    leads,
    missing: [...missing].map(([path, from]) => ({ path, from })),
    unreached: screens
      .map((screen) => screen.draft)
      .filter(
        (draft) =>
          draft !== flow.start.draft &&
          !leads.some((lead) => lead.to === draft && lead.from !== draft),
      ),
  };
}
