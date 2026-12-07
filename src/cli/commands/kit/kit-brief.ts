// `kitvas kit brief <id> [--names <Name>[,<Name>…]]`: the briefs for the agents that fill what the
// compiler left open in a package `code` kit (ADR 0112). `kit.ts` routes here.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isAdvice, readVerifyFile, VERIFY_FILE, VERIFY_ONLY_FILE } from '../../../checks/index.ts';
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
  /**
   * The kit's last whole verify and last run of named components: whether its `original` step ran,
   * and each issue as its sentence.
   */
  const verified = (kitId: string) =>
    [VERIFY_FILE, VERIFY_ONLY_FILE].flatMap((name) => {
      let text: string;
      try {
        text = readFileSync(join(catalogDir(ctx.cwd, kitId), name), 'utf8');
      } catch {
        return [];
      }
      const file = readVerifyFile(text);
      if (file === undefined) return [];
      const issues = file.issues.map((issue) => ({
        path: issue.path,
        message: ctx.t(issue.key, issue.params),
        advice: isAdvice(issue.key),
      }));
      const only = file.only === undefined ? {} : { only: file.only };
      const original = file.steps.original === 'passed' || file.steps.original === 'failed';
      return [{ hash: file.hash, at: file.at, ...only, original, issues }];
    });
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
