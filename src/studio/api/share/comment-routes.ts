// The host's way to a draft's comments, with a sharing and without one. `person` for the read too:
// the page's cookie alone, never the token, so nothing Claude uses can read what a guest wrote.

import { loadDraft, versionInfo } from '../../../drafts/index.ts';
import { HOST } from '../../door/room/room.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import type { ApiDeps } from '../routes.ts';
import { VersionParams } from '../schemas.ts';
import { CommentActSchema, CommentsSchema } from './comment-schemas.ts';

type Deps = Pick<ApiDeps, 'drafts' | 'comments' | 'sharing'>;

export function commentRoutes({ drafts, comments, sharing }: Deps): ApiRoute[] {
  /** The comments at a version that is there, refused as `getVersion` refuses it. */
  const at = (slug: string, number: string) => {
    const version = Number(number);
    versionInfo(drafts, slug, version);
    return { version, kept: comments.of(slug, loadDraft(drafts, slug).createdAt) };
  };
  const path = '/api/v1/drafts/{slug}/versions/{number}/comments';

  return [
    apiRoute({
      id: 'listComments',
      summary: 'The comments of a draft, as a version names their elements. Never the token.',
      method: 'GET',
      path,
      policy: 'person',
      params: VersionParams,
      request: null,
      response: { status: 200, schema: CommentsSchema },
      handle: ({ params }) => {
        const { version, kept } = at(params.slug, params.number);
        return { status: 200, body: { comments: kept.view(version)(HOST) } };
      },
    }),
    apiRoute({
      id: 'actOnComments',
      summary: "Writes, answers, marks or removes a comment as the host. Never the token's.",
      method: 'POST',
      path,
      policy: 'person',
      params: VersionParams,
      request: CommentActSchema,
      response: { status: 200, schema: CommentsSchema },
      handle: ({ params, body }) => {
        const { version, kept } = at(params.slug, params.number);
        const host = { id: HOST, name: sharing.hostName(), tone: 0, host: true };
        // An act that could not be done needs no error: the list says it.
        kept.act(host, body, version);
        return { status: 200, body: { comments: kept.view(version)(HOST) } };
      },
    }),
  ];
}
