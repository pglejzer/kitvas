// What an AI tool asks and does for a message it took: the kit it may use and the change it makes;
// what the page measured of that change; and the person's Keep or Undo. The rules are in
// `src/studio/requests/changes/`; a handler checks the input and calls them.

import { z } from '../../../shared/index.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import { applyChange } from '../../requests/changes/apply-change.ts';
import { requestKit } from '../../requests/changes/context.ts';
import { measured } from '../../requests/changes/measure-wait.ts';
import { decide } from '../../requests/changes/undo.ts';
import { requireTaken } from '../../requests/request-rules.ts';
import { requestsOf } from '../../requests/requests.ts';
import type { ApiDeps } from '../routes.ts';
import { EmptyBody } from '../schemas.ts';
import {
  ChangeAnswerSchema,
  ChangeRequestSchema,
  DecidedSchema,
  DecideSchema,
  MAX_CHANGE_BYTES,
  MeasuredSchema,
  RequestKitSchema,
} from './change-schemas.ts';
import { partOf } from './team-routes.ts';

const RequestParams = z.strictObject({ id: z.uuid() });

export function changeRoutes(deps: ApiDeps): ApiRoute[] {
  const requests = requestsOf(deps);
  return [
    apiRoute({
      id: 'requestKit',
      summary: "The kit of a taken request's draft; `name` in the query: that component whole.",
      method: 'GET',
      path: '/api/v1/requests/{id}/kit',
      policy: 'read',
      params: RequestParams,
      request: null,
      response: { status: 200, schema: RequestKitSchema },
      handle: ({ params, query }) => {
        requests.step(params.id, 'kit', partOf(query, deps.t));
        const { slug } = requests.locate(params.id);
        return { status: 200, body: requestKit(deps, slug, query.get('name')) };
      },
    }),
    apiRoute({
      id: 'changeRequest',
      summary: 'Changes the code, links or addresses for a taken request, or says why it cannot.',
      method: 'POST',
      path: '/api/v1/requests/{id}/change',
      policy: 'write',
      params: RequestParams,
      request: ChangeRequestSchema,
      bodyLimit: MAX_CHANGE_BYTES,
      response: { status: 200, schema: ChangeAnswerSchema },
      handle: async ({ params, body, query }) => ({
        status: 200,
        body: await applyChange(deps, params.id, body, partOf(query, deps.t)),
      }),
    }),
    apiRoute({
      id: 'measuredRequest',
      summary: 'What the page that asked measured after a change of a taken request.',
      method: 'POST',
      path: '/api/v1/requests/{id}/measured',
      policy: 'write',
      params: RequestParams,
      request: MeasuredSchema,
      response: { status: 200, schema: EmptyBody },
      handle: ({ params, body }) => {
        requireTaken(requests.locate(params.id).request);
        measured(params.id, body.findings);
        return { status: 200, body: {} };
      },
    }),
    apiRoute({
      id: 'decideRequest',
      summary: 'Keeps what a request changed, or puts it back.',
      method: 'POST',
      path: '/api/v1/requests/{id}/decide',
      policy: 'write',
      params: RequestParams,
      request: DecideSchema,
      response: { status: 200, schema: DecidedSchema },
      handle: async ({ params, body }) => ({
        status: 200,
        body: { decision: await decide(deps, params.id, body.keep) },
      }),
    }),
  ];
}
