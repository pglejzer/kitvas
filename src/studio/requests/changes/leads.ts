// Where a draft leads, as one change or undo of a message sees it: its links and the project's
// flows, changed in memory and written once. A link is not set through `setLink`: that checks the
// page's build, and the version an edit has just started has none yet; the caller checks it before.

import {
  carriedId,
  type DraftLink,
  LINKS_FILE,
  LinksFileSchema,
  latestVersion,
  loadDraft,
  MAX_LINKS,
  readLinks,
  renameSteps,
  requireSideFile,
  type Stamp,
  serializeJson,
  setRoute,
} from '../../../drafts/index.ts';
import { KitvasError, type LinkTarget, requireFlows } from '../../../shared/index.ts';
import type { ApiDeps } from '../../api/routes.ts';

type Target = LinkTarget | null;

export type Leads = {
  /** The id `element`, written at `stamp`, as the latest version names it. */
  nameNow(element: string, stamp: Stamp): string;
  /** Where `element` of the latest version leads. */
  linkOf(element: string): Target;
  /**
   * Sets where it leads, or nowhere with `null`; answers where it led. This and `route` throw
   * `FILE_UNREADABLE` when the file they change does not read.
   */
  link(element: string, to: Target): Target;
  /** The screen of an address of a flow. */
  routeOf(flow: string, path: string): Target;
  /** Sets that screen, or takes the address away with `null`; answers the one before. */
  route(flow: string, path: string, to: Target): Target;
  /** Writes what changed and tells the pages. */
  save(): void;
};

export function openLeads(deps: ApiDeps, slug: string): Leads {
  const { drafts, events } = deps;
  const latest = latestVersion(loadDraft(drafts, slug));
  const stepsOf = renameSteps(drafts, slug);
  const nameNow = (element: string, stamp: Stamp): string =>
    carriedId(element, stamp, latest, stepsOf);
  const readBefore = { links: readLinks(drafts, slug).links, flows: deps.flows() };
  let { links, flows } = readBefore;
  const isOf = (element: string) => (link: DraftLink) => nameNow(link.element, link) === element;
  const linkOf = (element: string): Target => links.find(isOf(element))?.to ?? null;

  return {
    nameNow,
    linkOf,
    // Asked here, not in `save`: a change and an undo try this in memory before they write the
    // draft's files, and a refusal after that would leave them without the links.
    link(element, to) {
      requireSideFile(drafts, slug, LINKS_FILE, LinksFileSchema);
      const before = linkOf(element);
      const others = links.filter((link) => !isOf(element)(link));
      const at = deps.now().toISOString();
      links = to === null ? others : [...others, { element, version: latest, at, to }];
      if (links.length > MAX_LINKS) {
        const detail = `a draft keeps at most ${MAX_LINKS} links`;
        throw new KitvasError('LINK_INVALID', { detail });
      }
      return before;
    },
    routeOf(flow, path) {
      const routes = flows.flows.find((one) => one.id === flow)?.routes;
      return routes?.find((route) => route.path === path)?.to ?? null;
    },
    route(flow, path, to) {
      if (deps.project !== undefined) requireFlows(deps.project);
      const made = setRoute(flows, flow, path, to);
      flows = made.file;
      return made.before;
    },
    save() {
      if (links !== readBefore.links) {
        const text = serializeJson({ schemaVersion: 1, links });
        drafts.replaceAll(slug, [{ relPath: LINKS_FILE, text }]);
        events.publish('flows', { slug });
      }
      if (flows !== readBefore.flows) {
        deps.saveFlows(flows);
        events.publish('flows', { slug: null });
      }
    },
  };
}
