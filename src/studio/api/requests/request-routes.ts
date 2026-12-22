// The request routes (spec 4d, goals 1 and 2; plan 17, task A): the editor keeps, lists, drops and
// clears a draft's requests to Claude; Claude reads one (`kitvas request show`) and answers it
// (`answer`, `done`, `fail`); an AI tool with its own program waits for messages of the talk with
// `next`. The rules are in `src/studio/requests/`; a handler checks the input and calls them.
// Every change tells the draft's pages with a `requests` event. The bar of every page reads the
// listening session alone (`listening`) and hears its `listening` event.

import { KitvasError, SLUG, z } from '../../../shared/index.ts';
import { RequestError } from '../../http/problem.ts';
import { jsonReply, send } from '../../http/reply.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import { messageFacts } from '../../requests/changes/context.ts';
import { undoMessage } from '../../requests/changes/undo.ts';
import { newRequestProblems, ofPart, refuseProblems } from '../../requests/request-checks.ts';
import { requestsOf } from '../../requests/requests.ts';
import type { ApiDeps } from '../routes.ts';
import { EmptyBody, NoParams, SlugParams } from '../schemas.ts';
import {
  DoneSchema,
  FailSchema,
  ListeningSchema,
  MAX_ANSWER_BYTES,
  NewRequestSchema,
  NextAnswerSchema,
  NextRequestSchema,
  RequestContextSchema,
  RequestsSchema,
  RequestViewSchema,
  VariantsAnswerSchema,
} from './request-schemas.ts';
import { partOf } from './team-routes.ts';

/** Where a tool waits for a message; the idle stop does not count it as use. */
export const NEXT_PATH = '/api/v1/requests/next';

const DraftRequestParams = z.strictObject({ slug: z.string().regex(SLUG), id: z.uuid() });
const RequestParams = z.strictObject({ id: z.uuid() });

export function requestRoutes(deps: ApiDeps): ApiRoute[] {
  // Made with the route table, so the session's first state is the one the studio started with.
  const requests = requestsOf(deps);
  /** Everything a tool needs to work on a taken request. */
  const contextOf = async (id: string, part = 0) => {
    const shown = await requests.show(id, part);
    const asked = ofPart(requests.locate(id).request, part, deps.t);
    return { ...shown, ...(await messageFacts(deps, shown.slug, asked)) };
  };
  /** The message just taken; one that cannot be read fails with words, never in silence. */
  const handedOver = async (id: string) => {
    try {
      return await contextOf(id);
    } catch {
      const reason = deps.t('studio.requests.unreadable');
      // Stopped by the person in the meantime: there is nothing left to fail.
      await requests.settle(id, { kind: 'failed', reason }).catch(() => undefined);
      return null;
    }
  };
  return [
    apiRoute({
      id: 'listRequests',
      summary: "A draft's requests to Claude, newest first, and whether a Claude session listens.",
      method: 'GET',
      path: '/api/v1/drafts/{slug}/requests',
      policy: 'read',
      params: SlugParams,
      request: null,
      response: { status: 200, schema: RequestsSchema },
      handle: async ({ params }) => ({ status: 200, body: await requests.list(params.slug) }),
    }),
    apiRoute({
      id: 'clearRequests',
      summary: "Removes a draft's closed messages; what waits or is at work stays.",
      method: 'DELETE',
      path: '/api/v1/drafts/{slug}/requests',
      policy: 'write',
      params: SlugParams,
      request: EmptyBody,
      response: { status: 200, schema: RequestsSchema },
      handle: async ({ params }) => {
        requests.clear(params.slug);
        return { status: 200, body: await requests.list(params.slug) };
      },
    }),
    apiRoute({
      id: 'listening',
      summary: 'Whether a Claude Code session listens now: the state the bar of every page shows.',
      method: 'GET',
      path: '/api/v1/listening',
      policy: 'read',
      params: NoParams,
      request: null,
      response: { status: 200, schema: ListeningSchema },
      handle: () => ({ status: 200, body: requests.listening() }),
    }),
    apiRoute({
      id: 'addRequest',
      summary: 'Asks Claude about the selected elements. It waits until `kitvas inbox` takes it.',
      method: 'POST',
      path: '/api/v1/drafts/{slug}/requests',
      policy: 'write',
      params: SlugParams,
      request: NewRequestSchema,
      response: { status: 201, schema: RequestViewSchema },
      handle: async ({ params, body }) => {
        refuseProblems(newRequestProblems(body, deps.t));
        const made = await requests.create(params.slug, body);
        return {
          status: 201,
          body: made,
          headers: { location: `/api/v1/requests/${made.id}` },
        };
      },
    }),
    apiRoute({
      id: 'dropRequest',
      summary: 'Takes a request back; an answer that comes later is refused.',
      method: 'POST',
      path: '/api/v1/drafts/{slug}/requests/{id}/drop',
      policy: 'write',
      params: DraftRequestParams,
      request: EmptyBody,
      response: { status: 200, schema: RequestViewSchema },
      handle: async ({ params }) => {
        const { slug, request } = requests.locate(params.id);
        // Stop: what the message changed so far goes back with it. A place edited since keeps it all
        // as it is, and the work stops the same.
        if (slug === params.slug && request.status === 'taken' && request.changes.length > 0) {
          try {
            await undoMessage(deps, params.id);
            requests.decided([params.id], 'undone');
          } catch (error) {
            if (!(error instanceof KitvasError && error.code === 'REQUEST_UNDO_STALE')) throw error;
          }
        }
        return { status: 200, body: await requests.drop(params.slug, params.id) };
      },
    }),
    // Taking marks the message, so it is a write, as the inbox's take is.
    apiRoute({
      id: 'nextRequest',
      summary: 'Hands an AI tool one message of the talk; `timeout` (seconds) waits for one.',
      method: 'POST',
      path: NEXT_PATH,
      policy: 'write',
      params: NoParams,
      request: NextRequestSchema,
      response: { status: 200, schema: NextAnswerSchema },
      handle: ({ body }) => ({
        status: 200,
        body: null,
        // Held by hand, as the inbox's take: a caller that leaves gives its place up.
        open: (res, headers) => {
          const waiting = requests.next(body.tool, (body.timeout ?? 0) * 1_000);
          let left = false;
          res.once('close', () => {
            left = true;
            waiting.cancel();
          });
          waiting.answer
            .then(async ({ held, id, stopped }) => {
              const request = id === null ? null : await handedOver(id);
              if (left && id !== null) requests.giveBack(id);
              else send(res, jsonReply(200, { held, request, stopped }), headers);
            })
            .catch(() => res.destroy());
        },
      }),
    }),
    apiRoute({
      id: 'showRequest',
      summary: 'One taken request with its elements, their code and what is around them, as now.',
      method: 'GET',
      path: '/api/v1/requests/{id}',
      policy: 'read',
      params: RequestParams,
      request: null,
      response: { status: 200, schema: RequestContextSchema },
      handle: async ({ params, query }) => ({
        status: 200,
        body: await contextOf(params.id, partOf(query, deps.t)),
      }),
    }),
    apiRoute({
      id: 'answerRequest',
      summary: 'Answers a taken request with one to three variants of panel edits.',
      method: 'POST',
      path: '/api/v1/requests/{id}/answer',
      policy: 'write',
      params: RequestParams,
      request: VariantsAnswerSchema,
      response: { status: 200, schema: RequestViewSchema },
      handle: async ({ params, body }) => {
        // The body limit counts the bytes sent; this counts the answer as it is kept.
        if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_ANSWER_BYTES) {
          throw new RequestError('BODY_TOO_LARGE', { limit: MAX_ANSWER_BYTES });
        }
        const answer = { kind: 'variants' as const, variants: body.variants };
        return { status: 200, body: await requests.settle(params.id, answer) };
      },
    }),
    apiRoute({
      id: 'closeRequest',
      summary: 'Closes a taken request that needed no variants: Claude changed the code itself.',
      method: 'POST',
      path: '/api/v1/requests/{id}/done',
      policy: 'write',
      params: RequestParams,
      request: DoneSchema,
      response: { status: 200, schema: RequestViewSchema },
      handle: async ({ params, body }) => ({
        status: 200,
        body: await requests.settle(params.id, { kind: 'done', message: body.message }),
      }),
    }),
    apiRoute({
      id: 'failRequest',
      summary: 'Says why Claude could not do a taken request.',
      method: 'POST',
      path: '/api/v1/requests/{id}/fail',
      policy: 'write',
      params: RequestParams,
      request: FailSchema,
      response: { status: 200, schema: RequestViewSchema },
      handle: async ({ params, body }) => ({
        status: 200,
        body: await requests.settle(params.id, { kind: 'failed', reason: body.reason }),
      }),
    }),
  ];
}
