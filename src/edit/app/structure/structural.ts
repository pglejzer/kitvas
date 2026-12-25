// The structural ops of an edit request (spec 4b, decisions 2 to 9; plan 14, task B3). Each op
// finds its elements in the request's texts (`request-state.ts`), checks what only the app can
// check (the catalog, the scope rule, interactive nesting), lets the engine splice
// (`apply-structure.ts`), and keeps the result with the kit import made to follow use.

import { loadDraft } from '../../../drafts/index.ts';
import { restoreReads } from '../../domain/carry/literals.ts';
import { readNeeds } from '../../domain/carry/reads.ts';
import type { Place, StructuralOp } from '../../domain/ops.ts';
import type { TreeOp } from '../../domain/structure/apply-structure.ts';
import { returnedAt } from '../../domain/structure/returned.ts';
import { childrenOf, elementSpan, parentOf } from '../../domain/structure/subtree.ts';
import { readTag } from '../../domain/tsx/apply-tsx.ts';
import { indentAt, reindent, sourceIndent } from '../../domain/tsx/format.ts';
import type { Span } from '../../domain/types.ts';
import { catalogComponent } from '../edit-state.ts';
import {
  accepts,
  commit,
  type Found,
  inInteractive,
  interactive,
  interactiveIn,
  kitNamesOf,
  kitOf,
  locate,
  locateSpan,
  type OpResult,
  type Stop,
  same,
  startOf,
  stateOf,
  type Work,
  whole,
} from '../request-state.ts';
import { copyRules, holdIn, joinNeeds, moveAcross, standingOf, withNeeds } from './across.ts';
import { applyBoardOp } from './board.ts';
import { checkPaste, copyNeeds, moveNeeds } from './carry.ts';
import { detach } from './detach.ts';
import { engine, keep, type Ready } from './engine.ts';
import { applyListOp } from './list-ops.ts';
import { keepOnThing } from './renamed.ts';
import { replaceNeeds } from './replace-scope.ts';
import { replaceTagOpen } from './replace-tag.ts';
import { resolveReset } from './reset.ts';
import { isThingFile, thingOfFile } from './section-files.ts';
import { applySectionOp } from './sections.ts';
import { drawnWithProps } from './structure.ts';

/** The element ops and the section ops; `patch` and `file` are the pipeline's own. */
export type ShapeOp = Exclude<StructuralOp, { op: 'patch' | 'file' }>;
type OpOf<K extends ShapeOp['op']> = Extract<ShapeOp, { op: K }>;

/**
 * The anchor's text made ready for `subtree` at `place` (decision 6): a child goes inside only an
 * element that accepts one, a self-closing one is opened first (the engine leaves that to the
 * app, which has the catalog), and an interactive element never lands inside an interactive one.
 */
function prepare(work: Work, anchor: Found, place: Place, subtree: string): Ready | Stop {
  const { loaded } = kitOf(work);
  const inside = place === 'first' || place === 'last';
  const around = inside ? anchor.at : parentOf(anchor.text, anchor.at);
  const nested =
    interactiveIn(loaded, subtree, whole(subtree)) && inInteractive(loaded, anchor.text, around);
  if (nested) return { refused: 'nested-interactive' };
  const view = inside ? readTag(anchor.text, anchor.at) : 'not-found';
  // Beside the anchor, or inside a fragment (no tag to read): the engine decides.
  if (typeof view === 'string') return { text: anchor.text, moved: same };
  if (!accepts(loaded, view.name)) return { refused: 'not-accepted' };
  const { start, end } = view.span;
  const tag = anchor.text.slice(start, end);
  const close = tag.search(/[ \t]*\/>$/);
  if (!view.selfClosing || close < 0) return { text: anchor.text, moved: same };
  // `<Card />` becomes `<Card></Card>`; only the end of its tag changes.
  const opened = `${tag.slice(0, close)}></${view.name}>`;
  const text = anchor.text.slice(0, start) + opened + anchor.text.slice(end);
  const cut = start + close;
  const shift = opened.length - tag.length;
  return { text, moved: (old) => (old < cut ? old : old < end ? null : old + shift) };
}

/** The components of `file` the draft draws with its own props. */
const drawnIn = (work: Work, file: string): string[] =>
  drawnWithProps(file, loadDraft(work.deps.drafts, work.slug).craft?.name);

async function moveElement(work: Work, index: number, op: OpOf<'moveElement'>): Promise<OpResult> {
  const target = await locate(work, op.id);
  if (!('at' in target)) return target;
  const anchor = await locate(work, op.anchor);
  if (!('at' in anchor)) return anchor;
  const span = elementSpan(target.text, target.at);
  if (span === null) return { refused: 'not-found' };
  // What the subtree reads comes along where it lands (decision 6, plan 31).
  const across = target.file !== anchor.file;
  const drawnWith = drawnIn(work, target.file);
  const needs = moveNeeds({
    text: target.text,
    subtree: span,
    here: across ? null : anchor.at,
    path: op.path,
    kitNames: kitOf(work).names,
    drawnWith,
  });
  if (needs !== null && 'refused' in needs) return needs;
  const ready = prepare(work, anchor, op.place, target.text.slice(span.start, span.end));
  if (!('moved' in ready)) return ready;
  if (across) {
    return needs === null
      ? { refused: 'not-found' }
      : moveAcross(work, index, op, { target, anchor, span, ready, needs, drawnWith });
  }
  const from = ready.moved(target.at);
  if (from === null) return { refused: 'not-found' };
  const tree: TreeOp = { op: 'moveElement', place: op.place, hash: op.hash, gap: op.gap };
  const moved = engine(target.file, ready.text, { target: from, anchor: anchor.at }, tree, work);
  if (!('moved' in moved)) return moved;
  // Into another function of its file: the element's new place is where its names go.
  const landed = moved.moved(from);
  const applied = needs === null || landed === null ? moved : { ...moved, created: [landed] };
  const brought = needs === null ? moved : withNeeds(applied, needs, target.file, target.file);
  if (!('moved' in brought)) return brought;
  keep(work, target.file, index, { ...brought, created: [] }, false, ready.moved);
  return 'done';
}

/**
 * The source an insert or a replace writes, from exactly one of its fields: `source` as given, or
 * the element `of` names as it stands, of any length, which is then the `original`.
 */
async function givenSource(
  work: Work,
  op: OpOf<'insertElement' | 'replaceElement'>,
): Promise<{ source: string; original: (Found & { span: Span }) | null } | Stop> {
  if (op.of === undefined) {
    return op.source === undefined ? { refused: 'invalid' } : { source: op.source, original: null };
  }
  if (op.source !== undefined) return { refused: 'invalid' };
  const original = await locateSpan(work, op.of);
  if (!('at' in original)) return original;
  return { source: original.text.slice(original.span.start, original.span.end), original };
}

async function insertElement(
  work: Work,
  index: number,
  op: OpOf<'insertElement'>,
): Promise<OpResult> {
  const anchor = await locate(work, op.anchor);
  if (!('at' in anchor)) return anchor;
  const given = await givenSource(work, op);
  if (!('source' in given)) return given;
  const { original } = given;
  // `detached` is a copy of one drawn copy of `of`.
  if (op.detached !== undefined && original === null) return { refused: 'invalid' };
  // The scope rule (decision 6): a duplicate in its own function may read what that function
  // has, a copy brings what it reads from the file it came from (plan 31), and any other source
  // names only kit components, HTML tags and literals.
  const target = { text: anchor.text, at: anchor.at };
  const kitNames = kitOf(work).names;
  const from = original?.file ?? op.from;
  const drawnWith = from === undefined ? [] : drawnIn(work, from);
  // A detached copy holds the values of the copy the person pressed where its names cannot come.
  const copy =
    op.detached === undefined || original === null
      ? null
      : await detach(work, original, op.detached.reads, op.path, drawnWith);
  if (copy !== null && !('source' in copy)) return copy;
  // The copy as it is read where it stands: literalized when detached, else as written.
  const read = copy ?? original;
  // A copy from the page into a thing stands in its original's ancestors (plan 47), as a move does.
  const stood =
    original === null || isThingFile(original.file) || !isThingFile(anchor.file)
      ? null
      : { file: original.file, text: (copy ?? original).text, at: original.at };
  const stand = stood === null ? null : await standingOf(work, stood, op.around, drawnWith);
  if (stand !== null && !('open' in stand)) return stand;
  const element = copy?.source ?? given.source;
  const source = stand === null ? element : stand.open + element + stand.close;
  const refusal = checkPaste(source, kitNames, target);
  const fromText = from === undefined ? null : stateOf(work, from).text;
  const { path } = op;
  const needs =
    refusal === null || refusal === 'invalid' || fromText === null
      ? null
      : read !== null
        ? readNeeds({ text: read.text, span: read.span, path, kitNames, drawnWith })
        : copyNeeds({ fromText, source, path, kitNames, drawnWith });
  if (refusal !== null && needs === null) return { refused: refusal };
  if (needs !== null && 'refused' in needs) return needs;
  const brings = needs === null || stand === null ? needs : joinNeeds(needs, stand.needs);
  const ready = prepare(work, anchor, op.place, source);
  if (!('moved' in ready)) return ready;
  const put: TreeOp = { op: 'insertElement', place: op.place, source };
  const placed = engine(anchor.file, ready.text, { anchor: anchor.at }, put, work);
  if (!('moved' in placed)) return placed;
  const home = from ?? anchor.file;
  const inserted = brings === null ? placed : withNeeds(placed, brings, home, anchor.file);
  if (!('moved' in inserted)) return inserted;
  // A copy from another section brings its class rules. Its own section keeps them: the copied
  // element may still use them there, and after a cut an unused rule harms nothing.
  const landed = { file: anchor.file, applied: inserted };
  const rules = home === anchor.file ? [] : copyRules(work, home, landed, source, brings);
  if (!Array.isArray(rules)) return rules;
  // In its skeleton, the copy is the element made, not the skeleton's top.
  const held =
    stand === null
      ? undefined
      : await holdIn(work, index, anchor.file, inserted, { source, open: stand.open });
  const made = held === undefined ? inserted : { ...inserted, created: [held] };
  keep(work, anchor.file, index, made, true, ready.moved);
  for (const rule of rules) commit(work, rule.file, index, rule.text, same);
  // `detached` keeps the origin, also with no literal, so Put back finds the original (plan 47).
  if (copy !== null && op.of !== undefined) {
    keepOnThing(work, index, anchor.file, { origin: { id: op.of, reads: copy.replaced } });
  }
  return 'done';
}

/**
 * A thing is one box (ADR 0104): whether `target` is the root a thing's component returns and
 * holds more than one element, so that without it the thing would return a fragment.
 */
function holdsMany(target: Found): boolean {
  const thing = thingOfFile(target.file);
  if (thing === null || !returnedAt(target.text, target.at, thing)) return false;
  const children = childrenOf(target.text, target.at) ?? [];
  return children.filter((child) => child.kind === 'element').length > 1;
}

/** An op on one element that needs nothing but the engine: remove, unwrap. */
async function treeOp(work: Work, index: number, id: string, op: TreeOp): Promise<OpResult> {
  const target = await locate(work, id);
  if (!('at' in target)) return target;
  if (op.op === 'unwrapElement' && holdsMany(target)) return { refused: 'thing-root' };
  const applied = engine(target.file, target.text, { target: target.at }, op, work);
  if (!('moved' in applied)) return applied;
  keep(work, target.file, index, applied, false);
  return 'done';
}

async function wrapElements(
  work: Work,
  index: number,
  op: OpOf<'wrapElements'>,
): Promise<OpResult> {
  const first = await locate(work, op.first);
  if (!('at' in first)) return first;
  const last = await locate(work, op.last);
  if (!('at' in last)) return last;
  if (first.file !== last.file) return { refused: 'not-siblings' };
  const { loaded } = kitOf(work);
  const name = /^<([A-Za-z][\w.]*)/.exec(op.open.trim())?.[1];
  if (name === undefined) return { refused: 'invalid' };
  if (/^[A-Z]/.test(name) && catalogComponent(loaded, name) === null) {
    return { refused: 'unknown-component' };
  }
  if (!accepts(loaded, name)) return { refused: 'not-accepted' };
  const range = { start: first.at, end: elementSpan(last.text, last.at)?.end ?? first.at };
  const nested =
    interactiveIn(loaded, first.text, range) ||
    inInteractive(loaded, first.text, parentOf(first.text, first.at));
  if (interactive(loaded, name) && nested) return { refused: 'nested-interactive' };
  const tree: TreeOp = { op: 'wrapElements', open: op.open, hash: op.hash };
  const applied = engine(first.file, first.text, { first: first.at, last: last.at }, tree, work);
  if (!('moved' in applied)) return applied;
  keep(work, first.file, index, applied, true);
  return 'done';
}

async function replaceTag(work: Work, index: number, op: OpOf<'replaceTag'>): Promise<OpResult> {
  const target = await locate(work, op.id);
  if (!('at' in target)) return target;
  const { loaded } = kitOf(work);
  const view = readTag(target.text, target.at);
  if (typeof view === 'string') return { refused: view };
  const to = catalogComponent(loaded, op.tag);
  if (to === null) return { refused: 'unknown-component' };
  const made = replaceTagOpen(view, catalogComponent(loaded, view.name), to, op.tag, target.text);
  if ('refused' in made) return { refused: made.refused };
  const end = elementSpan(target.text, target.at)?.end ?? view.span.end;
  const nested =
    interactiveIn(loaded, target.text, { start: target.at + 1, end }) ||
    inInteractive(loaded, target.text, parentOf(target.text, target.at));
  if (interactive(loaded, op.tag) && nested) return { refused: 'nested-interactive' };
  const tree: TreeOp = { op: 'replaceOpen', open: made.open, hash: op.hash };
  const applied = engine(target.file, target.text, { target: target.at }, tree, work);
  if (!('moved' in applied)) return applied;
  // The same element under another tag, at the same `<`: the selection follows it.
  const spot = work.track.get(op.id);
  if (spot) work.track.set(op.id, { ...spot, tag: op.tag, own: false });
  work.dropped.push(...made.dropped.filter((prop) => !work.dropped.includes(prop)));
  keep(work, target.file, index, applied, false);
  return 'done';
}

async function replaceElement(
  work: Work,
  index: number,
  op: OpOf<'replaceElement'>,
): Promise<OpResult> {
  const target = await locate(work, op.id);
  if (!('at' in target)) return target;
  const given = await givenSource(work, op);
  if (!('source' in given)) return given;
  const { loaded, names } = kitOf(work);
  const place = { text: target.text, at: target.at };
  // Put back of a detached copy (the thing's element `of`): its unchanged literals read what the
  // original read again. The copy moves to the original's depth first, where its records' lines
  // were written.
  const depth = indentAt(target.text, target.at);
  const moved = reindent(given.source, sourceIndent(given.source), depth);
  const source = restoreReads(moved, op.restore ?? []);
  const refusal = checkPaste(source, names, place);
  // Spec 4d (bring back, kit suggestions): a source that stands where an element stood may read
  // what the file has there. The paste rule's refusal stays when a name is still missing.
  if (refusal !== null) {
    const needs = refusal === 'invalid' ? null : replaceNeeds(source, names, place);
    if (needs === null || needs.missing.length > 0) return { refused: refusal };
  }
  const around = parentOf(target.text, target.at);
  const nested =
    interactiveIn(loaded, source, whole(source)) && inInteractive(loaded, target.text, around);
  if (nested) return { refused: 'nested-interactive' };
  const tree: TreeOp = { op: 'replaceElement', source, hash: op.hash };
  const applied = engine(target.file, target.text, { target: target.at }, tree, work);
  if (!('moved' in applied)) return applied;
  keep(work, target.file, index, applied, true);
  return 'done';
}

/** The element as the session started with it (decision 15), found through the rename log. */
async function resetElement(
  work: Work,
  index: number,
  op: OpOf<'resetElement'>,
): Promise<OpResult> {
  // The id as the editor sent it: the log leads it back to the session's start (task B2).
  const { drafts, compiler } = work.deps;
  const reset = await resolveReset({ drafts, compiler }, work.slug, work.version, op.id);
  if ('refused' in reset) return { refused: reset.refused };
  const target = await locate(work, op.id);
  if (!('at' in target)) return target;
  // The start's source is a raw slice: its later lines move to the element's depth now.
  const depth = indentAt(target.text, target.at);
  const source = reindent(reset.source, sourceIndent(reset.source), depth);
  const tree: TreeOp = { op: 'replaceElement', source, hash: op.hash };
  const applied = engine(target.file, target.text, { target: target.at }, tree, work);
  if (!('moved' in applied)) return applied;
  // Not `created`: it is the element the session started with, so a later reset still finds it.
  keep(work, target.file, index, applied, false);
  return 'done';
}

/** `moveSection`, `insertSection`, `removeSection`: the layout and section files (task B5). */
async function sectionOp(
  work: Work,
  index: number,
  op: OpOf<'moveSection' | 'insertSection' | 'removeSection'>,
): Promise<OpResult> {
  const deps = { drafts: work.deps.drafts, kitNames: (slug: string) => kitNamesOf(work, slug) };
  // `undefined` for a file that is not there, also one an earlier op of the request removed.
  const current = (file: string): string | undefined => stateOf(work, file).text ?? undefined;
  const result = applySectionOp(deps, work.slug, work.version, op, current);
  if ('refused' in result) return { refused: result.refused };
  for (const { file, text } of result.files) {
    // A removed section's elements are taken first, so a later op naming one is `not-found`.
    if (file.endsWith('.tsx')) await startOf(work, file);
    // Layout blocks and whole files: no element of them keeps its place to follow.
    if (stateOf(work, file).text !== text) commit(work, file, index, text, () => null);
  }
  return 'done';
}

/**
 * `addThing`, `placeThing`, `removeThing`, `unmarkThing`: the board file and a thing's files (plan 30). A thing
 * added by this request has its root's place kept, so a later op of the request can insert into it.
 */
async function boardOp(
  work: Work,
  index: number,
  op: OpOf<'addThing' | 'placeThing' | 'removeThing' | 'unmarkThing'>,
): Promise<OpResult> {
  const current = (file: string): string | undefined => stateOf(work, file).text ?? undefined;
  const result = applyBoardOp({ drafts: work.deps.drafts }, work.slug, work.version, op, current);
  if ('refused' in result) return { refused: result.refused };
  for (const { file, text } of result.files) {
    if (file.endsWith('.tsx')) await startOf(work, file);
    if (stateOf(work, file).text !== text) commit(work, file, index, text, () => null);
    // `addThing` refuses a file that is there, so this text is the template (`thingTsx`): its one
    // element is the root it returns. Any other root is read (`returnedAt`), never taken by place.
    const root = text === null ? -1 : text.indexOf('<div');
    if (op.op === 'addThing' && file.endsWith('.tsx') && root >= 0) {
      work.track.set(`board/${op.name}:div`, { file, at: root, tag: 'div', own: false });
    }
  }
  return 'done';
}

export function applyStructural(work: Work, index: number, op: ShapeOp): Promise<OpResult> {
  switch (op.op) {
    case 'moveElement':
      return moveElement(work, index, op);
    case 'insertElement':
      return insertElement(work, index, op);
    case 'removeElement':
      return treeOp(work, index, op.id, { op: 'removeElement', hash: op.hash });
    case 'unwrapElement':
      return treeOp(work, index, op.id, { op: 'unwrapElement', hash: op.hash });
    case 'wrapElements':
      return wrapElements(work, index, op);
    case 'replaceTag':
      return replaceTag(work, index, op);
    case 'replaceElement':
      return replaceElement(work, index, op);
    case 'resetElement':
      return resetElement(work, index, op);
    // Data lists (plan 16, task D).
    case 'moveItem':
    case 'duplicateItem':
    case 'removeItem':
    case 'setItemText':
      return applyListOp(work, index, op);
    case 'addThing':
    case 'placeThing':
    case 'removeThing':
    case 'unmarkThing':
      return boardOp(work, index, op);
    default:
      return sectionOp(work, index, op);
  }
}
