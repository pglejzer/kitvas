// Links of a draft and the project's flows. The rules (what a link may lead to, the order of a flow)
// are in the drafts module; a handler checks input, calls them and tells the open pages.

import {
  builtIds,
  type DraftStore,
  flowSummary,
  latestVersion,
  linkProblem,
  linksNow,
  listDrafts,
  loadDraft,
  setLink,
  versionInfo,
} from '../../../drafts/index.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import type { ApiDeps } from '../routes.ts';
import { NoParams, SlugParams } from '../schemas.ts';
import {
  DraftLinksSchema,
  FlowListSchema,
  LinkSetSchema,
  SetLinkRequestSchema,
} from './flow-schemas.ts';

/** The draft's links, each with what is wrong with it, if anything. */
function linkRows(drafts: DraftStore, slug: string) {
  const latest = latestVersion(loadDraft(drafts, slug));
  const built = builtIds(drafts, slug, latest);
  return linksNow(drafts, slug, latest).map((link) => ({
    element: link.current ?? link.element,
    to: link.to,
    problem: linkProblem(drafts, link, built),
  }));
}

/** Every screen and rework draft, with the states a link to it can name. */
function linkTargets(drafts: DraftStore) {
  return listDrafts(drafts).flatMap((item) => {
    if (item.kind !== 'screen' && item.kind !== 'rework') return [];
    const { states } = versionInfo(drafts, item.slug, item.version);
    return [{ slug: item.slug, title: item.title, states: states.states, default: states.default }];
  });
}

export function flowRoutes(deps: ApiDeps): ApiRoute[] {
  return [
    apiRoute({
      id: 'listLinks',
      summary: "A draft's links, and the drafts a link can lead to.",
      method: 'GET',
      path: '/api/v1/drafts/{slug}/links',
      policy: 'read',
      params: SlugParams,
      request: null,
      response: { status: 200, schema: DraftLinksSchema },
      handle: ({ params }) => ({
        status: 200,
        body: { links: linkRows(deps.drafts, params.slug), targets: linkTargets(deps.drafts) },
      }),
    }),
    apiRoute({
      id: 'setLink',
      summary: 'Sets or removes the link of one element; answers the target it led to before.',
      method: 'POST',
      path: '/api/v1/drafts/{slug}/links',
      policy: 'write',
      params: SlugParams,
      request: SetLinkRequestSchema,
      response: { status: 200, schema: LinkSetSchema },
      handle: ({ params, body }) => {
        const before = setLink(deps.drafts, params.slug, body.element, body.to, deps.now());
        deps.events.publish('flows', { slug: params.slug });
        return { status: 200, body: { before, links: linkRows(deps.drafts, params.slug) } };
      },
    }),
    apiRoute({
      id: 'listFlows',
      summary: "The project's flows, each with its screen count and broken links.",
      method: 'GET',
      path: '/api/v1/flows',
      policy: 'read',
      params: NoParams,
      request: null,
      response: { status: 200, schema: FlowListSchema },
      handle: () => ({
        status: 200,
        body: { flows: deps.flows().flows.map((flow) => flowSummary(deps.drafts, flow)) },
      }),
    }),
  ];
}
