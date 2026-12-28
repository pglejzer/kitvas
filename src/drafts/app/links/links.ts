// Links of a draft (flows design, "Links"): `<draft>/links.json` read and written, and each link's
// element carried to the latest version through the rename logs, as notes are. A link whose element
// is gone keeps its old id, with `current: null`.

import { KitvasError, type LinkTarget } from '../../../shared/index.ts';
import { latestVersion, serializeJson } from '../../domain/draft.ts';
import {
  type DraftLink,
  LINKS_FILE,
  type LinksFile,
  LinksFileSchema,
  MAX_LINKS,
} from '../../domain/links.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { loadDraft, writeSideFile } from '../load-draft.ts';
import { builtIds, carriedId, renameSteps } from '../view.ts';
import { targetProblem } from './link-problems.ts';

/** A link with its element's id in the latest version; `null`: the element is gone. */
export type LinkNow = DraftLink & { current: string | null };

const emptyLinks = (): LinksFile => ({ schemaVersion: 1, links: [] });

const invalid = (detail: string) => new KitvasError('LINK_INVALID', { detail });

/** The draft's links file; an empty one when it is missing or broken. */
export function readLinks(drafts: DraftStore, slug: string): LinksFile {
  let raw: unknown;
  try {
    raw = drafts.readJson(slug, LINKS_FILE);
  } catch {
    // Not JSON: links only help the person, so a broken file never stops the studio.
    return emptyLinks();
  }
  const parsed = LinksFileSchema.safeParse(raw);
  return parsed.success ? parsed.data : emptyLinks();
}

/** The links, oldest first, each with `current`: its element as version `latest` names it. */
export function linksNow(drafts: DraftStore, slug: string, latest: number): LinkNow[] {
  const stepsOf = renameSteps(drafts, slug);
  const built = builtIds(drafts, slug, latest);
  return readLinks(drafts, slug).links.map((link) => {
    const id = carriedId(link.element, link, latest, stepsOf);
    return { ...link, current: built === null || built.has(id) ? id : null };
  });
}

/**
 * Throws `LINK_INVALID` when a link of `element` to `to` cannot be made: the draft is a craft
 * draft, it has no build, the element is not in its latest build, or the target is not a draft
 * that can be played or has no such state. `to` null (a removal) needs no check.
 */
export function checkLink(
  drafts: DraftStore,
  slug: string,
  element: string,
  to: LinkTarget | null,
): void {
  if (to === null) return;
  const draft = loadDraft(drafts, slug);
  if (draft.kind === 'craft') throw invalid(`draft "${slug}" is a craft draft and holds no links`);
  const built = builtIds(drafts, slug, latestVersion(draft));
  if (built === null) throw invalid(`draft "${slug}" has no build yet`);
  if (!built.has(element))
    throw invalid(`the latest build of "${slug}" has no element "${element}"`);
  const problem = targetProblem(drafts, to);
  if (problem === 'draft') throw invalid(`"${to.draft}" is not a draft that can be linked to`);
  if (problem === 'state') throw invalid(`draft "${to.draft}" has no state "${to.state}"`);
}

/**
 * Sets the link of `element` (the id the latest version names), or removes it with `to` null; an
 * element has at most one. Answers the target it had before, or null.
 */
export function setLink(
  drafts: DraftStore,
  slug: string,
  element: string,
  to: LinkTarget | null,
  now: Date,
): LinkTarget | null {
  checkLink(drafts, slug, element, to);
  const latest = latestVersion(loadDraft(drafts, slug));
  const all = linksNow(drafts, slug, latest);
  const before = all.find((link) => (link.current ?? link.element) === element)?.to ?? null;
  const links: DraftLink[] = all
    .filter((link) => (link.current ?? link.element) !== element)
    .map((link) => ({ element: link.element, version: link.version, at: link.at, to: link.to }));
  if (to !== null) links.push({ element, version: latest, at: now.toISOString(), to });
  if (links.length > MAX_LINKS) throw invalid(`a draft keeps at most ${MAX_LINKS} links`);
  const text = serializeJson({ schemaVersion: 1, links });
  writeSideFile(drafts, slug, LINKS_FILE, LinksFileSchema, text);
  return before;
}
