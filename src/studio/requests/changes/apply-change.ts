// A change an AI tool makes for a person's message. The studio checks it in memory, writes it as an
// edit of the page that asked, keeps what puts it back, and answers what is wrong now and was not
// before. A change that cannot be made writes nothing and answers why, in words the tool can act on.
// Reading, checking and writing run in the draft's turn, so an edit of the person never comes between.

import { lockStates } from '../../../checks/index.ts';
import {
  checkLink,
  checkTarget,
  type DraftStore,
  latestVersion,
  loadDraft,
  locksNow,
  versionFolder,
} from '../../../drafts/index.ts';
import { applyHunks, type EditOp } from '../../../edit/index.ts';
import { KitvasError } from '../../../shared/index.ts';
import { codeFindings, editorOf, inTurn, queued, writeEdits } from '../../api/edit/edit-write.ts';
import type { LiveCodeFinding } from '../../api/edit/live-schemas.ts';
import type {
  ChangeAnswer,
  ChangeEvent,
  ChangeFinding,
  ChangeRequest,
} from '../../api/requests/change-schemas.ts';
import type { ApiDeps } from '../../api/routes.ts';
import { elementsNow } from '../../live/locks.ts';
import type { StoredChange } from '../request-file.ts';
import { requestsOf } from '../requests.ts';
import { type Source, sourcesOf } from './context.ts';
import { openLeads } from './leads.ts';
import { waitMeasured } from './measure-wait.ts';
import { putBack } from './undo.ts';

type Place = { slug: string; version: number };
type Refused = { reason: string };
type Made = { findings: ChangeFinding[]; measure: Promise<ChangeFinding[]> | null };

/** The sources with the hunks in them, or why one does not fit. */
function changedTexts(
  deps: ApiDeps,
  sources: readonly Source[],
  files: NonNullable<ChangeRequest['files']>,
): Map<string, string> | Refused {
  const texts = new Map(sources.map(({ file, text }) => [file, text]));
  for (const { file, hunks } of files) {
    const text = texts.get(file);
    if (text === undefined) return { reason: deps.t('studio.requests.change.file', { file }) };
    const made = applyHunks(text, hunks);
    if ('conflict' in made) return { reason: deps.t('studio.requests.change.hunk', { file }) };
    texts.set(file, made.text);
  }
  return texts;
}

/** Why the new TSX cannot stand: it does not compile, or a locked element is not as it was. */
async function brokenOrLocked(
  deps: ApiDeps,
  { slug, version }: Place,
  written: readonly Source[],
): Promise<string | null> {
  const { drafts, t } = deps;
  const { compiler } = editorOf(deps);
  const files = written.map(({ file }) => file).filter((file) => file.endsWith('.tsx'));
  const texts = new Map(
    written.map(({ file, text }) => [`${versionFolder(version)}/${file}`, text]),
  );
  const changed: DraftStore = {
    ...drafts,
    readText: (of, path) => texts.get(path) ?? drafts.readText(of, path),
  };
  const now = await elementsNow({ drafts: changed, compiler }, slug, version, files);
  if (now.unread.size > 0) return t('studio.edit.props.reason.invalid');
  const locks = locksNow(drafts, slug, version).filter((lock) => files.includes(lock.file));
  const before = await elementsNow({ drafts, compiler }, slug, version, files);
  // Held to the element as it stands: another writer may have changed it since it was locked.
  const standing = lockStates(locks, before.elements).flatMap(({ element }) =>
    element === null ? [] : [{ id: element.id, text: element.source }],
  );
  const lost = lockStates(standing, now.elements).find((lock) => lock.state !== 'same');
  return lost === undefined ? null : `${lost.id}: ${t('studio.requests.locked')}`;
}

/** The findings of `after` that `before` did not have; `renames`: ids the change gave anew. */
function newFindings(
  before: readonly LiveCodeFinding[],
  after: readonly LiveCodeFinding[],
  renames: Readonly<Record<string, string>>,
): LiveCodeFinding[] {
  const key = ({ rule, message, element }: LiveCodeFinding, id = element): string =>
    JSON.stringify([rule, message, id]);
  const known = before.map((one) =>
    key(one, one.element === null ? null : (renames[one.element] ?? one.element)),
  );
  return after.filter((one) => {
    const at = known.indexOf(key(one));
    if (at >= 0) known.splice(at, 1);
    return at < 0;
  });
}

/** Tries the links and addresses in memory; says why one, or the file it is kept in, cannot be. */
function leadsRefusal(deps: ApiDeps, slug: string, change: ChangeRequest): string | null {
  try {
    const leads = openLeads(deps, slug);
    for (const { element, to } of change.links ?? []) {
      checkLink(deps.drafts, slug, element, to);
      leads.link(element, to);
    }
    for (const { flow, path, to } of change.routes ?? []) {
      if (to !== null) checkTarget(deps.drafts, to);
      leads.route(flow, path, to);
    }
    return null;
  } catch (error) {
    if (error instanceof KitvasError) return deps.t(`error.${error.code}`, error.params);
    throw error;
  }
}

async function makeChange(
  deps: ApiDeps,
  id: string,
  change: ChangeRequest,
  part: number,
): Promise<Made | Refused> {
  const requests = requestsOf(deps);
  requests.step(id, 'changing', part);
  const { slug, request } = requests.locate(id);
  const place = { slug, version: latestVersion(loadDraft(deps.drafts, slug)) };

  const sources = await sourcesOf(deps, slug, request);
  const texts = changedTexts(deps, sources, change.files ?? []);
  if ('reason' in texts) return texts;
  const old = sources.filter(({ file, text }) => texts.get(file) !== text);
  const written = old.map(({ file, text }) => ({ file, text: texts.get(file) ?? text }));

  const broken = await brokenOrLocked(deps, place, written);
  if (broken !== null) return { reason: broken };
  const before = await codeFindings(deps, slug, old);
  const live = await codeFindings(deps, slug, written);
  const foreign = newFindings(before, live, {}).find((one) => one.rule === 'ds/foreign-import');
  if (foreign !== undefined) return { reason: foreign.message };
  const refusal = leadsRefusal(deps, slug, change);
  if (refusal !== null) return { reason: refusal };

  const moves: EditOp[] = (change.order ?? []).map(({ section, after }) => ({
    op: 'moveSection',
    section,
    after,
  }));
  const patches: EditOp[] =
    written.length === 0
      ? []
      : (change.files ?? []).map(({ file, hunks }) => ({ op: 'patch', file, hunks }));
  const ops = [...moves, ...patches];
  const answer =
    ops.length === 0
      ? null
      : await writeEdits(deps, { ...place, ops, etags: {} }, request.tab ?? undefined);
  if (answer?.outcome === 'conflict') {
    return { reason: deps.t('studio.requests.change.hunk', { file: answer.file }) };
  }
  if (answer?.outcome === 'refused') {
    const reason = answer.refusals[0]?.reason ?? 'invalid';
    return { reason: deps.t(`studio.edit.props.reason.${reason}`) };
  }
  // A section that stands there already: nothing was written, and a page that kept a step for it
  // could not undo the message.
  const outcome = answer !== null && answer.inverse.length > 0 ? answer : null;

  const renames = outcome?.renames ?? {};
  const leads = openLeads(deps, slug);
  const links = (change.links ?? []).map(({ element, to }) => {
    const now = renames[element] ?? element;
    return { element: now, to, before: leads.link(now, to) };
  });
  const routes = (change.routes ?? []).map(({ flow, path, to }) => {
    return { flow, path, to, before: leads.route(flow, path, to) };
  });
  leads.save();
  if (outcome === null && links.length === 0 && routes.length === 0) {
    return { findings: [], measure: null };
  }

  let measure: Made['measure'] = null;
  if (outcome !== null) {
    // Before the event: a page that is quick answers while this still runs.
    if (request.tab !== null) measure = waitMeasured(id);
    deps.events.publish('change', {
      slug,
      request: id,
      tab: request.tab,
      undo: false,
      first: request.changes.every((one) => one.ops.length === 0),
      ops,
      outcome: { ...outcome, live },
    } satisfies ChangeEvent);
  }
  const kept: StoredChange = {
    // After the write, whose renames the ids of `links` already have.
    at: deps.now().toISOString(),
    version: outcome?.version ?? place.version,
    ops: outcome === null ? [] : ops,
    inverse: outcome?.inverse ?? [],
    links,
    routes,
  };
  try {
    requests.update(id, (now) => ({ ...now, changes: [...now.changes, kept] }));
  } catch (error) {
    // The person stopped the message meanwhile: nothing of it may stay.
    await putBack(deps, slug, request, [kept]);
    throw error;
  }
  const findings = newFindings(before, live, renames)
    .filter((one) => one.severity === 'fix')
    .map(({ rule, message, element }) => ({ rule, message, element, width: null }));
  return { findings, measure };
}

/** The change, written in the draft's turn, and what the page measured of it. */
async function changeAndMeasure(
  deps: ApiDeps,
  id: string,
  change: ChangeRequest,
  part: number,
): Promise<ChangeAnswer> {
  const requests = requestsOf(deps);
  const { slug } = requests.locate(id);
  const made = await inTurn(deps.drafts, slug, () => makeChange(deps, id, change, part));
  if ('reason' in made) return { applied: false, reason: made.reason, findings: [] };
  if (made.measure === null) return { applied: true, reason: null, findings: made.findings };
  requests.step(id, 'checking', part);
  const findings = [...made.findings, ...(await made.measure)];
  return { applied: true, reason: null, findings };
}

/**
 * Makes one change for a taken message; throws `REQUEST_NOT_TAKEN` for any other. The changes of a
 * message run whole, one after another, so each hears what was measured of its own.
 */
export function applyChange(
  deps: ApiDeps,
  id: string,
  change: ChangeRequest,
  part: number,
): Promise<ChangeAnswer> {
  return queued(id, async () => {
    const answer = await changeAndMeasure(deps, id, change, part);
    requestsOf(deps).activity.changed(id, part, answer);
    return answer;
  });
}
