// The project's folder of a code hand-off, anywhere the person says (ADR 0097): `--root`, the new
// folder of `target --new` and the words of `brief --fresh`. Every other check stays inside it.

import { parse, resolve } from 'node:path';
import { type HandoffFiles, readNewFolder } from '../../../handoff/index.ts';
import type { ProjectSetup } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';

export type NewView = { view: 'new'; root: string; state: 'new' | 'empty' };

const FRESH_MAX = 80;
const same = (a: string, b: string): boolean =>
  process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

const needsRoot = (ctx: CommandContext, flag: string): KitvasError =>
  new KitvasError('USAGE', { detail: ctx.t('handoff.usage.root', { flag }) });

/**
 * `--root` made absolute, or undefined without it. The filesystem's root and the home folder are
 * never a project's folder.
 */
export function rootOf(ctx: CommandContext): string | undefined {
  const raw = ctx.flags.root;
  if (raw === undefined) return undefined;
  if (raw.trim() === '') throw new KitvasError('HANDOFF_INVALID', { at: 'root', reason: 'empty' });
  const root = resolve(ctx.cwd, raw);
  if (same(root, parse(root).root) || same(root, resolve(ctx.home))) {
    throw new KitvasError('HANDOFF_OUTSIDE', { path: raw });
  }
  return root;
}

/** `--fresh <words>`: one line of 1 to 80 characters, and only with `--root`. */
export function freshOf(ctx: CommandContext, root: string | undefined): string | undefined {
  const raw = ctx.flags.fresh;
  if (raw === undefined) return undefined;
  if (root === undefined) throw needsRoot(ctx, '--fresh');
  const words = raw.trim();
  const control = [...words].some((char) => {
    const code = char.charCodeAt(0);
    return code < 32 || code === 127;
  });
  if (words === '' || words.length > FRESH_MAX || control) {
    throw new KitvasError('HANDOFF_INVALID', { at: 'fresh', reason: 'words' });
  }
  return words;
}

/** `target --root <path> --new`: is the folder fit for a new project. */
export function runNewFolder(
  deps: { files: HandoffFiles; projectFiles(project: string): ProjectSetup },
  ctx: CommandContext,
  root: string | undefined,
): NewView {
  if (root === undefined) throw needsRoot(ctx, '--new');
  const state = readNewFolder({ files: deps.files, project: deps.projectFiles(root) }, root);
  return { view: 'new', root, state };
}

export function renderNew(data: NewView, t: Translate): string {
  return t(data.state === 'new' ? 'handoff.target.new' : 'handoff.target.empty', {
    folder: data.root,
  });
}
