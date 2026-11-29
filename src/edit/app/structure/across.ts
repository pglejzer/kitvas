// A subtree that goes into another file (spec 4b, decisions 6 and 9; plan 31, FX4): a move to
// another section, into a thing and back, and a copy pasted there. The engine splices the element
// (`engine.ts`); its class rules come along (`carry.ts`), and so does what it reads
// (`../../domain/carry/`): imports, module and body statements, its component's props, the item
// of a `.map` copy. A move out of one copy of a list takes that copy's entry out of its array in
// place of the element (or leaves everything when one copy cannot leave alone), and a move home
// into the list puts the entry back. A move into a thing the request made writes into its home
// where the element stood, the whitespace it left with and the names its file's kit import held
// (`keepHome`), which Put back writes.

import { thingFiles } from '../../../drafts/index.ts';
import { bringInto } from '../../domain/carry/bring.ts';
import { dropUnread, type PutBack, putBack } from '../../domain/carry/put-back.ts';
import type { Needs } from '../../domain/carry/reads.ts';
import { removeItemText } from '../../domain/list/items.ts';
import { hashOf, type StructuralOp } from '../../domain/ops.ts';
import type { Stood, TreeOp } from '../../domain/structure/apply-structure.ts';
import { contextOf, elementSpan } from '../../domain/structure/subtree.ts';
import { openingTags } from '../../domain/tsx/apply-tsx.ts';
import type { OffsetMap, Span } from '../../domain/types.ts';
import {
  commit,
  compose,
  type Found,
  type OpResult,
  type Stop,
  same,
  stateOf,
  syncImports,
  type Work,
} from '../request-state.ts';
import { carryAcross, carryCopy } from './carry.ts';
import { type Applied, engine, type Ready } from './engine.ts';
import { keepHome } from './renamed.ts';
import { isThingFile } from './section-files.ts';

type MoveOp = Extract<StructuralOp, { op: 'moveElement' }>;
type Change = { file: string; text: string };

/**
 * The SCSS file of a section's or a thing's TSX file and its text now; `null` when it has none. A
 * thing's sheet is read in the request too: one the request added is not written yet.
 */
function scssOf(work: Work, tsx: string): Change | null {
  const name = tsx.slice(tsx.lastIndexOf('/') + 1, -'.tsx'.length);
  const file = isThingFile(tsx)
    ? thingFiles(name).scss
    : work.deps.sectionScss(work.slug, work.version, tsx);
  const text = file === null ? null : stateOf(work, file).text;
  return file === null || text === null ? null : { file, text };
}

/**
 * Into a thing (plan 31): the declarations the carry brings along (`needs`), whose classes' rules
 * come too (`CarryInput`'s `thing`); nothing into a section.
 */
function intoThing(to: string, needs: Needs | null): { thing?: readonly string[] } {
  if (!isThingFile(to)) return {};
  const pieces = needs === null ? [] : [...needs.module, ...needs.body];
  return { thing: pieces.map((piece) => piece.text) };
}

/**
 * The SCSS files whose text a carry of class rules changed (decision 9). A rule that would have
 * to go into a section without an SCSS file (a sketch) has nowhere to be written: refused.
 */
function scssChanges(carried: { scss: Change | null; next: string | null }[]): Change[] | Stop {
  const changes: Change[] = [];
  for (const { scss, next } of carried) {
    if (next === (scss?.text ?? null)) continue;
    if (scss === null || next === null) return { refused: 'not-found' };
    changes.push({ file: scss.file, text: next });
  }
  return changes;
}

/**
 * A copy from another section brings the rules of its classes (into a thing, those of what it
 * brings along, `needs`, too); that section keeps its own.
 */
export function copyRules(
  work: Work,
  from: string,
  to: string,
  source: string,
  needs: Needs | null,
): Change[] | Stop {
  const target = scssOf(work, to);
  const fromScss = scssOf(work, from)?.text ?? null;
  const targetScss = target?.text ?? null;
  const copied = carryCopy({ source, fromScss, targetScss, ...intoThing(to, needs) });
  return 'refused' in copied ? copied : scssChanges([{ scss: target, next: copied.targetScss }]);
}

/**
 * An engine's insert with what the subtree reads (`needs`, read in the file `from`) brought into
 * the file `to` it went into; the created places follow.
 */
export function withNeeds(
  applied: Applied,
  needs: Needs,
  from: string,
  to: string,
): Applied | Stop {
  const at = applied.created[0];
  if (at === undefined) return { refused: 'not-found' };
  const brought = bringInto({ text: applied.text, at, needs, from, to });
  if ('refused' in brought) return brought;
  const created = applied.created.flatMap((made) => {
    const now = brought.moved(made);
    return now === null ? [] : [now];
  });
  return { text: brought.text, moved: compose(applied.moved, brought.moved), created };
}

/** A subtree written again at `at` of `to`: its elements in source order, old `<` → new `<`. */
function pairElements(
  from: string,
  span: Span,
  to: string,
  at: number | undefined,
): Map<number, number> {
  const pairs = new Map<number, number>();
  const copy = at === undefined ? null : elementSpan(to, at);
  if (copy === null) return pairs;
  const within = (text: string, range: Span) =>
    openingTags(text).filter((tag) => tag >= range.start && tag < range.end);
  const olds = within(from, span);
  const news = within(to, copy);
  if (olds.length !== news.length) return pairs;
  olds.forEach((old, i) => {
    const next = news[i];
    if (next !== undefined) pairs.set(old, next);
  });
  return pairs;
}

/**
 * What the source file keeps: without the element (a move), without the copy's entry in its
 * array (`row`), or all of it (`copy`). Only a move takes the element itself, as the engine
 * checks it; a copy's subtree is checked against the editor's hash here.
 */
function leftBehind(
  work: Work,
  op: MoveOp,
  target: Found,
  span: Span,
  needs: Needs,
): { text: string; moved: OffsetMap; stood?: Stood } | Stop {
  if (needs.mode === 'move') {
    const taken: TreeOp = { op: 'removeElement', hash: op.hash };
    return engine(target.file, target.text, { target: target.at }, taken, work);
  }
  const seen = op.hash === undefined || hashOf(target.text.slice(span.start, span.end)) === op.hash;
  if (!seen && !work.options.force) return { conflict: 'changed', file: target.file };
  const { row } = needs;
  if (row === null) return { text: target.text, moved: same };
  return removeItemText(target.text, row.array, row.item);
}

/** The class rules of a move: they leave the source when nothing there uses them any more. */
function movedRules(
  work: Work,
  at: { target: Found; anchor: Found; span: Span; needs: Needs },
): Change[] | Stop {
  const { target, anchor, span, needs } = at;
  const from = scssOf(work, target.file);
  const to = scssOf(work, anchor.file);
  const carried = carryAcross({
    sourceText: target.text,
    sourceScss: from?.text ?? null,
    targetScss: to?.text ?? null,
    subtree: span,
    ...intoThing(anchor.file, needs),
  });
  if ('refused' in carried) return carried;
  return scssChanges([
    { scss: to, next: carried.targetScss },
    { scss: from, next: carried.sourceScss },
  ]);
}

/**
 * Put back: the element leaves its thing with the statements that bound its copy's item (when
 * nothing else there reads them), and its entry is back in the array the template maps over.
 */
function putBackHome(
  work: Work,
  index: number,
  op: MoveOp,
  at: { target: Found; anchor: Found; back: PutBack },
): OpResult {
  const { target, anchor, back } = at;
  const taken: TreeOp = { op: 'removeElement', hash: op.hash };
  const removed = engine(target.file, target.text, { target: target.at }, taken, work);
  if (!('moved' in removed)) return removed;
  const pieces = back.dropped.flatMap((piece) => {
    const now = removed.moved(piece.at);
    return now === null ? [] : [{ ...piece, at: now }];
  });
  const left = dropUnread(removed.text, pieces);
  commit(work, anchor.file, index, back.text, back.moved);
  commit(work, target.file, index, removed.text, removed.moved);
  commit(work, target.file, index, left.text, left.moved);
  syncImports(work, target.file, index);
  syncImports(work, anchor.file, index);
  return 'done';
}

/**
 * A move to another section or thing: the subtree leaves its file (see `leftBehind`) and goes
 * into the other with the class rules it uses and what it reads, in one request. A moved element
 * keeps its identity; one copied out of a list is a new element there, as the template stays.
 */
export function moveAcross(
  work: Work,
  index: number,
  op: MoveOp,
  at: { target: Found; anchor: Found; span: Span; ready: Ready; needs: Needs },
): OpResult {
  const { target, anchor, span, ready, needs } = at;
  // Nothing moves into or out of a prop's JSX (decision 6).
  const slot =
    contextOf(target.text, target.at) === 'slot' || contextOf(anchor.text, anchor.at) === 'slot';
  if (slot) return { refused: 'slot-root' };
  // Put back (`Thing.home`): only a thing holds the item of the copy its element came out of.
  const from = { text: target.text, span };
  const home = isThingFile(target.file);
  const back = home ? putBack({ text: anchor.text, at: anchor.at, from, path: op.path }) : null;
  if (back !== null) {
    return 'refused' in back ? back : putBackHome(work, index, op, { target, anchor, back });
  }
  const left = leftBehind(work, op, target, span, needs);
  if (!('moved' in left)) return left;
  const source = target.text.slice(span.start, span.end);
  const put: TreeOp = { op: 'insertElement', place: op.place, source, gap: op.gap };
  const inserted = engine(anchor.file, ready.text, { anchor: anchor.at }, put, work);
  if (!('moved' in inserted)) return inserted;
  const brought = withNeeds(inserted, needs, target.file, anchor.file);
  if (!('moved' in brought)) return brought;
  // The class rules go along; a copy out of a list leaves its template the rules it uses.
  const moving = needs.mode === 'move';
  const rules = moving
    ? movedRules(work, { target, anchor, span, needs })
    : copyRules(work, target.file, anchor.file, source, needs);
  if (!Array.isArray(rules)) return rules;

  commit(work, anchor.file, index, brought.text, compose(ready.moved, brought.moved));
  if (moving) {
    // The places inside the subtree go to its copy before the removal takes them.
    const pairs = pairElements(target.text, span, brought.text, brought.created[0]);
    for (const [id, spot] of work.track) {
      if (spot === null || spot.file !== target.file || spot.at < span.start) continue;
      if (spot.at >= span.end) continue;
      const copy = pairs.get(spot.at);
      const there = { file: anchor.file, tag: spot.tag, own: false };
      work.track.set(id, copy === undefined ? null : { ...there, at: copy });
    }
  } else {
    for (const made of brought.created) work.created.push({ file: anchor.file, at: made });
  }
  if (left.text !== target.text) commit(work, target.file, index, left.text, left.moved);
  for (const rule of rules) commit(work, rule.file, index, rule.text, same);
  const imported = syncImports(work, target.file, index);
  // Put back: a name the element brings is written where it stood (`Thing.home.imported`).
  syncImports(work, anchor.file, index, op.imported);
  // Into a thing this request made: its home keeps where the element stood (plan 31).
  if (left.stood !== undefined) keepHome(work, index, anchor.file, left.stood, imported);
  return 'done';
}
