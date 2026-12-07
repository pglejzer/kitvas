// One fix: a problem a check or a kit verify reported, gone after a file changed.

import { type Zod, z } from '../../../shared/index.ts';

/** In the project's `.kitvas/`. */
export const FIX_LOG_FILE = 'fixes.jsonl';
/** In `build/json/` of a version, and in the kit's catalog folder. */
export const FIX_BASE_FILE = 'fix-base.json';
export const FIX_LOG_MAX = 5000;
export const FIX_LINES_MAX = 40;

export type FixKind = 'check' | 'verify';

export const FixSchema = z.strictObject({
  /** ISO time of the run that saw the problem gone. */
  at: z.string(),
  kind: z.enum(['check', 'verify']),
  /** `drafts/<slug>/v<N>` or `kits/<kit id>`. */
  place: z.string(),
  kit: z.string(),
  /** The kit's source type; `builtin` for a built-in kit. */
  source: z.string(),
  /** A check's rule id or a verify issue key. */
  rule: z.string(),
  component: z.string().nullable(),
  detail: z.string().nullable(),
  /** The file that changed: version-relative (check), kit-relative (verify). */
  file: z.string().nullable(),
  /** The changed lines, `-old` and `+new`. */
  lines: z.array(z.string()).max(FIX_LINES_MAX),
});

export type Fix = Zod.infer<typeof FixSchema>;

const FixBaseSchema = z.strictObject({
  files: z.record(z.string(), z.string()),
  /** A kit's components in kit.json's order at that run, so an index of its issues names one. */
  names: z.array(z.string()).optional(),
});

/** The text of the files a run saw, path to text, and for a kit its components' names. */
export type FixBase = Zod.infer<typeof FixBaseSchema>;

/** The base in the file; `{ files: {} }` for missing or invalid text. */
export function readFixBase(text: string | undefined): FixBase {
  if (text === undefined) return { files: {} };
  try {
    const parsed = FixBaseSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : { files: {} };
  } catch {
    return { files: {} };
  }
}
