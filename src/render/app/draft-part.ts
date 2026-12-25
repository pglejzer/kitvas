// The draft's own part, or the one the last build left (ADR 0103). The build's stamp keeps what the
// last draft part read with a key over their contents; a build in which none of them changed (only
// the draft's sheets did, say) bundles nothing of it and takes `index.js` and the CSS its modules
// imported as they were, so the sheets keep their order and a frame takes the new sheet alone.

import { isRecord } from '../../shared/index.ts';
import { draftBody } from '../domain/parts.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import type { Bundler, DraftPartInput, DraftPartOutput, IconNames } from '../ports/bundler.ts';
import { type HashInput, sourceHash } from './source-hash.ts';

/** What a stamp keeps of the last draft part: the key over what it read, and its output but `js`. */
export type PartStamp = {
  key: string;
  read: string[];
  css: string;
  outside: string[];
  setup: string;
  icons?: IconNames;
};

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isIconNames = (value: unknown): value is IconNames =>
  isRecord(value) && typeof value.file === 'string' && isStrings(value.names);

/** The part a stamp kept, checked; `undefined` for anything else. */
export function readPartStamp(value: unknown): PartStamp | undefined {
  if (!isRecord(value)) return undefined;
  const { key, read, css, outside, setup, icons } = value;
  if (typeof key !== 'string' || typeof css !== 'string' || typeof setup !== 'string') {
    return undefined;
  }
  if (!isStrings(read) || !isStrings(outside)) return undefined;
  if (icons !== undefined && !isIconNames(icons)) return undefined;
  return { key, read, css, outside, setup, ...(icons === undefined ? {} : { icons }) };
}

/** `now` with the names the last part took from the same file: a name once taken stays. */
const withLast = (now: IconNames, last: IconNames | undefined): IconNames =>
  last?.file === now.file
    ? { file: now.file, names: [...new Set([...last.names, ...now.names])].sort() }
    : now;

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
    const { key: _key, ...output } = last;
    return { part: { js, errors: [], ...output }, stamp: last };
  }
  const bundled = await bundler.draftPart(input);
  const part = bundled.icons
    ? { ...bundled, icons: withLast(bundled.icons, last?.icons) }
    : bundled;
  const { css, outside, setup, read, icons } = part;
  const stamp = { key: keyOf(read), read, css, outside, setup, ...(icons ? { icons } : {}) };
  return { part, stamp };
}
