// The guards of what the frame reads of one drawn copy (`src/shared/values/reads.ts`): the values
// of a pressed copy a carry sends, and the row a copy is in. The frame is not trusted and the
// server writes these into code, so one value out of its bounds refuses the whole message.

import { isRecord } from '../../src/shared/values/guards.ts';
import {
  type CopyRead,
  MAX_CHILD_SLOT,
  MAX_READ_SEGMENTS,
  MAX_READ_TEXT,
  MAX_READS,
  READ_SEGMENT,
  type ReadValue,
  ROW_KEY,
  type RowEvidence,
  SLOT_NAME,
} from '../../src/shared/values/reads.ts';
import { isId, isText, itemUpTo } from './guards.ts';

const isChild = itemUpTo(MAX_CHILD_SLOT);

/** A prop's name, or a child's index among its children. */
const isSlot = (value: unknown): value is string | number =>
  typeof value === 'string' ? SLOT_NAME.test(value) : isChild(value);

const isValue = (value: unknown): value is ReadValue =>
  value === null ||
  typeof value === 'boolean' ||
  (typeof value === 'number' && Number.isFinite(value)) ||
  isText(value, MAX_READ_TEXT);

function copyRead(value: unknown): CopyRead | undefined {
  if (!isRecord(value)) return undefined;
  const { id, slot } = value;
  return isId(id) && isSlot(slot) && isValue(value.value)
    ? { id, slot, value: value.value }
    : undefined;
}

/** The values of a pressed copy, at most `MAX_READS`; `undefined` when one is out of bounds. */
export function copyReads(value: unknown): CopyRead[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_READS) return undefined;
  const parsed = value.map(copyRead);
  return parsed.every((read): read is CopyRead => read !== undefined) ? parsed : undefined;
}

const isRead = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.length <= MAX_READ_SEGMENTS &&
  value.every((name) => typeof name === 'string' && READ_SEGMENT.test(name));

/** The row a copy is in, `null` for none; `undefined` when it is out of bounds. */
export function rowEvidence(value: unknown): RowEvidence | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const { key, read, caller } = value;
  if (typeof key !== 'string' || !ROW_KEY.test(key)) return undefined;
  return isRead(read) && isId(caller) ? { key, read: [...read], caller } : undefined;
}
