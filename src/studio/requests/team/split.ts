// Sharing a team's message out into parts, once, and the end of a part's agent. The message's
// elements grow by the parts' elements, so its sources, marks and the next message cover them.

import { latestVersion, loadDraft } from '../../../drafts/index.ts';
import { MAX_REQUEST_ELEMENTS } from '../../api/requests/request-limits.ts';
import type { Split } from '../../api/requests/team-schemas.ts';
import type { ApiDeps } from '../../api/routes.ts';
import { requireTaken, withPart } from '../request-rules.ts';
import { carrierFor, currentElements } from '../request-view.ts';
import { requestsOf } from '../requests.ts';
import { inspectorFor, stampsNow } from '../stamps.ts';

export type SplitAnswer = { accepted: boolean; reason: string | null };

export async function splitWork(deps: ApiDeps, id: string, { parts }: Split): Promise<SplitAnswer> {
  const { drafts, t } = deps;
  const requests = requestsOf(deps);
  const found = requests.locate(id);
  const carry = carrierFor(drafts, found.slug, latestVersion(loadDraft(drafts, found.slug)));
  const current = currentElements(found.request, carry);
  const named = [...new Set(parts.flatMap((part) => part.elements))];
  const added = named.filter((element) => !current.includes(element));
  const all = [...current, ...added];
  const stamps = await stampsNow(inspectorFor(deps, found.slug), all);

  // Read after the wait, so of two calls at once only one shares the work out.
  const { request } = requests.locate(id);
  requireTaken(request);
  const refused = (reason: string): SplitAnswer => ({ accepted: false, reason });
  if (!request.team) return refused(t('studio.requests.split.notTeam'));
  if (request.parts.length > 0) return refused(t('studio.requests.split.again'));
  if (all.length > MAX_REQUEST_ELEMENTS) {
    return refused(t('studio.requests.split.elements', { n: MAX_REQUEST_ELEMENTS }));
  }
  // An element without a stamp is not on the page.
  const gone = named.find((element) => stamps[all.indexOf(element)] === null);
  if (gone !== undefined) return refused(t('studio.requests.split.element', { id: gone }));

  requests.update(id, (now) => ({
    ...now,
    // The added ones are named as the latest version has them, which nothing changed since.
    elements: [...now.elements, ...added],
    stamps,
    parts: parts.map((part) => ({ ...part, state: 'waiting', step: null })),
  }));
  // The lead waits from here; its next step, after the last part, starts its clock again.
  requests.activity.ended(id, 0);
  return { accepted: true, reason: null };
}

export function endPart(deps: ApiDeps, id: string, part: number, failed: boolean): void {
  const requests = requestsOf(deps);
  const state = failed ? 'failed' : 'done';
  requests.update(id, (request) => withPart(request, part, { state, step: null }));
  requests.activity.ended(id, part);
}
