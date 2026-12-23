// The Chat tab's calls to the studio API (spec 4d, goal 1; plan 17, C3 routes of task A), with the
// page cookie: the draft's requests and the listening state, a new request, Drop and Clear chat.
// Ask Claude (`history/ask.ts`) and the notes (task C) post their requests here too. A network error, a
// refusal or an answer of another shape gives `null` or `false`; the tab says so.

import type { NewRequest, Requests } from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Activity } from '../../../../src/studio/api/requests/team-schemas.ts';
import { call, draftPath } from '../../api/request.ts';
import { TAB } from '../sync/tab.ts';
import { readRequests } from './requests.ts';
import { messagePath } from './talk/change-api.ts';
import { pickedAi } from './talk/model-pick.ts';
import { readActivity } from './work/read.ts';

const base = (slug: string): string => `${draftPath(slug)}/requests`;

async function post(path: string, body: unknown): Promise<boolean> {
  return (await call('POST', path, body)).ok;
}

/** `GET …/requests`: the draft's requests, newest first, and whether a session listens. */
export async function getRequests(slug: string): Promise<Requests | null> {
  const answer = await call('GET', base(slug));
  return answer.ok ? readRequests(answer.body) : null;
}

/**
 * `POST …/requests`: kept on disk until the AI tool answers it (spec 4d, goal 1). Every kind but
 * `why` goes as a message of the talk: with the picked model and effort, and this page's tab.
 */
export const postRequest = (slug: string, request: NewRequest): Promise<boolean> =>
  post(base(slug), request.kind === 'why' ? request : { ...request, ai: pickedAi(), tab: TAB });

/** `GET …/requests/{id}/activity`: what the agents of a message said, did and used. */
export async function getActivity(id: string): Promise<Activity | null> {
  const answer = await call('GET', messagePath(id, 'activity'));
  return answer.ok ? readActivity(answer.body) : null;
}

/** `DELETE …/requests`: the closed messages go for good. */
export const clearRequests = async (slug: string): Promise<boolean> =>
  (await call('DELETE', base(slug), {})).ok;

/** `POST …/requests/{id}/drop`: takes a waiting request back, or ends the work on a taken one. */
export const dropRequest = (slug: string, id: string): Promise<boolean> =>
  post(`${base(slug)}/${encodeURIComponent(id)}/drop`, {});
