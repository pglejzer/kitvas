// The project's folder of a code hand-off, anywhere the person says (ADR 0097): `--root`, the new
// folder of `target --new` and the words of `brief --fresh`. Every other check stays inside it.

import { parse, resolve } from 'node:path';
import {
  bringBack,
  type HandoffFiles,
  type NewFolder,
  putAside,
  readNewFolder,
} from '../../../handoff/index.ts';
import type { ProjectSetup } from '../../../kit/index.ts';
import { handoffAsideDir, KitvasError, sameFolder, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';

export type NewView = { view: 'new'; root: string } & NewFolder;
export type AsideView = { view: 'aside'; root: string; aside: string[] };
export type BackView = {
  view: 'back';
  root: string;
  back: string[];
  replaced: string[];
  merged: string[];
};

type RootDeps = { files: HandoffFiles; projectFiles(project: string): ProjectSetup };

const FRESH_MAX = 80;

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
  if (sameFolder(root, parse(root).root) || sameFolder(root, resolve(ctx.home))) {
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
  deps: RootDeps,
  ctx: CommandContext,
  root: string | undefined,
): NewView {
  if (root === undefined) throw needsRoot(ctx, '--new');
  return { view: 'new', root, ...readNewFolder(setupOf(deps, root), root) };
}

const setupOf = (deps: RootDeps, root: string) => ({
  files: deps.files,
  project: deps.projectFiles(root),
});

/** `target --root <path> --aside`: the starter files wait in the folder kitvas runs in. */
export function runAside(deps: RootDeps, ctx: CommandContext, root: string | undefined): AsideView {
  if (root === undefined) throw needsRoot(ctx, '--aside');
  const aside = putAside(setupOf(deps, root), root, handoffAsideDir(ctx.cwd));
  return { view: 'aside', root, aside };
}

/** `target --root <path> --back`: the files aside come back into the folder they came from. */
export function runBack(deps: RootDeps, ctx: CommandContext, root: string | undefined): BackView {
  if (root === undefined) throw needsRoot(ctx, '--back');
  return { view: 'back', root, ...bringBack(setupOf(deps, root), root, handoffAsideDir(ctx.cwd)) };
}

export function renderNew(data: NewView, t: Translate): string {
  return t(`handoff.target.${data.state}`, { folder: data.root, files: data.starter.join(', ') });
}

export function renderAside(data: AsideView, t: Translate): string {
  return data.aside.length === 0
    ? t('handoff.aside.none', { folder: data.root })
    : t('handoff.aside.done', { folder: data.root, files: data.aside.join(', ') });
}

export function renderBack(data: BackView, t: Translate): string {
  if (data.back.length === 0) return t('handoff.back.none');
  const lines = [t('handoff.back.done', { folder: data.root, files: data.back.join(', ') })];
  if (data.replaced.length > 0) {
    lines.push(t('handoff.back.replaced', { files: data.replaced.join(', ') }));
  }
  if (data.merged.length > 0) {
    lines.push(t('handoff.back.merged', { files: data.merged.join(', ') }));
  }
  return lines.join('\n');
}
