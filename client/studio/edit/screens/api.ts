// The Screens pane's calls to the flows routes, with the page cookie.

import type { LinkTarget } from '../../../../src/shared/values/flows.ts';
import { ROUTE_PATH } from '../../../../src/shared/values/route-match.ts';
import type {
  DraftLinks,
  FlowDetail,
  FlowList,
} from '../../../../src/studio/api/flows/flow-schemas.ts';
import { type Answer, call, draftPath } from '../../api/request.ts';
import { text } from '../texts.ts';
import type { RouteChange } from './model.ts';

const FLOWS = '/api/v1/flows';
const flowPath = (id: string): string => `${FLOWS}/${encodeURIComponent(id)}`;

export const getFlows = (): Promise<Answer<FlowList>> => call('GET', FLOWS);

export const getFlow = (id: string): Promise<Answer<FlowDetail>> => call('GET', flowPath(id));

/** The drafts a link can lead to; a draft that takes no links answers a refusal. */
export const getLinks = (slug: string): Promise<Answer<DraftLinks>> =>
  call('GET', `${draftPath(slug)}/links`);

export const createFlow = (
  name: string,
  start: LinkTarget,
): Promise<Answer<{ flow: { id: string } }>> => call('POST', FLOWS, { name, start });

export const setStart = (id: string, start: LinkTarget): Promise<Answer<unknown>> =>
  call('POST', flowPath(id), { start });

export function setRoute(id: string, change: RouteChange): Promise<Answer<unknown>> {
  if (ROUTE_PATH.test(change.path)) return call('POST', `${flowPath(id)}/routes`, change);
  // Refused here, in words: the route only says that the body is not valid. It answers in a later
  // task, as the server would: a redraw at once, from a field being left, would take away the
  // control the focus is on its way to.
  return new Promise((done) => {
    const detail = text('screens.badAddress');
    setTimeout(() => done({ ok: false, status: 0, code: null, detail }), 0);
  });
}
