// The routes of a message that several agents share out, and of what any agent did: the lead's
// split, the end of a part, and the activity the page shows. The rules are in
// `src/studio/requests/team/`; a handler checks the input and calls them.

import { type Translate, z } from '../../../shared/index.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import { badPart } from '../../requests/request-checks.ts';
import { requestsOf } from '../../requests/requests.ts';
import { endPart, splitWork } from '../../requests/team/split.ts';
import type { ApiDeps } from '../routes.ts';
import { EmptyBody } from '../schemas.ts';
import { MAX_CHANGE_BYTES } from './change-schemas.ts';
import {
  ActivitySchema,
  HeardAllSchema,
  PartEndSchema,
  PartQuerySchema,
  SplitAnswerSchema,
  SplitSchema,
} from './team-schemas.ts';

const RequestParams = z.strictObject({ id: z.uuid() });

/** The part whose agent calls, from the query; 0, the lead's, without one. */
export function partOf(query: URLSearchParams, t: Translate): number {
  const part = PartQuerySchema.safeParse(query.get('part') ?? 0);
  if (!part.success) throw badPart(t);
  return part.data;
}

export function teamRoutes(deps: ApiDeps): ApiRoute[] {
  const requests = requestsOf(deps);
  return [
    apiRoute({
      id: 'splitRequest',
      summary: "Shares a team's taken message out into parts, once, or says why it cannot.",
      method: 'POST',
      path: '/api/v1/requests/{id}/split',
      policy: 'write',
      params: RequestParams,
      request: SplitSchema,
      response: { status: 200, schema: SplitAnswerSchema },
      handle: async ({ params, body }) => ({
        status: 200,
        body: await splitWork(deps, params.id, body),
      }),
    }),
    apiRoute({
      id: 'endPart',
      summary: 'Says that the agent of a part of a taken message ended.',
      method: 'POST',
      path: '/api/v1/requests/{id}/part',
      policy: 'write',
      params: RequestParams,
      request: PartEndSchema,
      response: { status: 200, schema: EmptyBody },
      handle: ({ params, body }) => {
        endPart(deps, params.id, body.part, body.failed);
        return { status: 200, body: {} };
      },
    }),
    apiRoute({
      id: 'hearActivity',
      summary: 'What the agents of a message said and used since the last post.',
      method: 'POST',
      path: '/api/v1/requests/{id}/activity',
      policy: 'write',
      params: RequestParams,
      request: HeardAllSchema,
      // The words of several agents may pass the usual limit.
      bodyLimit: MAX_CHANGE_BYTES,
      response: { status: 200, schema: EmptyBody },
      handle: ({ params, body }) => {
        requests.activity.heard(params.id, body.items);
        return { status: 200, body: {} };
      },
    }),
    apiRoute({
      id: 'requestActivity',
      summary: 'What each agent of a message did, since the studio started.',
      method: 'GET',
      path: '/api/v1/requests/{id}/activity',
      policy: 'read',
      params: RequestParams,
      request: null,
      response: { status: 200, schema: ActivitySchema },
      handle: ({ params }) => ({ status: 200, body: requests.activity.of(params.id) }),
    }),
  ];
}
