// `kitvas kit compile <id> [--names <Name>[,<Name>…]]`: a package `code` kit written again from its
// installed package (ADR 0112). `kit.ts` routes here.

import { type CompileReport, compileKit } from '../../../kit/index.ts';
import type { Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';
import type { KitDeps } from './kit.ts';
import { namesOf } from './kit-verify.ts';

export type KitCompileView = { view: 'compile'; id: string } & CompileReport;

/** The components `--names` chooses; undefined for all of them. */
export function chosenNames(ctx: CommandContext): string[] | undefined {
  const names = namesOf(ctx.flags.names);
  return names.length > 0 ? names : undefined;
}

export async function compileView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitCompileView> {
  const { kits, kitWriter, compiler } = deps;
  const report = await compileKit({ kits, kitWriter, compiler }, id, chosenNames(ctx));
  return { view: 'compile', id, ...report };
}

/** The counts, then each component not compiled and each left out, with why. */
export function renderCompile(id: string, report: CompileReport, t: Translate): string {
  return [
    t('kits.compile.ok', {
      package: report.package,
      version: report.version,
      id,
      ...report.counts,
      changed: report.changed.length,
    }),
    ...report.notCompiled.map((one) => t('kits.compile.notCompiled', one)),
    ...report.failed.map((one) => t('kits.compile.failed', one)),
  ].join('\n');
}
