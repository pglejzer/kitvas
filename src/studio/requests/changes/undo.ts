// Keep and Undo of a message: the person keeps what an AI tool changed, or gets back what stood
// there. Everything an undo needs is in the draft's `requests.json`, so it works after the studio
// was restarted. It puts back all of a message's changes or none, and never touches what the
// person wrote elsewhere in the same files.

import { isDeepStrictEqual } from 'node:util';
import {
  type DraftStore,
  latestVersion,
  loadDraft,
  moveSectionBlock,
  versionFolder,
} from '../../../drafts/index.ts';
import { applyHunks, type EditOp, hashOf } from '../../../edit/index.ts';
import { KitvasError } from '../../../shared/index.ts';
import { inTurn, liveOf, writeEdits } from '../../api/edit/edit-write.ts';
import type { ChangeEvent } from '../../api/requests/change-schemas.ts';
import type { ApiDeps } from '../../api/routes.ts';
import { readRequests, type StoredChange, type StoredRequest } from '../request-file.ts';
import { requestsOf } from '../requests.ts';
import { type Leads, openLeads } from './leads.ts';

const LAYOUT = 'md/layout.md';

/** The texts after `ops` (what a change of a message is kept as); `null`: one does not fit. */
function textsAfter(
  texts: ReadonlyMap<string, string>,
  ops: readonly EditOp[],
): Map<string, string> | null {
  const next = new Map(texts);
  for (const op of ops) {
    if (op.op === 'moveSection') {
      const moved = moveSectionBlock(next.get(LAYOUT) ?? '', op.section, op.after);
      if (moved === null) return null;
      next.set(LAYOUT, moved);
      continue;
    }
    if (op.op !== 'patch' && op.op !== 'file') return null;
    const text = next.get(op.file);
    if (text === undefined) return null;
    if (op.op === 'patch') {
      const made = applyHunks(text, op.hunks);
      if ('conflict' in made) return null;
      next.set(op.file, made.text);
    } else {
      if (op.text === null || hashOf(text) !== op.before) return null;
      next.set(op.file, op.text);
    }
  }
  return next;
}

/**
 * The files already read as before the changes (the person took them back with Ctrl+Z): making the
 * changes again and taking them back gives the same texts, while the other way round does not.
 */
function readsAsBefore(
  drafts: DraftStore,
  at: { slug: string; version: number },
  ops: readonly EditOp[],
  inverse: readonly EditOp[],
): boolean {
  const texts = new Map<string, string>();
  for (const op of inverse) {
    if (op.op !== 'patch' && op.op !== 'file') continue;
    const text = drafts.readText(at.slug, `${versionFolder(at.version)}/${op.file}`);
    if (text !== undefined) texts.set(op.file, text);
  }
  const same = (...steps: EditOp[]): boolean => isDeepStrictEqual(textsAfter(texts, steps), texts);
  return same(...ops, ...inverse) && !same(...inverse, ...ops);
}

/** Puts links and addresses back in memory; false when one leads elsewhere since. */
function leadsBack(leads: Leads, newestFirst: readonly StoredChange[]): boolean {
  for (const change of newestFirst) {
    for (const { element, to, before } of change.links.toReversed()) {
      const id = leads.nameNow(element, change);
      const now = leads.linkOf(id);
      if (isDeepStrictEqual(now, before)) continue;
      if (!isDeepStrictEqual(now, to)) return false;
      leads.link(id, before);
    }
    for (const { flow, path, to, before } of change.routes.toReversed()) {
      const now = leads.routeOf(flow, path);
      if (isDeepStrictEqual(now, before)) continue;
      if (!isDeepStrictEqual(now, to)) return false;
      leads.route(flow, path, before);
    }
  }
  return true;
}

/**
 * Puts back `changes` of a message, the newest first. Call it in the draft's turn (`inTurn`).
 * Throws `REQUEST_UNDO_STALE`, with nothing written, when a changed place was edited since.
 */
export async function putBack(
  deps: ApiDeps,
  slug: string,
  request: StoredRequest,
  changes: readonly StoredChange[],
): Promise<void> {
  const newestFirst = changes.toReversed();
  const stale = (): KitvasError => new KitvasError('REQUEST_UNDO_STALE', { id: request.id });
  // Tried in memory first: the files are written only when the links can go back too.
  if (!leadsBack(openLeads(deps, slug), newestFirst)) throw stale();

  const inverse = newestFirst.flatMap((change) => change.inverse);
  const version = latestVersion(loadDraft(deps.drafts, slug));
  const made = changes.flatMap((change) => change.ops);
  if (inverse.length > 0 && !readsAsBefore(deps.drafts, { slug, version }, made, inverse)) {
    const input = { slug, version, ops: inverse, etags: {} };
    const outcome = await writeEdits(deps, input, request.tab ?? undefined);
    if (outcome.outcome !== 'applied') throw stale();
    const live = await liveOf(deps, slug, inverse, outcome);
    deps.events.publish('change', {
      slug,
      request: request.id,
      tab: request.tab,
      undo: true,
      first: true,
      ops: inverse,
      outcome: { ...outcome, live },
    } satisfies ChangeEvent);
  }
  // Opened again: the write may have started a version and given elements their old ids.
  const leads = openLeads(deps, slug);
  leadsBack(leads, newestFirst);
  leads.save();
}

/** Puts back everything message `id` changed; see `putBack`. Marks nothing. */
export async function undoMessage(deps: ApiDeps, id: string): Promise<void> {
  const requests = requestsOf(deps);
  const { slug } = requests.locate(id);
  await inTurn(deps.drafts, slug, async () => {
    // Read in the turn: a change that was being made is among them.
    const { request } = requests.locate(id);
    await putBack(deps, slug, request, request.changes);
  });
}

/** The messages `request` goes on from, the nearest first. */
function followed(requests: readonly StoredRequest[], request: StoredRequest): StoredRequest[] {
  const before: StoredRequest[] = [];
  let at = request.follows;
  while (at !== null) {
    const id = at;
    const one = requests.find((each) => each.id === id);
    if (one === undefined) break;
    before.push(one);
    at = one.follows;
  }
  return before;
}

/** Keep takes the undecided messages before it along; Undo puts back this one alone. */
export async function decide(deps: ApiDeps, id: string, keep: boolean): Promise<'kept' | 'undone'> {
  const requests = requestsOf(deps);
  if (!keep) {
    await undoMessage(deps, id);
    requests.decided([id], 'undone');
    return 'undone';
  }
  const { slug, request } = requests.locate(id);
  const before = followed(readRequests(deps.drafts, slug), request);
  const undecided = before.filter((one) => one.decision === null).map((one) => one.id);
  requests.decided([id, ...undecided], 'kept');
  return 'kept';
}
