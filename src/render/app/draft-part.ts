// The draft's own part, or the one the last build left (ADR 0103). The build's stamp keeps what the
// last draft part read with a key over their contents; a build in which none of them changed (only
// the draft's sheets did, say) bundles nothing of it and takes `index.js` and the CSS its modules
// imported as they were, so the sheets keep their order and a frame takes the new sheet alone.

import { isRecord } from '../../shared/index.ts';
import { draftBody } from '../domain/parts.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import type { Bundler, DraftPartInput, DraftPartOutput } from '../ports/bundler.ts';
import { type HashInput, sourceHash } from './source-hash.ts';

/** What a stamp keeps of the last draft part: the key over what it read, and its output but `js`. */
export type PartStamp = {
  key: string;
  read: string[];
  css: string;
  outside: string[];
  setup: string;
};

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** The part a stamp kept, checked; `undefined` for anything else. */
export function readPartStamp(value: unknown): PartStamp | undefined {
  if (!isRecord(value)) return undefined;
  const { key, read, css, outside, setup } = value;
  if (typeof key !== 'string' || typeof css !== 'string' || typeof setup !== 'string') {
    return undefined;
  }
  return isStrings(read) && isStrings(outside) ? { key, read, css, outside, setup } : undefined;
}

/**
 * The draft part for `input`: the last one when `last` holds and `ownFile` still holds its text,
 * else bundled now. `made` is everything else the part depends on, hashed with what it read.
 */
export async function draftPart(
  { bundler, fs }: { bundler: Bundler; fs: BuildFs },
  input: DraftPartInput,
  made: Omit<HashInput, 'files'>,
  last: PartStamp | undefined,
  ownFile: string,
): Promise<{ part: DraftPartOutput; stamp: PartStamp }> {
  const keyOf = (read: string[]): string => sourceHash(fs, { ...made, files: read });
  const kept = last && keyOf(last.read) === last.key ? fs.readText(ownFile) : undefined;
  const js = kept === undefined ? undefined : draftBody(kept);
  if (last && js !== undefined) {
    const { css, outside, setup, read } = last;
    return { part: { js, css, errors: [], outside, setup, read }, stamp: last };
  }
  const part = await bundler.draftPart(input);
  const { css, outside, setup, read } = part;
  return { part, stamp: { key: keyOf(read), read, css, outside, setup } };
}
