// One element of a draft carried out of its page and back, as the editor does it (plan 31): the
// ops of `client/studio/edit/board/across.ts`, applied by the server's own `applyEdits`, undone,
// and carried out again to be put back. Each step checks what it must give and says where it did
// not. The sweep test (`test/edit/apply/carry-sweep.sweep.ts`) runs it on its fixture, and
// `scripts/carry-sweep.ts` on the fixture or a person's own draft, with a browser.

import { join } from 'node:path';
import {
  carriedAs,
  isFixed,
  outOps,
  putBackOps,
  readsUnder,
  thingsOut,
} from '../../client/studio/edit/board/across.ts';
import { thingChildren, thingRoot } from '../../client/studio/edit/board/board-ops.ts';
import { putBackOrigin } from '../../client/studio/edit/board/origin.ts';
import {
  type DraftStore,
  latestVersion,
  loadDraft,
  parseBoard,
  thingFiles,
  versionFolder,
} from '../../src/drafts/index.ts';
import {
  type ApplyEditsDeps,
  applyEdits,
  type EditCompiler,
  type EditOp,
  type EditResult,
  type Refusal,
  readStructure,
  type StructureEntryView,
  type StructureView,
  sectionScss,
  sourceFiles,
} from '../../src/edit/index.ts';
import type { KitStore } from '../../src/kit/index.ts';
import {
  BOARD_FILE,
  type CopyRead,
  kebab,
  PLUGIN_ROOT,
  type Thing,
} from '../../src/shared/index.ts';
import { etagOf } from '../../src/studio/http/etag.ts';

/** The gate test's draft: one version written as the makers write, on the built-in kit. */
export const FIXTURE = {
  slug: 'sweep',
  title: 'Billing overview',
  kit: { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) },
  version: join(PLUGIN_ROOT, 'test', 'fixtures', 'drafts', 'sweep', 'v1'),
};

/** A draft the sweep carries elements of, and the files every step compares, as at the start. */
export type SweepDraft = {
  drafts: DraftStore;
  kits: KitStore;
  compiler: EditCompiler;
  slug: string;
  /** By path inside the version; a thing's files are never among them. */
  start: Readonly<Record<string, string>>;
};

/** What the server does with the element (`carriedAs`). */
export type Carried = 'move' | 'row' | 'copy';

/** A step that did not give what it must: which one, and what it found. */
export type Failure = { step: string; detail: string };

export type Outcome = {
  id: string;
  how: Carried;
  /** The first refusal the server answered to the carry out. */
  refused: Refusal | null;
  /** The thing the element went into, with its home when it keeps one. */
  thing: Thing | null;
  failures: Failure[];
};

/** More checks while the element is out (the browser sweep's), after step 3. */
export type AfterOut = (out: {
  entry: StructureEntryView;
  how: Carried;
  thing: Thing;
  /** The element the thing's component returns, as the structure reads it after the carry. */
  root: string;
  /** The structure before the carry. */
  structure: StructureView;
}) => Promise<Failure[]>;

/** What the frame measured of an element: its thing is as wide as its `room` (`thingsOut`). */
const BOX = { x: 0, y: 0, width: 320, height: 48 };
/** The width of the card the element was taken from. */
export const CARD = 1280;

const versionOf = (sweep: SweepDraft): number => latestVersion(loadDraft(sweep.drafts, sweep.slug));

const textAt = (sweep: SweepDraft, version: number, file: string): string | undefined =>
  sweep.drafts.readText(sweep.slug, `${versionFolder(version)}/${file}`);

/** A file of the latest version; `undefined` when it is not there. */
export const textOf = (sweep: SweepDraft, file: string): string | undefined =>
  textAt(sweep, versionOf(sweep), file);

/** The editor's map of the draft as it is now. */
export const structureOf = (sweep: SweepDraft): Promise<StructureView> =>
  readStructure(
    { drafts: sweep.drafts, kits: sweep.kits, compiler: sweep.compiler, etag: etagOf },
    sweep.slug,
  );

/** The elements of the page: what is on the board already is not carried out of a card. */
export const pageElements = (structure: StructureView): StructureEntryView[] =>
  structure.elements.filter((entry) => !entry.id.startsWith('board/'));

/** The first line where two texts of `file` part, as a failure says it. */
export function firstDifference(
  file: string,
  want: string | undefined,
  got: string | undefined,
): string {
  if (want === undefined) return `${file} is there, and should not be`;
  if (got === undefined) return `${file} is gone`;
  const wanted = want.split('\n');
  const found = got.split('\n');
  for (let line = 0; line < Math.max(wanted.length, found.length); line += 1) {
    if (wanted[line] === found[line]) continue;
    const was = JSON.stringify(wanted[line] ?? null);
    return `${file}:${line + 1}: want ${was}, got ${JSON.stringify(found[line] ?? null)}`;
  }
  return `${file} differs`;
}

/** The files a step compares: the start's, the board, and the two of each thing. */
function compared(sweep: SweepDraft, things: readonly string[]): string[] {
  const own = things.flatMap((name) => {
    const { tsx, scss } = thingFiles(name);
    return [tsx, scss];
  });
  return [...new Set([...Object.keys(sweep.start), BOARD_FILE, ...own])];
}

/** Each compared file that is not as it was at the start, by its first line that differs. */
export function changes(sweep: SweepDraft, things: readonly string[]): string[] {
  const version = versionOf(sweep);
  return compared(sweep, things).flatMap((file) => {
    const want = sweep.start[file];
    const got = textAt(sweep, version, file);
    // A board that lost its last thing stays, holding nothing.
    const emptied =
      file === BOARD_FILE && want === undefined && parseBoard(got).things.length === 0;
    return want === got || emptied ? [] : [firstDifference(file, want, got)];
  });
}

/** Every compared file written back as it was at the start; the things' files go. */
export function resetDraft(sweep: SweepDraft, things: readonly string[]): void {
  const version = versionOf(sweep);
  const files = compared(sweep, things)
    .filter((file) => textAt(sweep, version, file) !== sweep.start[file])
    .map((file) => ({
      relPath: `${versionFolder(version)}/${file}`,
      text: sweep.start[file] ?? null,
    }));
  if (files.length > 0) sweep.drafts.replaceAll(sweep.slug, files);
}

function depsOf(sweep: SweepDraft): ApplyEditsDeps {
  const { drafts, compiler, kits } = sweep;
  return {
    drafts,
    compiler,
    kits,
    now: () => new Date(),
    etag: etagOf,
    sectionScss: (slug, version, file) => sectionScss(drafts, slug, version, file),
  };
}

/** One request at the version the editor shows, with the ETags of the files it read. */
function send(sweep: SweepDraft, ops: EditOp[]): Promise<EditResult> {
  const version = versionOf(sweep);
  const files = new Set([
    ...Object.keys(sweep.start),
    ...sourceFiles(sweep.drafts, sweep.slug, version),
  ]);
  const etags = Object.fromEntries(
    [...files].flatMap((file): [string, string][] => {
      const text = textAt(sweep, version, file);
      return text === undefined ? [] : [[file, etagOf(text)]];
    }),
  );
  return applyEdits(depsOf(sweep), { slug: sweep.slug, version, ops, etags, anyway: true });
}

/** What a request answered that did not apply. */
function answered(result: EditResult): string {
  if (result.outcome === 'refused') {
    return `refused ${result.refusals.map((one) => `${one.reason} (op ${one.index})`).join(', ')}`;
  }
  if (result.outcome === 'conflict') return `conflict (${result.reason}) in ${result.file}`;
  return 'applied';
}

const CLASS_ATTRIBUTE = /className="([^"]*)"/g;

/** The classes a TSX text writes in a string `className`, each once. */
function classesIn(text: string): string[] {
  const names = [...text.matchAll(CLASS_ATTRIBUTE)].flatMap((match) =>
    (match[1] ?? '').split(/\s+/),
  );
  return [...new Set(names.filter((name) => name !== ''))];
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A rule whose selector is the class alone, at the top or nested in another rule. */
const ruleOf = (name: string): RegExp =>
  new RegExp(`(?:^|[{};])\\s*\\.${escaped(name)}\\s*\\{`, 'm');

/**
 * Step 3: the thing's file has one returned root, which holds the element alone (what came along
 * may draw elements above it, so it is read, never taken by its place or its name); the element
 * left its section (a move or a row) or not (a copy); the thing's sheet has a rule of every class
 * its file writes (the element's and those of what came along) whose rule the section's sheet had.
 */
function thingProblems(
  sweep: SweepDraft,
  entry: StructureEntryView,
  how: Carried,
  thing: Thing,
  now: StructureView,
): string[] {
  const { tsx, scss } = thingFiles(thing.name);
  const problems: string[] = [];
  const roots = now.elements.filter((one) => one.file === tsx && one.returned);
  if (roots.length !== 1) {
    const ids = roots.map((one) => one.id).join(', ') || 'none';
    problems.push(`${tsx}: the thing's file has ${roots.length} returned roots (${ids}), not one`);
  }
  // A thing that stands the element in its ancestors names it (`held`); else its root holds it.
  const written = parseBoard(textOf(sweep, BOARD_FILE)).things.find(
    (one) => one.name === thing.name,
  )?.held;
  const held =
    written === undefined
      ? thingChildren(now, thing.name)
      : now.elements.filter((one) => one.id === written);
  if (held.length !== 1 || held[0]?.tag !== entry.tag) {
    const ids = held.map((one) => one.id).join(', ') || 'nothing';
    problems.push(`the thing's returned root holds ${ids}, not one ${entry.tag}`);
  }
  const left = textOf(sweep, entry.file) !== sweep.start[entry.file];
  if (how === 'copy' && left) problems.push(`${entry.file} changed: a copy leaves it`);
  if (how !== 'copy' && !left) problems.push(`${entry.file} is as it was after a ${how}`);
  const sheet = sectionScss(sweep.drafts, sweep.slug, versionOf(sweep), entry.file);
  const was = sheet === null ? undefined : sweep.start[sheet];
  const own = textOf(sweep, scss) ?? '';
  for (const name of classesIn(textOf(sweep, tsx) ?? '')) {
    const rule = ruleOf(name);
    if (name === kebab(thing.name) || was === undefined || !rule.test(was)) continue;
    if (!rule.test(own)) problems.push(`${scss} has no rule of .${name}, which ${sheet} has`);
  }
  return problems;
}

/** What the page drew of an element: its first copy's values, how wide it stands, how many times. */
export type OnPage = { reads: readonly CopyRead[]; room: number; times: number };

/** Put back of a detached copy: the thing's element `id` over its original; `null` without one. */
const overOrigin = (thing: Thing, id: string): EditOp[] | null =>
  thing.origin === undefined ? null : putBackOrigin(thing, id);

/**
 * Steps 1 to 5 for one element of the draft, whose files are as `sweep.start` says: the ops the
 * editor sends for a drag out of its card (its first copy in each list around it), the request,
 * the thing it made, the undo, and the Put back of a thing that keeps a home. A refusal ends it
 * without a failure: whether it was right is the caller's to judge.
 */
export async function sweepElement(
  sweep: SweepDraft,
  entry: StructureEntryView,
  structure: StructureView,
  afterOut?: AfterOut,
  page: OnPage = { reads: [], room: BOX.width, times: 1 },
): Promise<Outcome> {
  const path = entry.lists?.length ? entry.lists.map(() => 0) : undefined;
  const how = carriedAs(entry.id, path, structure);
  const outcome: Outcome = { id: entry.id, how, refused: null, thing: null, failures: [] };
  const fail = (step: string, detail: string): Outcome => {
    outcome.failures.push({ step, detail });
    return outcome;
  };
  // 1. The thing and the ops, as a drag out of the card makes them.
  const taken = parseBoard(sweep.start[BOARD_FILE]).things.map((one) => one.name);
  const asOps = (copy: boolean, refused: boolean) => {
    const [thing] = thingsOut({
      ids: [entry.id],
      boxes: [{ ...BOX, room: page.room }],
      at: { x: 40, y: 40 },
      card: CARD,
      copy,
      path,
      structure,
      taken,
      placeAt: (at) => at,
    });
    const reads = readsUnder([entry.id], page.reads, structure, refused);
    const ops = thing === undefined ? [] : outOps([entry.id], [thing], copy, path, reads);
    return { thing, ops };
  };
  // A part drawn more than once, in no list named around it, or one the server cannot move
  // (`isFixed`), leaves as a copy that keeps its original, with the values of the copy the page
  // drew first; its ancestors' values go `around`, as the studio's.
  let detached = how === 'move' && (page.times > 1 || isFixed(entry.id, structure));
  let { thing, ops } = asOps(detached, false);
  if (thing === undefined) return fail('out', 'thingsOut made no thing');
  // 2. Out; one whose move the server refuses leaves as such a copy too.
  let out = await send(sweep, ops);
  if (out.outcome === 'refused' && !detached) {
    detached = true;
    ({ thing = thing, ops } = asOps(true, true));
    out = await send(sweep, ops);
  }
  const as: Carried = detached ? 'copy' : how;
  outcome.how = as;
  outcome.thing = thing;
  if (out.outcome === 'refused') {
    outcome.refused = out.refusals[0]?.reason ?? null;
    return outcome;
  }
  if (out.outcome !== 'applied') return fail('out', answered(out));
  // A copy that keeps its original has it on the board (`origin`), literals written or none: Put
  // back writes it over that original.
  const { name } = thing;
  const written = parseBoard(textOf(sweep, BOARD_FILE)).things.find((one) => one.name === name);
  const over = written?.origin !== undefined;
  // 3. The thing holds the element under the root it returns, with the rules it needs.
  const now = await structureOf(sweep);
  for (const detail of thingProblems(sweep, entry, as, thing, now)) fail('thing', detail);
  // A thing without a returned root has nothing to be drawn by: step 3 said so. One that holds a
  // name nothing binds does not draw: the browser's checks say so.
  const root = thingRoot(now, thing.name);
  if (afterOut !== undefined && root !== null) {
    // The thing as the board wrote it: its `held` names the element in its ancestors.
    const board = written ?? thing;
    outcome.failures.push(...(await afterOut({ entry, how: as, thing: board, root, structure })));
  }
  // 4. Undo gives every file back.
  const undo = await send(sweep, out.inverse);
  if (undo.outcome !== 'applied') return fail('undo', answered(undo));
  const undone = changes(sweep, [thing.name]);
  if (undone.length > 0) return fail('undo', undone.join('; '));
  // 5. Out again, and Put back by the home the board keeps (the server follows renamed ids), or a
  // detached copy over the original it kept, which gives the section its start text again.
  if (!over && (detached || how === 'copy' || thing.home === undefined)) return outcome;
  const again = await send(sweep, ops);
  if (again.outcome !== 'applied') return fail('out again', answered(again));
  const kept = parseBoard(textOf(sweep, BOARD_FILE)).things.find((one) => one.name === thing.name);
  const later = await structureOf(sweep);
  // The element the thing stands in its ancestors, else the one under its returned root, as the
  // page's Put back takes it.
  const element = kept?.held ?? thingChildren(later, thing.name)[0]?.id;
  const back =
    kept === undefined || element === undefined
      ? null
      : over
        ? overOrigin(kept, element)
        : putBackOps(kept, element, later);
  const where = JSON.stringify((over ? kept?.origin?.id : kept?.home) ?? null);
  if (back === null) return fail('put back', `no place for ${where}`);
  const home = await send(sweep, back);
  if (home.outcome !== 'applied') return fail('put back', answered(home));
  const left = changes(sweep, [thing.name]);
  return left.length > 0 ? fail('put back', left.join('; ')) : outcome;
}
