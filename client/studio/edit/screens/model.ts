// What the Screens pane shows and sends, worked out without the page: the flow shown first, the
// rows of its screens, what a screen leads to, what can still be added, and the body of each
// change of an address.

import type { LinkTarget } from '../../../../src/shared/values/flows.ts';
import type {
  DraftLinks,
  FlowDetail,
  FlowList,
} from '../../../../src/studio/api/flows/flow-schemas.ts';

export type Flow = FlowList['flows'][number];
export type Screen = FlowDetail['map']['screens'][number];
export type Target = DraftLinks['targets'][number];
export type Address = Screen['paths'][number];

/** The body of `POST /api/v1/flows/{id}/routes`; `was`: the address before. */
export type RouteChange = { path: string; to: LinkTarget | null; was?: string };

/** The flow picked here, else the first that holds the open draft, else the first. */
export function shownFlow(
  flows: readonly Flow[],
  slug: string,
  picked: string | null,
): Flow | undefined {
  return (
    flows.find((flow) => flow.id === picked) ??
    flows.find((flow) => flow.drafts.includes(slug)) ??
    flows[0]
  );
}

export function playHref(flow: Pick<Flow, 'id' | 'start'>): string {
  const { draft, state } = flow.start;
  const query = new URLSearchParams(state === undefined ? {} : { state });
  query.set('flow', flow.id);
  return `/play/${draft}?${query.toString()}`;
}

export const draftHref = (slug: string): string => `/drafts/${slug}`;

export type ScreenRow = Screen & {
  href: string;
  /** The draft the page shows. */
  current: boolean;
  start: boolean;
  unreached: boolean;
};

export function screenRows({ flow, map }: FlowDetail, slug: string): ScreenRow[] {
  return map.screens.map((screen) => ({
    ...screen,
    href: draftHref(screen.draft),
    current: screen.draft === slug,
    start: screen.draft === flow.start.draft,
    unreached: map.unreached.includes(screen.draft),
  }));
}

export type Lead = { draft: string; title: string; address: string | null };

/** What the screen `from` leads to besides itself, each once; `address` when it goes by one. */
export function leadsFrom({ map }: FlowDetail, from: string): Lead[] {
  const leads = new Map<string, Lead>();
  for (const lead of map.leads) {
    if (lead.from !== from || lead.to === from) continue;
    const address = lead.by === 'address' ? lead.at : null;
    const title = map.screens.find((screen) => screen.draft === lead.to)?.title ?? lead.to;
    leads.set(`${lead.to} ${address ?? ''}`, { draft: lead.to, title, address });
  }
  return [...leads.values()];
}

/** The drafts not in the flow yet, and the one preselected: the open draft when it is one. */
export function toAdd(
  { map }: FlowDetail,
  targets: readonly Target[],
  slug: string,
  picked: string | null,
): { choices: Target[]; selected: string | null } {
  const choices = targets.filter((one) => map.screens.every((screen) => screen.draft !== one.slug));
  const has = (wanted: string | null): boolean => choices.some((one) => one.slug === wanted);
  const selected = has(picked) ? picked : has(slug) ? slug : (choices[0]?.slug ?? null);
  return { choices, selected };
}

const target = (draft: string, state: string | null): LinkTarget =>
  state === null ? { draft } : { draft, state };

/** A new path or state for an address; `null` when neither changed. */
export function changedAddress(
  draft: string,
  was: Address,
  path: string,
  state: string | null,
): RouteChange | null {
  const next = path.trim();
  if (next === was.path && state === was.state) return null;
  return { path: next, to: target(draft, state), was: was.path };
}

export const addedAddress = (draft: string, path: string): RouteChange => ({
  path: path.trim(),
  to: target(draft, null),
});

export const removedAddress = (path: string): RouteChange => ({ path, to: null });

/** Forgets what was typed at `key` and why it was refused; `true` when there was a refusal. */
export function forget(
  held: { typed: Map<string, string>; errors: Map<string, string> },
  key: string,
): boolean {
  held.typed.delete(key);
  return held.errors.delete(key);
}

/** The addresses of the flows that hold the draft, each once: what an `href` field offers. */
export function addressesOf(flows: readonly Flow[], slug: string): string[] {
  const holding = flows.filter((flow) => flow.drafts.includes(slug));
  return [...new Set(holding.flatMap((flow) => flow.routes.map((route) => route.path)))];
}
