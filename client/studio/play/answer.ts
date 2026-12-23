// The player's rules (flows design, "The player"), pure: what a press on a linked element or on a
// link to an address does, the links and routes the play page wrote into its markup
// (`src/studio/pages/play/play-page.ts`), and whether a `flows` event is news for a page.

import { isRecord } from '../../../src/shared/values/guards.ts';
import { cutAddress, matchRoute } from '../../../src/shared/values/route-match.ts';
import type { StreamEvent } from '../live/sse.ts';

/** Each linked element of the screen, by its id: the address it leads to, or a target that is gone. */
export type PlayLinks = Record<string, { href: string } | { gone: true }>;

/** Every address of the player starts so; a link is followed to no other. */
const PLAY = '/play/';

/** The links of `data-links`; a value that is no link of the player is left out. */
export function readPlayLinks(json: string | undefined): PlayLinks {
  let data: unknown;
  try {
    data = JSON.parse(json ?? '');
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const links: [string, PlayLinks[string]][] = [];
  for (const [id, link] of Object.entries(data)) {
    if (!isRecord(link)) continue;
    if (typeof link.href === 'string' && link.href.startsWith(PLAY)) {
      links.push([id, { href: link.href }]);
    } else if (link.gone === true) links.push([id, { gone: true }]);
  }
  // `fromEntries` makes own keys, so no name reaches the prototype.
  return Object.fromEntries(links);
}

/** What a press on the element `id` does: go to an address, say the target is gone, or nothing. */
export function pressAnswer(links: PlayLinks, id: string): { go: string } | { gone: true } | null {
  const link = Object.hasOwn(links, id) ? links[id] : undefined;
  if (link === undefined) return null;
  return 'href' in link ? { go: link.href } : { gone: true };
}

/** A route of the flow played: the address it leads to, or a screen that is gone. */
export type PlayRoute = { path: string } & ({ href: string } | { gone: true });

/** The routes of `data-routes`, `null` when the screen is played in no flow. */
export function readPlayRoutes(json: string | undefined): PlayRoute[] | null {
  if (json === undefined) return null;
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.flatMap((route: unknown): PlayRoute[] => {
    if (!isRecord(route) || typeof route.path !== 'string') return [];
    const { path } = route;
    if (typeof route.href === 'string' && route.href.startsWith(PLAY)) {
      return [{ path, href: route.href }];
    }
    return route.gone === true ? [{ path, gone: true }] : [];
  });
}

/** What a press on a link to `href` does: go to the screen, say it is gone, or that there is none. */
export function addressAnswer(
  routes: readonly PlayRoute[],
  href: string,
): { go: string } | { gone: true } | { missing: string } {
  const route = matchRoute(routes, href);
  if (route === null) return { missing: cutAddress(href) };
  return 'href' in route ? { go: route.href } : { gone: true };
}

/**
 * Whether a `flows` event is news for the page of the draft `slug`: its links changed, or the
 * project's list of flows did (the event names no draft then).
 */
export function flowsChanged(event: StreamEvent, slug: string): boolean {
  if (event.event !== 'flows') return false;
  let data: unknown;
  try {
    data = JSON.parse(event.data);
  } catch {
    return false;
  }
  return isRecord(data) && (data.slug === null || data.slug === slug);
}
