// The one rule before a write over a small file the person's work is kept in. A view reads such a
// file tolerantly: one that does not read shows as empty. A write must not build on that: it would
// delete what a git conflict or a newer kitvas left in the file.

import type { Zod } from '../deps/zod.ts';
import { KitvasError } from '../errors/errors.ts';

/**
 * Throws `FILE_UNREADABLE` when `text`, what `file` holds now, is not JSON `schema` takes;
 * `undefined`: there is no file, so nothing can be lost.
 */
export function requireReadable(file: string, text: string | undefined, schema: Zod.ZodType): void {
  if (text === undefined) return;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new KitvasError('FILE_UNREADABLE', { file, detail: 'the file is not valid JSON' });
  }
  const parsed = schema.safeParse(raw);
  if (parsed.success) return;
  const first = parsed.error.issues[0];
  const where = first?.path.join('.') || 'file';
  throw new KitvasError('FILE_UNREADABLE', { file, detail: `${where}: ${first?.message ?? ''}` });
}
