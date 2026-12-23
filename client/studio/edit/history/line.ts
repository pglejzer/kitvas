// The change list's line of a step: who made it, what it shows, and how the line is found again
// when the step is undone or grows.

import type { EditOp } from '../../../../src/edit/index.ts';
import { type ChangeEntry, elementOf, type Gesture } from '../store.ts';
import { valuesOf } from './change-chips.ts';
import { opChips, type StepEntry } from './chips.ts';

/** A raw value written with the off-kit marker; a keyword or an image (`mark: false`) is not one. */
const isOffKit = (ops: readonly EditOp[]): boolean =>
  ops.some((op) => op.op === 'setStyle' && 'raw' in op.value && op.value.mark !== false);

/** The first element the ops name, for the change list. */
export function firstElement(ops: readonly EditOp[]): string | null {
  for (const op of ops) {
    const id = elementOf(op);
    if (id !== null) return id;
  }
  return null;
}

/** An AI tool made a step that stands for a message; every other one is the person's. */
const authorOf = (step: Gesture): ChangeEntry['by'] => (step.message ? 'claude' : 'person');

/** Where the newest line of `step` is in `lines`; `-1` for none. A message's is found by it. */
export const lineOf = (lines: readonly ChangeEntry[], step: Gesture): number =>
  lines.findLastIndex((line) =>
    step.message
      ? line.message === step.message.id
      : line.by === 'person' && line.label === step.label,
  );

/**
 * The line of a step, with what it changed as chips (plan 18). An op's own `before` is what the
 * panel read before the edit; `valuesOf` keeps it with the new value on the line (plan 18f). A
 * tool's step names files, as its hunks name no element.
 */
export function entryOf(step: Gesture, id: string | null, at: number): StepEntry {
  const chips = opChips(step.ops);
  const files = step.message ? step.ops.flatMap((op) => ('file' in op ? [op.file] : [])) : [];
  return {
    by: authorOf(step),
    id,
    label: step.label,
    ...(step.message ? { message: step.message.id } : {}),
    files: [...new Set(files)],
    offKit: isOffKit(step.ops),
    at,
    chips,
    ...valuesOf(chips),
  };
}

/** The change list after a step, and the step as its stack keeps it. */
type Listed = { step: Gesture; changes: ChangeEntry[] };

/**
 * A step that puts a message's changes back: the list holds what differs from the saved version,
 * so the message's lines leave it and none is added. The step keeps the newest, which its own
 * undo brings back. `held`: the one the step it was joined to had taken already.
 */
export function takeBack(lines: readonly ChangeEntry[], step: Gesture, held?: ChangeEntry): Listed {
  const line = lines[lineOf(lines, step)] ?? held;
  return {
    step: line ? { ...step, line } : step,
    changes: lines.filter((one) => !one.message || one.message !== step.message?.id),
  };
}

/** A step applied as a fresh edit. `replaced`: the step on top it was folded into. */
export function withStep(
  lines: readonly ChangeEntry[],
  step: Gesture,
  replaced: Gesture | undefined,
  at: number,
): Listed {
  if (step.message?.undone) return takeBack(lines, step, replaced?.line);
  const old = replaced ? lineOf(lines, replaced) : -1;
  const line = entryOf(step, firstElement(step.ops), at);
  return { step, changes: [...lines.filter((_, index) => index !== old), line] };
}
