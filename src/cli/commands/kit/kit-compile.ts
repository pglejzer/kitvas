// `kitvas kit compile <id> [--names <Name>[,<Name>…]]`: a package `code` kit written again from its
// installed package (ADR 0112). `kit.ts` routes here.

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { FIX_BASE_FILE } from '../../../checks/index.ts';
import {
  type CompileReport,
  compileDescribedKit,
  compileKit,
  type DescribedReport,
  type ReferenceReport,
} from '../../../kit/index.ts';
import { catalogDir, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';
import { disposeRenderTools } from '../draft/build.ts';
import type { KitDeps } from './kit.ts';
import { namesOf } from './kit-verify.ts';

export type KitCompileView = { view: 'compile'; id: string } & CompileReport;

/** The components `--names` chooses; undefined for all of them. */
export function chosenNames(ctx: CommandContext): string[] | undefined {
  const names = namesOf(ctx.flags.names);
  return names.length > 0 ? names : undefined;
}

export type KitCompileDescribedView = { view: 'compile-described'; id: string } & DescribedReport;

export async function compileView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitCompileView | KitCompileDescribedView> {
  const { kits, kitWriter, compiler, reference, projectFiles } = deps;
  const names = chosenNames(ctx);
  // The bundler reads what a package exports at run time, as `kit exports` does.
  const tools = deps.render();
  let described: DescribedReport | undefined;
  try {
    described = await compileDescribedKit(
      { kits, kitWriter, compiler, bundler: tools.bundler },
      id,
      names,
    );
  } finally {
    await disposeRenderTools(tools);
  }
  const view: KitCompileView | KitCompileDescribedView =
    described === undefined
      ? {
          view: 'compile',
          id,
          ...(await compileKit({ kits, kitWriter, compiler, reference, projectFiles }, id, names)),
        }
      : { view: 'compile-described', id, ...described };
  // What the compiler rewrote is no agent's fix: the next verify starts the log's comparison anew.
  rmSync(join(catalogDir(ctx.cwd, id), FIX_BASE_FILE), { force: true });
  return view;
}

/** What was read from the types, what was removed, what did not resolve and what was left out. */
export function renderDescribed(id: string, report: DescribedReport, t: Translate): string {
  const { source } = report;
  return [
    t('kits.compile.described', {
      id,
      components: report.components,
      from: source.type === 'npm' ? `${source.package} ${source.version}` : source.path,
      open: report.open.length,
      helpers: report.helpers,
      styleProps: report.styleProps,
    }),
    ...(report.removed.length === 0
      ? []
      : [t('kits.compile.describedRemoved', { names: report.removed.join(', ') })]),
    ...(report.missing.length === 0
      ? []
      : [t('kits.compile.describedMissing', { modules: report.missing.join(', ') })]),
    ...(report.skipped.length === 0
      ? []
      : [t('kits.compile.describedSkipped', { count: report.skipped.length })]),
  ].join('\n');
}

/** What the package's own render gave: how many it drew and each it refused, or why it did not run. */
function referenceLines(reference: ReferenceReport, t: Translate): string[] {
  if (reference.state === 'ran') {
    return [
      t('kits.compile.drawn', { drawn: reference.drawn }),
      ...reference.refused.map((one) => t('kits.compile.refused', one)),
    ];
  }
  if (reference.state === 'kept') {
    return [t('kits.compile.kept', { why: reference.why, drawn: reference.drawn })];
  }
  return [t('kits.compile.notRun', { why: reference.why })];
}

/**
 * The counts, the files removed, what the package's own render gave and how many copies took what
 * it drew at rest, then each component not compiled, each drawn in place and each left out, with
 * why.
 */
export function renderCompile(id: string, report: CompileReport, t: Translate): string {
  return [
    t('kits.compile.ok', {
      package: report.package,
      version: report.version,
      id,
      ...report.counts,
      changed: report.changed.length,
    }),
    ...(report.removed.length === 0
      ? []
      : [
          t('kits.compile.removed', {
            count: report.removed.length,
            paths: report.removed.join(', '),
          }),
        ]),
    ...referenceLines(report.reference, t),
    ...(report.measured === 0 ? [] : [t('kits.compile.measured', { measured: report.measured })]),
    ...report.notCompiled.map((one) => t('kits.compile.notCompiled', one)),
    ...report.inPlace.map((name) => t('kits.compile.inPlace', { name })),
    ...report.failed.map((one) => t('kits.compile.failed', one)),
  ].join('\n');
}
