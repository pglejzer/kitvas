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
//
// A change an AI tool made for a message of this page is a step too (`adopt`): the studio wrote it,
// so nothing is sent, and its undo and redo also tell the studio what became of the message.

import type { EditOp } from '../../../../src/edit/index.ts';
import { BOARD_FILE, thingOf } from '../../../../src/shared/values/board.ts';
import type {
  EditOutcome,
  EditRequest,
  EditState,
} from '../../../../src/studio/api/edit/edit-schemas.ts';
import type { CopyRef } from '../../../channel/edit-protocol.ts';
import { messageAtWork } from '../ai/talk/at-work.ts';
import { decide } from '../ai/talk/change-api.ts';
import { type Answer, getEditState, postEdits, postLink } from '../api.ts';
import { boardView } from '../board/board-access.ts';
import type { History, HistoryDeps } from '../context.ts';
import { copiesAfter } from '../select/copies.ts';
import { stillIn } from '../select/selection.ts';
import { type Gesture, withEtags } from '../store.ts';
import { previewOf } from '../style/preview-of.ts';
import {
  invertRenames,
  originOf,
  type Renames,
  remapCurrent,
  remapStack,
  renamed,
  sameStep,
} from '../sync/remap.ts';
import { text } from '../texts.ts';
import { toast } from '../toast.ts';
import { stepOfChange } from './adopted.ts';
import { appliedNote, idsOfOp } from './applied.ts';
import { entryOf, firstElement, lineOf, takeBack, withStep } from './line.ts';
import { backLink, type PostLink } from './link-step.ts';
import { joinSteps, mergeGestures, undoOpsOf, withUnmarks } from './steps.ts';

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
  /** Marks a message as kept or undone; the real one when left out. */
  decide?: typeof decide;
};

const realIo: HistoryIo = { post: postEdits, now: () => Date.now(), state: getEditState };

/**
 * An insert, paste or wrap selects what it made once it exists (tasks D2, D5). Read through `in`:
 * the field is optional on `Gesture`.
 */
const wantsCreated = (gesture: Gesture): boolean =>
  'selectCreated' in gesture && gesture.selectCreated === true;

/** The message a step stands for, to go along with what is sent for it and what it becomes. */
const messageOf = ({ message }: Gesture): Pick<Gesture, 'message'> => (message ? { message } : {});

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
  const { store, bridge, slug, main } = deps;
  let tail: Promise<unknown> = Promise.resolve();
  let pending: Pending | null = null;
  /** The ETags of the changes adopted since the last request was sent. */
  let heard: Record<string, string> = {};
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

  /** The step a stack keeps for an applied request: what was sent, and the answer's inverse. */
  function stepOf(sent: Gesture, outcome: Applied, renames: Renames): Gesture {
    const step: Gesture = { ops: sent.ops, label: sent.label, ...messageOf(sent) };
    if (outcome.inverse.length > 0) step.undoOps = [...outcome.inverse];
    if (Object.keys(renames).length > 0) step.renames = { ...renames };
    if (outcome.created.length > 0) step.created = outcome.created;
    return step;
  }

  /**
   * The step on top with `sent` (its step `next`) folded in, when the top is the last step
   * applied in this page: a gesture marked `join` always, a stepper drag within `GROUP_MS`. A
   * message's change folds by the message, so into a step kept across a reload too.
   */
  function foldInto(top: Gesture | undefined, sent: Gesture, next: Gesture): Gesture | null {
    if (top && sent.message) {
      return sent.join && top.message?.id === sent.message.id ? joinSteps(top, next) : null;
    }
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
      const top = state.undo[state.undo.length - 1];
      const folded = foldInto(top, sent, next);
      const replaced = folded ? top : undefined;
      const { step, changes } = withStep(state.changes, folded ?? next, replaced, io.now());
      const undo = [...(folded ? state.undo.slice(0, -1) : state.undo), step];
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
    const { created = [] } = original;
    const step = stepOf(sent, { ...outcome, created: [...created] }, renames);
    const selection = state.selection.filter((id) => kind === 'redo' || !created.includes(id));
    const moved = remapCurrent({ ...state, selection }, renames, outcome.created);
    const kept = copiesBack(state.copies, sent.ops, renames, outcome.created);
    // The copies are set with the selection, which the store settles them by.
    const chosen =
      moved.selection === undefined &&
      selection.length === state.selection.length &&
      kept.length === state.copies.length
        ? {}
        : { selection: moved.selection ?? selection, copies: kept };
    const view = { ...moved, ...chosen };
    const listed = view.changes ?? state.changes;
    if (kind === 'undo') {
      // The list holds what differs from the saved version, and every count reads it: an undone
      // step leaves it. The redo step keeps the line, so a redo puts the same one back. A step
      // that had put a message's changes back is the other way round: its line returns.
      const back = original.line ? [original.line] : [];
      const at = original.message?.undone ? -1 : lineOf(listed, original);
      const line = listed[at];
      // A joined step is redone by its parts.
      const redone = original.parts ? { ...step, parts: original.parts } : step;
      store.set({
        etags,
        ...board,
        edit,
        ...view,
        changes: [...listed.filter((_, index) => index !== at), ...back],
        undo: withoutStep(state.undo, original),
        redo: [...state.redo, line ? { ...redone, line } : redone],
      });
    } else {
      // The undo's ops name the element as it is again after the redo; hunks name none.
      const id = firstElement(original.ops) ?? firstElement(sent.ops);
      const kept = original.line;
      const line = kept
        ? { ...kept, id: id ?? kept.id, at: io.now() }
        : entryOf(sent, id, io.now());
      const redone = original.message?.undone
        ? takeBack(listed, step)
        : { step, changes: [...listed, line] };
      store.set({
        etags,
        ...board,
        edit,
        ...view,
        changes: redone.changes,
        redo: withoutStep(state.redo, original),
        undo: [...state.undo, redone.step],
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
    if (messageAtWork(store.get()) !== null) {
      notTaken();
      toast(main, text('ai.atWork'));
      return null;
    }
    pending = { kind, original };
    heard = {};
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
      // A change adopted meanwhile was written after this edit, unless this one was placed on it.
      const etags = outcome.merged ? outcome.etags : { ...outcome.etags, ...heard };
      finish(kind, sent, original, { ...outcome, etags });
      if (Object.keys(outcome.etags).every((file) => file === BOARD_FILE)) {
        // Only the board file (a thing placed): no code changed, so nothing is checked, read
        // again or ringed.
        store.set({ busy: false, failed: null });
      } else {
        const note = appliedNote(store.get().applied, sent.ops.flatMap(idsOfOp), outcome);
        store.set({ busy: false, applied: note, failed: null });
        // An undo, a redo or a change a button made: the ring shows where it landed. An edit by
        // the person's own hand on the element needs none.
        if (kind !== 'apply' || original.flash) bridge.flash?.(note.ids);
      }
      if (outcome.started) void learnSession(outcome.version);
      const { message } = sent;
      if (kind !== 'apply' && message && !sent.join) {
        // Awaited, so the next undo or redo is sent after it: the studio reads the files to tell a
        // change the person took back from one it is to put back itself.
        await (io.decide ?? decide)(message.id, kind === 'undo' ? message.undone : !message.undone);
      }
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
          const part: Gesture = { ops, label: top.label, ...messageOf(top) };
          if (index > 0) part.join = true;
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
      const sent: Gesture = { ops, label: top.label, ...messageOf(top) };
      return (await submit(kind, sent, top, false))?.outcome === 'applied';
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
    adopt(change) {
      const { outcome } = change;
      const request = store.get().requests.find((one) => one.id === change.request);
      const step = stepOfChange(change, request);
      // Read now, as the page names them before the change.
      const elements = request?.elements ?? [];
      // To the rest of the page an edit is on its way from here on.
      store.set({ busy: true });
      store.set({ etags: withEtags(store.get().etags, outcome.etags) });
      heard = { ...heard, ...outcome.etags };
      return enqueue(async () => {
        // A selected element whose id went to another one left: the element around it stands for it.
        const gone = goneAfter(outcome.renames, outcome.created);
        const selection = stillIn(store.get().selection, (id) => !gone(id), true);
        store.set({ busy: true, selection });
        // Its ETags were taken when it came: an edit before it in the queue may have newer ones.
        finish('apply', step, step, { ...outcome, etags: {} });
        const note = appliedNote(store.get().applied, elements, outcome);
        store.set({ busy: false, applied: { ...note, tool: true } });
        bridge.flash?.(elements.map((id) => renamed(outcome.renames, id)));
        if (outcome.started) void learnSession(outcome.version);
      });
    },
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
