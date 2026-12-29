// The vendor part of a draft (ADR 0102): `build/js/vendor.js`, every module from outside the
// version's `src/` folder, and its stamp `build/json/vendor.json` with the part's key and the CSS
// that comes with it: the kit's style files, then what the part's modules import. A build whose
// key matches the stamp reads that CSS back and builds nothing of the part; any other builds the
// part and the kit's style files, and writes them once the whole build has no errors.

import { join } from 'node:path';
import { serializeJson } from '../../drafts/index.ts';
import type { LoadedKit } from '../../kit/index.ts';
import type { BuildError } from '../domain/report.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import type { Bundler, VendorPartInput } from '../ports/bundler.ts';
import type { StylePipeline } from '../ports/style-pipeline.ts';
import { addedFonts, joinSheets } from './project-kit.ts';

/** The vendor part a build uses; `js` only when it was built now and is still to be written. */
export type VendorPart = { key: string; css: string; errors: BuildError[]; js?: string };

type VendorStamp = { key: string; css: string };

function readVendorStamp(text: string | undefined): VendorStamp | undefined {
  if (text === undefined) return undefined;
  try {
    const raw = JSON.parse(text) as { key?: unknown; css?: unknown };
    if (typeof raw.key !== 'string' || typeof raw.css !== 'string') return undefined;
    return { key: raw.key, css: raw.css };
  } catch {
    return undefined;
  }
}

const partFile = (versionDir: string): string => join(versionDir, 'build', 'js', 'vendor.js');
const stampFile = (versionDir: string): string => join(versionDir, 'build', 'json', 'vendor.json');

export type VendorDeps = { bundler: Bundler; styles: StylePipeline; fs: BuildFs };

/**
 * The vendor part with `input.key`: the one on disk when its stamp has that key, else built
 * together with the kit's style files. `input` has the draft part's aliases and project.
 */
export async function vendorPart(
  { bundler, styles, fs }: VendorDeps,
  kit: LoadedKit,
  input: VendorPartInput,
): Promise<VendorPart> {
  const { workingDir, key } = input;
  const stamp = readVendorStamp(fs.readText(stampFile(workingDir)));
  if (stamp?.key === key && fs.exists(partFile(workingDir))) {
    return { key, css: stamp.css, errors: [] };
  }
  const [part, sheets] = await Promise.all([
    bundler.vendorPart(input),
    styles.compile(
      kit.kit.runtime.styles.files.map((file) => join(kit.dir, file)),
      workingDir,
    ),
  ]);
  const css = joinSheets([addedFonts(fs, kit), sheets.css, part.css]);
  return { key, css, errors: [...part.errors, ...sheets.errors], js: part.js };
}

/** Writes a part built now; the stamp goes last, so a half-written part never counts as built. */
export function writeVendorPart(fs: BuildFs, versionDir: string, part: VendorPart): void {
  if (part.js === undefined) return;
  fs.writeText(partFile(versionDir), part.js);
  fs.writeText(
    stampFile(versionDir),
    serializeJson({ schemaVersion: 1, key: part.key, css: part.css }),
  );
}
