// One element of a draft carried out of its page and back, as the editor does it (plan 31): the
// ops of `client/studio/edit/board/across.ts`, applied by the server's own `applyEdits`, undone,
// and carried out again to be put back. Each step checks what it must give and says where it did
// not. The sweep test (`test/edit/apply/carry-sweep.sweep.ts`) runs it on its fixture, and
// `scripts/carry-sweep.ts` on the fixture or a person's own draft, with a browser.

import { join } from 'node:path';
import {
  boundOf,
  carriedAs,
  outOps,
  putBackOps,
  thingsOut,
} from '../../client/studio/edit/board/across.ts';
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
import { BOARD_FILE, kebab, PLUGIN_ROOT, type Thing } from '../../src/shared/index.ts';
import { etagOf } from '../../src/studio/http/etag.ts';

/** The gate test's draft: one version written as the makers write, on the built-in kit. */
export const FIXTURE = {
  slug: 'sweep',
  title: 'Billing overview',
  kit: { id: 'kitvas-ui', version: '1.2.0', hash: 'b'.repeat(64) },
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
  /** A part of a table or of a drawing: the editor sends nothing for it. */
  bound: 'table' | 'drawing' | null;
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
  /** The structure before the carry. */
  structure: StructureView;
}) => Promise<Failure[]>;

/** The box the frame measured around the element: the thing is that wide (`thingsOut`). */
const BOX = { x: 0, y: 0, width: 320, height: 48 };
/** The width of the card the element was taken from. */
const CARD = 1280;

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
    return want === got ? [] : [firstDifference(file, want, got)];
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
 * Step 3: the thing's root is its file's first element and holds the element alone; the element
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
  const root = `board/${thing.name}:div`;
  const { tsx, scss } = thingFiles(thing.name);
  const problems: string[] = [];
  const first = now.elements.find((one) => one.file === tsx);
  if (first === undefined || first.id !== root || first.parent !== null) {
    problems.push(`${tsx}: its first element is ${first?.id ?? 'none'}, not the root ${root}`);
  }
  const held = now.elements.filter((one) => one.parent === root);
  if (held.length !== 1 || held[0]?.tag !== entry.tag) {
    const ids = held.map((one) => one.id).join(', ') || 'nothing';
    problems.push(`${root} holds ${ids}, not one ${entry.tag}`);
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
): Promise<Outcome> {
  const path = entry.lists?.length ? entry.lists.map(() => 0) : undefined;
  const how = carriedAs(entry.id, path, structure);
  const bound = boundOf([entry.id], structure);
  const outcome: Outcome = { id: entry.id, how, bound, refused: null, thing: null, failures: [] };
  const fail = (step: string, detail: string): Outcome => {
    outcome.failures.push({ step, detail });
    return outcome;
  };
  if (bound !== null) return outcome;
  // 1. The thing and the ops, as a drag out of the card makes them.
  const taken = parseBoard(sweep.start[BOARD_FILE]).things.map((one) => one.name);
  const [thing] = thingsOut({
    ids: [entry.id],
    boxes: [BOX],
    at: { x: 40, y: 40 },
    card: CARD,
    copy: false,
    path,
    structure,
    taken,
    placeAt: (at) => at,
  });
  if (thing === undefined) return fail('out', 'thingsOut made no thing');
  outcome.thing = thing;
  const ops = outOps([entry.id], [thing], false, new Map(), path);
  // 2. Out.
  const out = await send(sweep, ops);
  if (out.outcome === 'refused') {
    outcome.refused = out.refusals[0]?.reason ?? null;
    return outcome;
  }
  if (out.outcome !== 'applied') return fail('out', answered(out));
  // 3. The thing holds the element under its own root, with the rules it needs.
  for (const detail of thingProblems(sweep, entry, how, thing, await structureOf(sweep))) {
    fail('thing', detail);
  }
  if (afterOut !== undefined) {
    outcome.failures.push(...(await afterOut({ entry, how, thing, structure })));
  }
  // 4. Undo gives every file back.
  const undo = await send(sweep, out.inverse);
  if (undo.outcome !== 'applied') return fail('undo', answered(undo));
  const undone = changes(sweep, [thing.name]);
  if (undone.length > 0) return fail('undo', undone.join('; '));
  // 5. Out again, and Put back by the home the board keeps (the server follows renamed ids).
  if (how === 'copy' || thing.home === undefined) return outcome;
  const again = await send(sweep, ops);
  if (again.outcome !== 'applied') return fail('out again', answered(again));
  const kept = parseBoard(textOf(sweep, BOARD_FILE)).things.find((one) => one.name === thing.name);
  const later = await structureOf(sweep);
  const element = later.elements.find((one) => one.parent === `board/${thing.name}:div`);
  const back =
    kept === undefined || element === undefined ? null : putBackOps(kept, element.id, later);
  const where = JSON.stringify(kept?.home ?? null);
  if (back === null) return fail('put back', `no place for the home ${where}`);
  const home = await send(sweep, back);
  if (home.outcome !== 'applied') return fail('put back', answered(home));
  const left = changes(sweep, [thing.name]);
  return left.length > 0 ? fail('put back', left.join('; ')) : outcome;
}
