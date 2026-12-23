// Links of a draft and the project's flows. The rules (what a link may lead to, the order of a flow)
// are in the drafts module; a handler checks input, calls them and tells the open pages.

import {
  addFlow,
  builtIds,
  checkedFlow,
  checkTarget,
  type DraftStore,
  findFlow,
  flowMap,
  flowSummary,
  latestVersion,
  linkProblem,
  linksNow,
  listDrafts,
  loadDraft,
  newFlow,
  renameRoute,
  replaceFlow,
  setLink,
  setRoute,
  versionInfo,
} from '../../../drafts/index.ts';
import type { FlowsFile } from '../../../shared/index.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import { cardPicture } from '../../pages/library/picture.ts';
import type { ApiDeps } from '../routes.ts';
import { EmptyBody, NoParams, SlugParams } from '../schemas.ts';
import {
  DraftLinksSchema,
  FlowAnswerSchema,
  FlowDetailSchema,
  FlowListSchema,
  FlowParams,
  FlowRemovedSchema,
  LinkSetSchema,
  NewFlowRequestSchema,
  RouteSetSchema,
  SetLinkRequestSchema,
  SetRouteRequestSchema,
  UpdateFlowRequestSchema,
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

/** The card picture of a draft's latest version; none without the prototype origin. */
function pictureOf(deps: ApiDeps, host: string, slug: string): string | null {
  if (!deps.previews) return null;
  const from = { drafts: deps.drafts, frame: deps.previews.frame };
  return cardPicture(from, host, slug, latestVersion(loadDraft(deps.drafts, slug)))?.src ?? null;
}

/** A flow's id from its name;a taken one gets `-2`, `-3` and on. */
function flowId(name: string, taken: readonly { id: string }[]): string {
  const stem =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, () => '-')
      .replace(/^-+|-+$/g, () => '')
      .slice(0, 58)
      .replace(/-+$/, () => '') || 'flow';
  const used = new Set(taken.map((flow) => flow.id));
  let id = stem;
  for (let count = 2; used.has(id); count += 1) id = `${stem}-${count}`;
  return id;
}

/** Writes the flows and tells every page. */
function save(deps: ApiDeps, file: FlowsFile): void {
  deps.saveFlows(file);
  deps.events.publish('flows', { slug: null });
}

export function flowRoutes(deps: ApiDeps): ApiRoute[] {
  return [
    apiRoute({
      id: 'getFlow',
      summary: 'One flow and its map: screens, what leads where, addresses with no screen.',
      method: 'GET',
      path: '/api/v1/flows/{id}',
      policy: 'read',
      params: FlowParams,
      request: null,
      response: { status: 200, schema: FlowDetailSchema },
      handle: ({ params, host }) => {
        const flow = findFlow(deps.flows(), params.id);
        const map = flowMap(deps.drafts, flow);
        const screens = map.screens.map((screen) => ({
          ...screen,
          picture: screen.problem === 'draft' ? null : pictureOf(deps, host, screen.draft),
        }));
        return { status: 200, body: { flow, map: { ...map, screens } } };
      },
    }),
    apiRoute({
      id: 'createFlow',
      summary: 'Makes a flow; its id comes from its name.',
      method: 'POST',
      path: '/api/v1/flows',
      policy: 'write',
      params: NoParams,
      request: NewFlowRequestSchema,
      response: { status: 201, schema: FlowAnswerSchema },
      handle: ({ body }) => {
        const file = deps.flows();
        const flow = newFlow({ id: flowId(body.name, file.flows), ...body });
        save(deps, addFlow(deps.drafts, file, flow));
        return { status: 201, body: { flow }, headers: { location: `/api/v1/flows/${flow.id}` } };
      },
    }),
    apiRoute({
      id: 'updateFlow',
      summary: "Changes a flow's name or start.",
      method: 'POST',
      path: '/api/v1/flows/{id}',
      policy: 'write',
      params: FlowParams,
      request: UpdateFlowRequestSchema,
      response: { status: 200, schema: FlowAnswerSchema },
      handle: ({ params, body }) => {
        const file = deps.flows();
        const found = findFlow(file, params.id);
        if (body.start !== undefined) checkTarget(deps.drafts, body.start);
        const flow = checkedFlow({ ...found, ...body });
        save(deps, replaceFlow(file, flow));
        return { status: 200, body: { flow } };
      },
    }),
    apiRoute({
      id: 'setFlowRoute',
      summary: 'Sets, renames or removes the screen of an address; answers what it led to before.',
      method: 'POST',
      path: '/api/v1/flows/{id}/routes',
      policy: 'write',
      params: FlowParams,
      request: SetRouteRequestSchema,
      response: { status: 200, schema: RouteSetSchema },
      handle: ({ params, body }) => {
        const { path, to, was } = body;
        if (to !== null) checkTarget(deps.drafts, to);
        let file = deps.flows();
        if (was !== undefined && was !== path) file = renameRoute(file, params.id, was, path);
        const set = setRoute(file, params.id, path, to);
        save(deps, set.file);
        return {
          status: 200,
          body: { flow: findFlow(set.file, params.id), before: set.before },
        };
      },
    }),
    apiRoute({
      id: 'removeFlow',
      summary: 'Removes a flow; the drafts stay.',
      method: 'POST',
      path: '/api/v1/flows/{id}/remove',
      policy: 'write',
      params: FlowParams,
      request: EmptyBody,
      response: { status: 200, schema: FlowRemovedSchema },
      handle: ({ params }) => {
        const file = deps.flows();
        const { id } = findFlow(file, params.id);
        save(deps, { ...file, flows: file.flows.filter((flow) => flow.id !== id) });
        return { status: 200, body: { id } };
      },
    }),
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
