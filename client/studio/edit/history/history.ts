// Undo and redo of the person's own edits, and the one path edits are sent by (plan 13, task H;
// plan 14, task D1). Undo sends the inverse ops of a gesture to the current text through the same
// API: never a snapshot, so a change Claude made elsewhere in the file survives an undo.
//
// Every applied answer carries its exact inverse (spec 4b, decision 4), and the step a stack keeps
// holds it as `undoOps`. Undo sends the top step's `undoOps` and puts `{ops: sent, undoOps: the
// answer's inverse}` on the redo stack; redo does the same back. A 4a step without one (a grouped
// stepper drag) is undone by the client inverse: `inverseAll` of the server's ops module itself
// (`src/edit/domain/op-kinds.ts`, ADR 0080).
//
// Ids: an answer's `renames` move the selection, the hover, hidden elements, the menu and the change
// list (`remapCurrent`). The steps keep the ids of their own time: a step is sent only after every
// later step was undone, which puts every id back as it left them (see `remap.ts`). The chosen
// copies of the selection follow their elements (ADR 0065, `copiesAfter`).
//
// A request that gets no answer, or an error, saves nothing: both stacks stay as they were and
// `failed` tells the person (ADR 0061). The stacks and the change list are kept across a reload by
// `keep.ts`, so a step carries its own renames.
//
// A gesture marked `join` is one more request of the step on top (plan 31, CC2; `steps.ts`): its
// undo is one request, and its redo sends the parts again one request each, as fresh edits.

import type { EditOp } from '../../../../src/edit/index.ts';
import { BOARD_FILE, thingOf } from '../../../../src/shared/values/board.ts';
import type {
  EditOutcome,
  EditRequest,
  EditState,
} from '../../../../src/studio/api/edit/edit-schemas.ts';
import type { CopyRef } from '../../../channel/edit-protocol.ts';
import { type Answer, getEditState, postEdits, postLink } from '../api.ts';
import { boardView } from '../board/board-access.ts';
import { thingOfId } from '../board/board-ops.ts';
import type { History, HistoryDeps } from '../context.ts';
import { copiesAfter } from '../select/copies.ts';
import { elementOf, type Gesture, withEtags } from '../store.ts';
import { previewOf } from '../style/preview-of.ts';
import {
  invertRenames,
  originOf,
  type Renames,
  remapCurrent,
  remapStack,
  sameStep,
} from '../sync/remap.ts';
import { appliedNote } from './applied.ts';
import { valuesOf } from './change-chips.ts';
import { opChips, type StepEntry } from './chips.ts';
import { backLink, type PostLink } from './link-step.ts';
import { joinSteps, mergeGestures, undoOpsOf } from './steps.ts';

/** Two edits of one property this close together are one undo step (R13): a stepper drag. */
export const GROUP_MS = 800;

/** The ports the history uses, replaceable in tests. */
export type HistoryIo = {
  post(slug: string, request: EditRequest): Promise<Answer<EditOutcome>>;
  now(): number;
  /** The edit state, read again after the first edit of a session for its true `startedAt`. */
  state?(slug: string): Promise<Answer<EditState>>;
  /** The links route, for the undo and redo of a link step; the real one when left out. */
  link?: PostLink;
};

const realIo: HistoryIo = { post: postEdits, now: () => Date.now(), state: getEditState };

/** A raw value written with the off-kit marker; a keyword or an image (`mark: false`) is not one. */
const isOffKit = (ops: readonly EditOp[]): boolean =>
  ops.some((op) => op.op === 'setStyle' && 'raw' in op.value && op.value.mark !== false);

/** The first element the ops name, for the change list. */
function firstElement(ops: readonly EditOp[]): string | null {
  for (const op of ops) {
    const id = elementOf(op);
    if (id !== null) return id;
  }
  return null;
}

/**
 * An insert, paste or wrap selects what it made once it exists (tasks D2, D5). Read through `in`:
 * the field is optional on `Gesture`.
 */
const wantsCreated = (gesture: Gesture): boolean =>
  'selectCreated' in gesture && gesture.selectCreated === true;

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

/** The figures of the things a request unmarked show no variant any more. */
const withoutStep = (stack: Gesture[], step: Gesture): Gesture[] =>
  stack.filter((item) => !sameStep(item, step));

/**
 * Whether an id names no element of before the answer any more: the request removed it, or its
 * name went to another element (one renamed to it, or one the answer created).
 */
export function goneAfter(
  renames: Renames,
  created: readonly string[],
  removed: ReadonlySet<string> = new Set(),
): (id: string) => boolean {
  const taken = new Set([...Object.values(renames), ...created]);
  return (id) => removed.has(id) || (!Object.hasOwn(renames, id) && taken.has(id));
}

/**
 * The chosen copies after an undo or a redo: each follows its element's id. Text a patch put
 * back may have moved the items of a list, so a copy named by its place in one may be another
 * item now: it is dropped, and its element stays selected as itself.
 */
export function copiesBack(
  copies: readonly CopyRef[],
  sent: readonly EditOp[],
  renames: Renames,
  created: readonly string[],
): CopyRef[] {
  const patched = sent.some((op) => op.op === 'patch' || op.op === 'file');
  return copiesAfter(copies, renames, goneAfter(renames, created)).filter(
    (copy) => !(patched && copy.path !== undefined),
  );
}

type Applied = Extract<EditOutcome, { outcome: 'applied' }>;
type Kind = 'apply' | 'undo' | 'redo';
/** What a conflict was about, so "keep mine" and "keep theirs" can finish the right stack. */
type Pending = { kind: Kind; original: Gesture };

export function createHistory(deps: HistoryDeps, io: HistoryIo = realIo): History {
  const { store, bridge, slug } = deps;
  let tail: Promise<unknown> = Promise.resolve();
  let pending: Pending | null = null;
  /** The last step an apply (or a part of a redo) made, and when; the one a new step may join. */
  let last: { gesture: Gesture; at: number } | null = null;
  /** What writes what is not written yet before an undo or a redo (`onBack`). */
  const backs: (() => void)[] = [];
  /** The renames the step's own answer made; a remapped copy carries those of its first stacking. */
  const renamesOf = (step: Gesture): Renames => step.renames ?? originOf(step).renames ?? {};

  // One request at a time: a call made while one runs waits for it.
  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const next = tail.then(job, job);
    tail = next.catch(() => undefined);
    return next;
  }

  // The Changes rail shows what each step changed as chips (plan 18): the line carries them.
  // The op's own `before` is what the panel read before the edit; `valuesOf` keeps it with the
  // new value on the line (plan 18f).
  const entry = (ops: readonly EditOp[], label: string, id: string | null): StepEntry => {
    const chips = opChips(ops);
    return {
      by: 'person',
      id,
      label,
      files: [],
      offKit: isOffKit(ops),
      at: io.now(),
      chips,
      ...valuesOf(chips),
    };
  };

  /** The step a stack keeps for an applied request: what was sent, and the answer's inverse. */
  function stepOf(sent: Gesture, outcome: Applied, renames: Renames): Gesture {
    const { ops, label } = sent;
    const step: Gesture =
      outcome.inverse.length > 0 ? { ops, label, undoOps: [...outcome.inverse] } : { ops, label };
    if (Object.keys(renames).length > 0) step.renames = { ...renames };
    return step;
  }

  /**
   * The step on top with `sent` (its step `next`) folded in, when the top is the last step
   * applied in this page: a gesture marked `join` always, a stepper drag within `GROUP_MS`.
   */
  function foldInto(top: Gesture | undefined, sent: Gesture, next: Gesture): Gesture | null {
    if (!top || !last || !sameStep(last.gesture, top)) return null;
    // A join folds only into its own first request: a person's edit between the two keeps its step.
    if (sent.join) return top.label === sent.label ? joinSteps(top, next) : null;
    return io.now() - last.at < GROUP_MS ? mergeGestures(top, sent) : null;
  }

  /**
   * The first edit of a session opened it, and the page named its start by its own clock. The
   * server's `startedAt` is read once, since it names the session the kept history belongs to.
   */
  async function learnSession(version: number): Promise<void> {
    const answer = await io.state?.(slug);
    const session = answer?.ok ? answer.body.session : null;
    const { edit } = store.get();
    if (!session || !edit?.session || session.version !== version) return;
    if (edit.session.version !== version || edit.session.startedAt === session.startedAt) return;
    store.set({ edit: { ...edit, session } });
  }

  function finish(kind: Kind, sent: Gesture, original: Gesture, outcome: Applied): void {
    const state = store.get();
    const etags = withEtags(state.etags, outcome.etags);
    // The board as this answer wrote it: the figures follow the server, not what the page guessed.
    const board =
      outcome.things === undefined
        ? {}
        : { board: { etag: etags[BOARD_FILE] ?? '', things: outcome.things.map(thingOf) } };
    const edit = state.edit
      ? {
          ...state.edit,
          version: outcome.version,
          session: outcome.started
            ? { version: outcome.version, startedAt: new Date(io.now()).toISOString() }
            : state.edit.session,
        }
      : state.edit;
    // An apply, and each part of a joined step's redo: a fresh edit, renamed by its own answer.
    if (kind === 'apply' || (kind === 'redo' && original.parts !== undefined)) {
      const renames = outcome.renames;
      const next = stepOf(sent, outcome, renames);
      const folded = foldInto(state.undo[state.undo.length - 1], sent, next);
      const step = folded ?? next;
      const undo = folded ? [...state.undo.slice(0, -1), folded] : [...state.undo, step];
      const line = entry(step.ops, step.label, firstElement(step.ops));
      const changes = folded ? [...state.changes.slice(0, -1), line] : [...state.changes, line];
      last = { gesture: step, at: io.now() };
      // The new line names the element as the request found it, so it follows the renames too.
      // An element the request removed leaves the selection at once: the props panel would ask
      // the server about it before the structure is read again. (A thing taken off the board
      // takes every element of it along in the store, by the board this answer wrote.)
      const removed = new Set(sent.ops.flatMap((op) => (op.op === 'removeElement' ? [op.id] : [])));
      const selection = state.selection.filter((id) => !removed.has(id));
      const view = remapCurrent({ ...state, changes, selection }, renames, outcome.created);
      const created =
        wantsCreated(sent) && outcome.created.length > 0 ? { selection: [...outcome.created] } : {};
      // What stays selected stays on its copies; the store drops those of ids that left.
      const gone = goneAfter(renames, outcome.created, removed);
      const copies = copiesAfter(state.copies, renames, gone);
      const redo = kind === 'apply' ? [] : withoutStep(state.redo, original);
      store.set({
        etags,
        ...board,
        edit,
        undo,
        redo,
        changes,
        selection,
        copies,
        ...view,
        ...created,
      });
      return;
    }
    last = null;
    // Undoing a step turns its renames round. The server's answer says the same for the elements
    // outside the hunks it put back and wins there; inside them only the step's own renames know.
    const renames = { ...invertRenames(renamesOf(original)), ...outcome.renames };
    const step = stepOf(sent, outcome, renames);
    const moved = remapCurrent(state, renames, outcome.created);
    const kept = copiesBack(state.copies, sent.ops, renames, outcome.created);
    // The copies are set with the selection, which the store settles them by.
    const chosen =
      moved.selection === undefined && kept.length === state.copies.length
        ? {}
        : { selection: moved.selection ?? state.selection, copies: kept };
    const view = { ...moved, ...chosen };
    const listed = view.changes ?? state.changes;
    if (kind === 'undo') {
      // The list holds what differs from the saved version, and every count reads it: an undone
      // step leaves it. The redo step keeps the line, so a redo puts the same one back.
      const at = listed.findLastIndex(
        (line) => line.by === 'person' && line.label === original.label,
      );
      const line = listed[at];
      // A joined step is redone by its parts.
      const redone = original.parts ? { ...step, parts: original.parts } : step;
      store.set({
        etags,
        ...board,
        edit,
        ...view,
        changes: listed.filter((_, index) => index !== at),
        undo: withoutStep(state.undo, original),
        redo: [...state.redo, line ? { ...redone, line } : redone],
      });
    } else {
      // The undo's ops name the element as it is again after the redo; hunks name none.
      const id = firstElement(original.ops) ?? firstElement(sent.ops);
      const kept = original.line;
      const line = kept
        ? { ...kept, id: id ?? kept.id, at: io.now() }
        : entry(sent.ops, sent.label, id);
      store.set({
        etags,
        ...board,
        edit,
        ...view,
        changes: [...listed, line],
        redo: withoutStep(state.redo, original),
        undo: [...state.undo, step],
      });
    }
  }

  /** Nothing was written: the frame takes back its previews and the nodes a drop moved. */
  function notTaken(): void {
    bridge.send({ type: 'drop-back' });
    bridge.send({ type: 'unpreview' });
  }

  async function submit(
    kind: Kind,
    sent: Gesture,
    original: Gesture,
    force: boolean,
    anyway = false,
  ): Promise<EditOutcome | null> {
    pending = { kind, original };
    store.set({ busy: true, conflict: null, refused: null });
    const changes = sent.ops.flatMap((op) => {
      const change = previewOf(op);
      return change ? [sent.item === undefined ? change : { ...change, item: sent.item }] : [];
    });
    if (changes.length > 0) bridge.send({ type: 'preview', changes });
    const { edit, etags } = store.get();
    const request: EditRequest | null = edit
      ? {
          version: edit.version,
          ops: sent.ops,
          etags,
          ...(force ? { force } : {}),
          ...(anyway ? { anyway } : {}),
        }
      : null;
    const answer = request ? await io.post(slug, request) : null;
    if (!answer?.ok) {
      // Nothing was saved: the stacks stay, and the person is told (no answer, or an error).
      notTaken();
      const code = answer && !answer.ok ? answer.code : null;
      store.set({
        busy: false,
        failed: { kind, gesture: sent, status: answer?.status ?? 0, code },
      });
      return null;
    }
    const outcome = answer.body;
    if (outcome.outcome === 'applied') {
      pending = null;
      finish(kind, sent, original, outcome);
      if (Object.keys(outcome.etags).every((file) => file === BOARD_FILE)) {
        // Only the board file (a thing placed): no code changed, so nothing is checked, read
        // again or ringed.
        store.set({ busy: false, failed: null });
      } else {
        const note = appliedNote(store.get().applied, sent.ops, outcome);
        store.set({ busy: false, applied: note, failed: null });
        // An undo, a redo or a change a button made: the ring shows where it landed. An edit by
        // the person's own hand on the element needs none.
        if (kind !== 'apply' || original.flash) bridge.flash?.(note.ids);
      }
      if (outcome.started) void learnSession(outcome.version);
    } else if (outcome.outcome === 'conflict') {
      notTaken();
      store.set({ busy: false, conflict: { gesture: sent, outcome }, failed: null });
    } else {
      pending = null;
      notTaken();
      const [first] = outcome.refusals;
      store.set({
        busy: false,
        refused: first ? { gesture: sent, index: first.index, reason: first.reason } : null,
        failed: null,
      });
    }
    return outcome;
  }

  /**
   * Undo or redo of the top step of its stack: its inverse, sent like any edit. `only`: the ops the
   * top step must have sent, read when the request's turn comes. `true` once applied.
   */
  function back(kind: 'undo' | 'redo', only?: readonly EditOp[]): Promise<boolean> {
    // A step not written yet is queued first, so the step this takes is the one on top.
    for (const listener of backs) listener();
    return enqueue(async () => {
      const stack = store.get()[kind];
      const top = stack[stack.length - 1];
      if (!top || (only !== undefined && top.ops !== only)) return false;
      if (top.link) {
        // A link is in no version: its step goes to the links route, never the edits route.
        last = null;
        return backLink(store, io.link ?? postLink, kind, top, top.link);
      }
      if (kind === 'redo' && top.parts) {
        // One request a part: a later part names elements an earlier one made. A part that is
        // not applied stops the redo, and the parts before it stay one step.
        for (const [index, ops] of top.parts.entries()) {
          const part: Gesture =
            index === 0 ? { ops, label: top.label } : { ops, label: top.label, join: true };
          if ((await submit('redo', part, top, false))?.outcome !== 'applied') return false;
        }
        // A redo came between: the next gesture marked `join` is a step of its own.
        last = null;
        return true;
      }
      const ops = undoOpsOf(top);
      if (ops === null) {
        // No inverse is known for it (the server sent none): left on top, it would block every
        // older step.
        const rest = withoutStep(stack, top);
        store.set(kind === 'undo' ? { undo: rest } : { redo: rest });
        return false;
      }
      return (await submit(kind, { ops, label: top.label }, top, false))?.outcome === 'applied';
    });
  }

  return {
    apply(gesture) {
      // The things are read when the request is sent, not when it was asked for.
      return enqueue(() => {
        const things = boardView()?.things() ?? [];
        const marked = things.flatMap((one) => (one.thing.variant ? [one.thing.name] : []));
        const sent = withUnmarks(gesture, new Set(marked));
        return submit('apply', sent, sent, false);
      });
    },
    undo: (only) => back('undo', only),
    redo: () => back('redo'),
    onBack(listener) {
      backs.push(listener);
    },
    keepMine: () =>
      enqueue(async () => {
        const { conflict, etags } = store.get();
        if (!conflict) return;
        const { gesture, outcome } = conflict;
        store.set({ etags: { ...etags, [outcome.file]: outcome.etag } });
        const kind = pending?.kind ?? 'apply';
        await submit(kind, gesture, pending?.original ?? gesture, true);
      }),
    editAnyway: () =>
      enqueue(async () => {
        const { failed } = store.get();
        // Only the first change of a session meets a version a skill still writes.
        if (failed?.code !== 'DRAFT_WRITING' || failed.kind !== 'apply') return;
        await submit('apply', failed.gesture, failed.gesture, false, true);
      }),
    keepTheirs() {
      const { conflict, etags, undo, redo } = store.get();
      if (!conflict) return;
      const original = pending?.original;
      const kind = pending?.kind;
      // An undo that keeps theirs leaves its step done: the steps under it, made before it, take
      // its renames, as they would have had they been made after it.
      const keptUndo =
        kind === 'undo' && original
          ? remapStack(withoutStep(undo, original), renamesOf(original))
          : undo;
      store.set({
        etags: { ...etags, [conflict.outcome.file]: conflict.outcome.etag },
        conflict: null,
        undo: keptUndo,
        redo: kind === 'redo' && original ? withoutStep(redo, original) : redo,
      });
      pending = null;
      last = null;
    },
  };
}
