// How the studio writes an edit: one copy for the editor's own edits (`edit-routes.ts`) and for the
// changes an AI tool makes for a person's message (`src/studio/requests/changes/`). The watcher is
// told first whose write it is, and the code findings of the written files are worded for the answer.

import { type IdEntry, liveCodeFindings, translateFinding } from '../../../checks/index.ts';
import { type DraftStore, loadDraft, versionFolder } from '../../../drafts/index.ts';
import {
  applyEdits,
  type EditCompiler,
  type EditInput,
  type EditOp,
  type EditResult,
  editKit,
  sectionScss,
  sourceFiles,
} from '../../../edit/index.ts';
import { cssVarName, iconPackageOf } from '../../../kit/index.ts';
import { elementIds, readSites } from '../../../render/index.ts';
import { BOARD_FILE, KitvasError } from '../../../shared/index.ts';
import { etagOf } from '../../http/etag.ts';
import type { EditDeps, EditRouteDeps } from './edit-routes.ts';
import type { LiveCodeFinding } from './live-schemas.ts';

/** A version's source files and their ETags, by path. */
type Etags = Record<string, string>;
type SourceText = { file: string; text: string };

/** The editor's compiler and write hooks; a studio started without them answers 500. */
export function editorOf(deps: EditRouteDeps): EditDeps {
  if (deps.edit) return deps.edit;
  throw new KitvasError('INTERNAL', { detail: deps.t('studio.edit.noEditor') });
}

/** What runs or waits last under each key. */
const turns = new Map<string, Promise<unknown>>();

/** Runs one `run` of a key at a time, in the order they were asked. */
export function queued<T>(key: string, run: () => Promise<T>): Promise<T> {
  const turn = (turns.get(key) ?? Promise.resolve()).then(run, run);
  turns.set(key, turn);
  const end = (): void => {
    if (turns.get(key) === turn) turns.delete(key);
  };
  turn.then(end, end);
  return turn;
}

/**
 * Runs one write of a draft at a time, so what `run` reads and checks is still so when it writes:
 * an edit of the person never comes in between.
 */
export const inTurn = <T>(drafts: DraftStore, slug: string, run: () => Promise<T>): Promise<T> =>
  queued(drafts.dir(slug), run);

/**
 * The ETags of every source file of a version, as they are on disk now, and of its board file
 * (plan 30): the board knows an undo that brings that file back by its ETag.
 */
function versionEtags(drafts: DraftStore, slug: string, version: number): Etags {
  const base = versionFolder(version);
  const etags: Etags = {};
  for (const file of [...sourceFiles(drafts, slug, version), BOARD_FILE]) {
    const text = drafts.readText(slug, `${base}/${file}`);
    if (text !== undefined) etags[file] = etagOf(text);
  }
  return etags;
}

/**
 * The hook for `applyEdits`. The first edit of a session copied the whole version just before
 * (a version other than the request's), so the watcher must expect every copied file too, not
 * only the written ones, or it reports the copies as someone else's. A later edit names only
 * its own files: a file Claude changed a moment ago is never taken for the editor's.
 */
const expectWrite =
  (
    drafts: DraftStore,
    hook: NonNullable<EditDeps['beforeWrite']>,
    asked: number,
    tab: string | undefined,
  ) =>
  (slug: string, version: number, etags: Etags): void => {
    const copied = version === asked ? {} : versionEtags(drafts, slug, version);
    hook(slug, version, { ...copied, ...etags }, tab);
  };

/** Applies one edit as a write of `tab`, when a tab asked. Call it in the draft's turn (`inTurn`). */
export async function writeEdits(
  deps: EditRouteDeps,
  input: EditInput,
  tab: string | undefined,
): Promise<EditResult> {
  const edit = editorOf(deps);
  const result = await applyEdits(
    {
      drafts: deps.drafts,
      kits: deps.kits,
      compiler: edit.compiler,
      now: () => deps.now(),
      etag: etagOf,
      sectionScss: (slug, version, tsxFile) => sectionScss(deps.drafts, slug, version, tsxFile),
      ...(edit.beforeWrite
        ? { beforeWrite: expectWrite(deps.drafts, edit.beforeWrite, input.version, tab) }
        : {}),
    },
    input,
  );
  if (result.outcome === 'applied') edit.afterWrite?.(input.slug, result.version, result.etags);
  return result;
}

/** Where the elements of a TSX text are, compiled as the build compiles it. */
async function idsNow(compiler: EditCompiler, { file, text }: SourceText): Promise<IdEntry[]> {
  if (!file.endsWith('.tsx')) return [];
  const code = await compiler.jsxDev(text, file);
  const sites = code === null ? undefined : readSites(code);
  return sites === undefined ? [] : elementIds(file, sites);
}

/** The code findings of these texts of a draft, worded. `owners`: the classes a style edit wrote. */
export async function codeFindings(
  deps: EditRouteDeps,
  slug: string,
  files: readonly SourceText[],
  owners: readonly { className: string; element: string }[] = [],
): Promise<LiveCodeFinding[]> {
  const kit = editKit(deps.kits, loadDraft(deps.drafts, slug).kit.id);
  if (kit === null) return [];
  const { compiler } = editorOf(deps);
  const ids = await Promise.all(files.map((file) => idsNow(compiler, file)));
  const raw = liveCodeFindings({
    files,
    catalog: kit.kit.components,
    helpers: new Set(kit.kit.helpers.map((helper) => helper.name)),
    iconPackage: iconPackageOf(kit.kit),
    tokens: new Set(kit.tokens.map((token) => cssVarName(token.path))),
    sizes: kit.tokens.flatMap((token) =>
      token.type === 'dimension'
        ? [{ name: cssVarName(token.path), value: token.value.value, unit: token.value.unit }]
        : [],
    ),
    ids: ids.flat(),
    owners,
  });
  return raw.map((finding) => {
    const worded = translateFinding(finding, deps.t);
    return {
      rule: worded.rule.slice(0, 80),
      severity: worded.severity,
      file: (worded.file ?? '').slice(0, 200),
      line: Math.max(0, worded.line),
      element: worded.element === null ? null : worded.element.slice(0, 200),
      message: worded.message.slice(0, 1_000),
    };
  });
}

/**
 * Spec 4c, goal 5: the code findings of the files an applied request wrote. The edit is written by
 * then, so a check that cannot run answers none rather than failing the edit.
 */
export async function liveOf(
  deps: EditRouteDeps,
  slug: string,
  ops: readonly EditOp[],
  outcome: { version: number; etags: Etags; renames: Record<string, string> },
): Promise<LiveCodeFinding[]> {
  try {
    const base = versionFolder(outcome.version);
    const files = Object.keys(outcome.etags).flatMap((file) => {
      const text = deps.drafts.readText(slug, `${base}/${file}`);
      return text === undefined ? [] : [{ file, text }];
    });
    const owners = ops.flatMap((op) =>
      op.op === 'setStyle' || op.op === 'removeStyle'
        ? [{ className: op.className, element: outcome.renames[op.id] ?? op.id }]
        : [],
    );
    return await codeFindings(deps, slug, files, owners);
  } catch {
    return [];
  }
}
