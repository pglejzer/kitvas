// Use case: `kitvas handoff target --root <path> --aside | --back`. The starter files of a new
// repository's clone wait in the aside folder while the project's generator runs, then come back:
// the person's README, licence and `.gitattributes` replace the generator's, `.gitignore` is merged
// (ADR 0152).

import { join } from 'node:path';
import { KitvasError, z } from '../../../shared/index.ts';
import { isStarter, type NewFolderDeps, readNewFolder } from './new-folder.ts';

export type AsideDeps = NewFolderDeps;

const ASIDE_FILE = 'aside.json';
const Aside = z.object({
  schemaVersion: z.literal(1),
  root: z.string(),
  files: z.array(z.string().refine(isStarter)),
});

export const samePath = (a: string, b: string): boolean =>
  process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

const unreadable = (at: 'aside' | 'back', name: string): never => {
  throw new KitvasError('HANDOFF_INVALID', { at, reason: name });
};

const busy = (path: string): KitvasError => new KitvasError('HANDOFF_ASIDE_BUSY', { path });

function readAside(
  deps: AsideDeps,
  asideDir: string,
): { root: string; files: string[] } | undefined {
  const text = deps.files.readText(join(asideDir, ASIDE_FILE));
  return text === undefined ? undefined : Aside.parse(JSON.parse(text));
}

/** The person's lines that `kept` lacks, after it, each on a line of its own. */
function merged(kept: string, mine: string): string {
  const seen = new Set(kept.split(/\r?\n/).map((line) => line.trim()));
  const added: string[] = [];
  for (const line of mine.split(/\r?\n/).map((part) => part.trim())) {
    if (line !== '' && !seen.has(line)) {
      seen.add(line);
      added.push(`${line}\n`);
    }
  }
  return `${kept === '' || kept.endsWith('\n') ? kept : `${kept}\n`}${added.join('')}`;
}

/** Moves the starter files of `root` into `asideDir`; returns their names. Nothing else moves. */
export function putAside(deps: AsideDeps, root: string, asideDir: string): string[] {
  const lying = readAside(deps, asideDir);
  if (lying !== undefined) throw busy(lying.root);
  const { starter } = readNewFolder(deps, root);
  if (starter.length === 0) return [];
  const kept = starter.map((name) => ({
    path: `files/${name}`,
    content: deps.files.readBytes(join(root, name)) ?? unreadable('aside', name),
  }));
  deps.files.replaceFolder(asideDir, [
    {
      path: ASIDE_FILE,
      content: JSON.stringify({ schemaVersion: 1, root, files: starter }, null, 2),
    },
    ...kept,
  ]);
  for (const name of starter) deps.files.removeFile(join(root, name));
  return starter;
}

/** Brings the files aside back into `root`; empty lists when nothing lies aside. */
export function bringBack(
  deps: AsideDeps,
  root: string,
  asideDir: string,
): { back: string[]; replaced: string[]; merged: string[] } {
  const aside = readAside(deps, asideDir);
  const answer = { back: [] as string[], replaced: [] as string[], merged: [] as string[] };
  if (aside === undefined) return answer;
  if (!samePath(aside.root, root)) throw busy(aside.root);
  const kept = aside.files.map((name) => ({
    name,
    bytes: deps.files.readBytes(join(asideDir, 'files', name)) ?? unreadable('back', name),
  }));
  for (const { name, bytes } of kept) {
    const target = join(root, name);
    const there = deps.files.readText(target);
    if (name === '.gitignore' && there !== undefined) {
      deps.files.writeFile(target, merged(there, new TextDecoder().decode(bytes)));
      answer.merged.push(name);
    } else {
      if (there !== undefined) answer.replaced.push(name);
      deps.files.writeFile(target, bytes);
    }
    answer.back.push(name);
  }
  deps.files.replaceFolder(asideDir, []);
  return answer;
}
