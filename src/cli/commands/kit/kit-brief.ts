// `kitvas kit brief <id> [--names <Name>[,<Name>…]]`: the briefs for the agents that fill what the
// compiler left open in a package `code` kit (ADR 0112). `kit.ts` routes here.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readVerifyFile, VERIFY_FILE } from '../../../checks/index.ts';
import { type BriefReport, briefKit } from '../../../kit/index.ts';
import { catalogDir, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';
import type { KitDeps } from './kit.ts';
import { chosenNames } from './kit-compile.ts';

export type KitBriefView = { view: 'brief'; id: string } & BriefReport;

export async function briefView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitBriefView> {
  /** The kit's last verify, each issue as its sentence. */
  const verified = (kitId: string) => {
    let text: string | undefined;
    try {
      text = readFileSync(join(catalogDir(ctx.cwd, kitId), VERIFY_FILE), 'utf8');
    } catch {
      return undefined;
    }
    const file = readVerifyFile(text);
    if (file === undefined) return undefined;
    const issues = file.issues.map((issue) => ({
      path: issue.path,
      message: ctx.t(issue.key, issue.params),
    }));
    return { hash: file.hash, issues };
  };
  const { kits, kitWriter, compiler } = deps;
  const report = await briefKit({ kits, kitWriter, compiler, verified }, id, chosenNames(ctx));
  return { view: 'brief', id, ...report };
}

export function renderBrief(data: KitBriefView, t: Translate): string {
  if (data.briefs.length === 0) return t('kits.brief.none', { id: data.id });
  return [
    t('kits.brief.ok', { count: data.briefs.length, id: data.id }),
    ...data.briefs.map((brief) => {
      const names = brief.names.join(', ');
      return `  ${t('kits.brief.line', { path: brief.path, names, members: brief.members })}`;
    }),
  ].join('\n');
}
