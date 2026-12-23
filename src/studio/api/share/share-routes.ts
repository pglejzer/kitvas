// Sharing a draft with a link: the routes of the host's panel, and of `kitvas share`, which may see a
// sharing and end it. What starts one, or lets somebody in, is the person's click alone: `person`.

import { type ApiRoute, apiRoute } from '../../http/router.ts';
import type { ApiDeps } from '../routes.ts';
import { EmptyBody, NoParams } from '../schemas.ts';
import {
  GuestParams,
  GuestPassSchema,
  PersonNameSchema,
  SharingViewSchema,
  StartSharingSchema,
  StoppedSchema,
  ToolViewSchema,
} from './share-schemas.ts';

export function shareRoutes({ sharing }: Pick<ApiDeps, 'sharing'>): ApiRoute[] {
  return [
    apiRoute({
      id: 'getSharing',
      summary: 'The draft shared now, and its guests: never a link or a code.',
      method: 'GET',
      path: '/api/v1/share',
      policy: 'read',
      params: NoParams,
      request: null,
      response: { status: 200, schema: SharingViewSchema },
      handle: () => ({ status: 200, body: sharing.view() }),
    }),
    apiRoute({
      id: 'getSharingTool',
      summary: 'Whether cloudflared is on this computer, and the commands that install it.',
      method: 'GET',
      path: '/api/v1/share/tool',
      policy: 'read',
      params: NoParams,
      request: null,
      response: { status: 200, schema: ToolViewSchema },
      handle: async () => ({ status: 200, body: await sharing.tool() }),
    }),
    apiRoute({
      id: 'startSharing',
      summary: 'Opens the tunnel to one draft. Only a page of the studio may ask, never the token.',
      method: 'POST',
      path: '/api/v1/share',
      policy: 'person',
      params: NoParams,
      request: StartSharingSchema,
      response: { status: 200, schema: SharingViewSchema },
      handle: async ({ body }) => ({
        status: 200,
        body: await sharing.start(body.slug, body.show),
      }),
    }),
    apiRoute({
      id: 'stopSharing',
      summary: 'Ends the sharing: every link, code and session of it is dead.',
      method: 'DELETE',
      path: '/api/v1/share',
      policy: 'write',
      params: NoParams,
      request: EmptyBody,
      response: { status: 200, schema: StoppedSchema },
      handle: async () => ({ status: 200, body: { stopped: await sharing.stop() } }),
    }),
    apiRoute({
      id: 'renameHost',
      summary: "The host's name for guests, kept while the studio runs.",
      method: 'PUT',
      path: '/api/v1/share/host',
      policy: 'person',
      params: NoParams,
      request: PersonNameSchema,
      response: { status: 200, schema: SharingViewSchema },
      handle: ({ body }) => ({ status: 200, body: sharing.rename(body.name) }),
    }),
    apiRoute({
      id: 'addGuest',
      summary: 'Invites a guest. This answer alone holds their link and code.',
      method: 'POST',
      path: '/api/v1/share/guests',
      policy: 'person',
      params: NoParams,
      request: PersonNameSchema,
      response: { status: 201, schema: GuestPassSchema },
      handle: ({ body }) => ({ status: 201, body: sharing.addGuest(body.name) }),
    }),
    apiRoute({
      id: 'renewGuestLink',
      summary: "A guest's new link and code; the old link and seat are dead.",
      method: 'POST',
      path: '/api/v1/share/guests/{id}/link',
      policy: 'person',
      params: GuestParams,
      request: EmptyBody,
      response: { status: 200, schema: GuestPassSchema },
      handle: ({ params }) => ({ status: 200, body: sharing.newLink(params.id) }),
    }),
    apiRoute({
      id: 'endGuest',
      summary: "Ends a guest's access at once.",
      method: 'DELETE',
      path: '/api/v1/share/guests/{id}',
      policy: 'person',
      params: GuestParams,
      request: EmptyBody,
      response: { status: 200, schema: SharingViewSchema },
      handle: ({ params }) => ({ status: 200, body: sharing.endGuest(params.id) }),
    }),
  ];
}
