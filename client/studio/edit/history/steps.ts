// The rules of one undo step (plan 13, task H; plan 31, CC2): what its undo sends, and how a new
// request folds into the step on top instead of making one of its own. Two ways fold: a stepper
// drag (`mergeGestures`, one op made of both) and a gesture marked `join` (`joinSteps`). A joined
// step keeps each request's ops as a part: its undo is one request, the inverses of the later
// part first, and its redo sends the parts one after the other, since a later part names
// elements an earlier one made and a request names elements as they were before it.

import { inverseAll, isSimpleOp } from '../../../../src/edit/domain/op-kinds.ts';
import type { EditOp, SimpleOp } from '../../../../src/edit/index.ts';
import { thingOfId } from '../board/board-ops.ts';
import { elementOf, type Gesture } from '../store.ts';
import { type Renames, renamed } from '../sync/remap.ts';

/** The client inverse of a gesture of 4a ops; `null` when only the server knows one op's. */
export function clientInverse(ops: readonly EditOp[]): SimpleOp[] | null {
  const simple = ops.filter(isSimpleOp);
  return simple.length === ops.length ? inverseAll(simple) : null;
}

/** What undo (or redo) of `step` sends: the server's inverse, else the client's, else `null`. */
export function undoOpsOf(step: Gesture): EditOp[] | null {
  if (step.undoOps !== undefined && step.undoOps.length > 0) return step.undoOps;
  return clientInverse(step.ops);
}

/** What an op changes, for grouping; `null` for ops that are never grouped. */
export function groupKey(op: EditOp): string | null {
  switch (op.op) {
    case 'setProp':
      return `prop|${op.id}|${op.name}`;
    case 'setText':
      return `text|${op.id}`;
    case 'setStyle':
      return `style|${op.id}|${op.className}|${op.property}`;
    default:
      return null;
  }
}

/** One op that does what `first` then `second` did: the first `before`, the last value. */
function joinOps(first: EditOp, second: EditOp): EditOp {
  if (first.op === 'setProp' && second.op === 'setProp') return { ...second, before: first.before };
  if (first.op === 'setText' && second.op === 'setText') return { ...second, before: first.before };
  if (first.op === 'setStyle' && second.op === 'setStyle') {
    return { ...second, before: first.before, newRule: first.newRule };
  }
  return second;
}

/**
 * `next` folded into `top` when it is one more step of the same change, else `null`. Only 4a
 * steps fold: the server's inverse of `top` would undo only its first part, so the joined step's
 * inverse is made here.
 */
export function mergeGestures(top: Gesture, next: Gesture): Gesture | null {
  // An undo the server wrote as a patch (a word outside the list) is not rebuilt here.
  if (top.undoOps?.some((op) => op.op === 'patch')) return null;
  const [only] = next.ops;
  const last = top.ops[top.ops.length - 1];
  if (next.ops.length !== 1 || !only || !last) return null;
  const key = groupKey(only);
  if (key === null || key !== groupKey(last)) return null;
  const ops = [...top.ops.slice(0, -1), joinOps(last, only)];
  const undoOps = clientInverse(ops);
  return undoOps ? { ops, label: next.label, undoOps } : null;
}

/** What `first` then `second` renamed: from the ids before the first to those after the second. */
function thenRenames(first: Renames, second: Renames): Record<string, string> {
  // An id the first gave to an element names that element in the second, not one of before.
  const given = new Set(Object.values(first));
  const out: Record<string, string> = {};
  for (const [from, to] of Object.entries(second)) {
    if (!given.has(from)) out[from] = to;
  }
  for (const [from, to] of Object.entries(first)) out[from] = renamed(second, to);
  return out;
}

/**
 * `next`, the step of one more request, joined to the step `top` (CC2): the ops of both, each
 * request's ops a part, undone by one request of `next`'s inverse and then `top`'s. When one of
 * the two has no inverse anybody knows, neither has the joined step.
 */
export function joinSteps(top: Gesture, next: Gesture): Gesture {
  const first = undoOpsOf(top);
  const second = undoOpsOf(next);
  const step: Gesture = {
    ops: [...top.ops, ...next.ops],
    label: next.label,
    parts: [...(top.parts ?? [top.ops]), next.ops],
  };
  if (first !== null && second !== null) step.undoOps = [...second, ...first];
  const renames = thenRenames(top.renames ?? {}, next.renames ?? {});
  if (Object.keys(renames).length > 0) step.renames = renames;
  const made = (top.created ?? []).map((id) => renamed(next.renames ?? {}, id));
  const created = [...made, ...(next.created ?? [])];
  if (created.length > 0) step.created = created;
  if (next.message) step.message = next.message;
  return step;
}

/**
 * A person's own edit of an element inside one of Claude's variant things makes it theirs (plan 31,
 * CC4): the same request carries the `unmarkThing`, so the mark is gone after a reload too. Laying
 * out (`join`) writes the variants' changes on the copies and keeps the marks.
 */
export function withUnmarks(gesture: Gesture, marked: ReadonlySet<string>): Gesture {
  if (gesture.join) return gesture;
  const done = new Set(
    gesture.ops.flatMap((op) =>
      op.op === 'removeThing' || op.op === 'unmarkThing' ? [op.name] : [],
    ),
  );
  const names = new Set<string>();
  for (const op of gesture.ops) {
    const id = elementOf(op);
    const name = id === null ? null : thingOfId(id);
    if (name !== null && marked.has(name) && !done.has(name)) names.add(name);
  }
  if (names.size === 0) return gesture;
  const unmarks = [...names].map((name): EditOp => ({ op: 'unmarkThing', name }));
  return { ...gesture, ops: [...gesture.ops, ...unmarks] };
}
