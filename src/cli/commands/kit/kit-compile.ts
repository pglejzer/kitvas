// `kitvas kit compile <id> [--names <Name>[,<Name>…]]`: a package `code` kit written again from its
// installed package (ADR 0112), or an `npm` or `repo` kit, and the kit of a Vue package, from the
// types of its source, its examples then tried in the catalog. `kit.ts` routes here.

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { FIX_BASE_FILE } from '../../../checks/index.ts';
import {
  type CompileReport,
  compileDescribedKit,
  compileKit,
  compileVueKit,
  type DescribedReport,
  openAfter,
  type ReferenceReport,
  sourceFolder,
  type TrialReport,
  trialKit,
} from '../../../kit/index.ts';
import { catalogDir, ownPath, type Translate } from '../../../shared/index.ts';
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

/** A kit read from types, with what its trial in the catalog gave and, of a Vue package, its own render. */
export type DescribedView = DescribedReport & { trial: TrialReport; reference?: ReferenceReport };

export type KitCompileDescribedView = { view: 'compile-described'; id: string } & DescribedView;

export async function compileView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitCompileView | KitCompileDescribedView> {
  const view = await compiledView(deps, ctx, id);
  // What the compiler rewrote is no agent's fix: the next verify starts the log's comparison anew.
  rmSync(ownPath(join(catalogDir(ctx.cwd, id), FIX_BASE_FILE)), { force: true });
  return view;
}

/** The kit compiled by the road of its source: a Vue package or folder, an `npm` or `repo` source, else a package copied. */
async function compiledView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitCompileView | KitCompileDescribedView> {
  const { kits, kitWriter, compiler, reference, projectFiles, root, draw, packageFacts } = deps;
  const names = chosenNames(ctx);
  const vue = await compileVueKit(
    { kits, kitWriter, compiler, reference, projectFiles, root, draw, packageFacts },
    id,
    names,
  );
  if (vue !== undefined) return { view: 'compile-described', id, ...vue };
  // The bundler reads what a package exports at run time, as `kit exports` does.
  const tools = deps.render();
  let described: Awaited<ReturnType<typeof compileDescribedKit>>;
  try {
    described = await compileDescribedKit(
      { kits, kitWriter, compiler, bundler: tools.bundler, root, projectFiles },
      id,
      names,
    );
  } finally {
    await disposeRenderTools(tools);
  }
  if (described === undefined) {
    return {
      view: 'compile',
      id,
      ...(await compileKit({ kits, kitWriter, compiler, reference, projectFiles }, id, names)),
    };
  }
  // The examples read from the types, tried in the catalog.
  const trial = await trialKit(
    { kits, kitWriter, draw, projectFiles },
    ctx.cwd,
    id,
    described.described,
    described.named,
    described.around,
  );
  const { report } = described;
  const open = openAfter(report.open, trial.categorised);
  const taken = { ...report.root, open: [...report.root.open, ...trial.unset] };
  return { view: 'compile-described', id, ...report, root: taken, open, trial };
}

/** The trial's lines: skipped without a browser, else the provider kept, what drew, the tokens read and what is open. */
function trialLines({ trial }: DescribedView, t: Translate): string[] {
  if (!trial.browser) return [t('kits.compile.trialSkipped')];
  return [
    ...trial.providers.map((name) => t('kits.compile.trialProvider', { name })),
    ...(trial.left.length === 0
      ? []
      : [t('kits.compile.trialLeft', { names: trial.left.join(', ') })]),
    t('kits.compile.trialDrawn', { drawn: trial.drawn, rounds: trial.rounds }),
    ...(trial.tokens === 0 ? [] : [t('kits.compile.trialTokens', { count: trial.tokens })]),
    ...(trial.schemes.length === 0
      ? []
      : [t('kits.compile.trialSchemes', { names: trial.schemes.join(', ') })]),
    ...(trial.open.length === 0
      ? []
      : [t('kits.compile.trialOpen', { names: trial.open.join(', ') })]),
  ];
}

/**
 * What was read from the types, what was removed, what did not resolve and what was left out, then
 * what the trial gave.
 */
export function renderDescribed(id: string, report: DescribedView, t: Translate): string {
  const { source, root } = report;
  const taken = root.providers.length + root.imports.length;
  return [
    t('kits.compile.described', {
      id,
      components: report.components,
      from: source.type === 'npm' ? `${source.package} ${source.version}` : sourceFolder(source),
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
    ...(taken === 0
      ? []
      : [
          t('kits.compile.describedRoot', {
            file: root.file ?? '',
            providers: root.providers.length,
            imports: root.imports.length,
          }),
        ]),
    ...(root.tailwind === null
      ? []
      : [t('kits.compile.describedTailwind', { entry: root.tailwind })]),
    ...(root.open.length === 0
      ? []
      : [t('kits.compile.describedOpen', { names: root.open.join(', ') })]),
    ...(!report.unstyled || report.trial.tokens > 0
      ? []
      : [
          t(
            root.open.includes('styles.tailwind.entry')
              ? 'kits.compile.describedNoStyleTailwind'
              : 'kits.compile.describedNoStyle',
          ),
          ...(report.unset === 0
            ? []
            : [t('kits.compile.describedNoStyleUnset', { count: report.unset })]),
        ]),
    ...trialLines(report, t),
    ...(report.reference === undefined ? [] : referenceLines(report.reference, t)),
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
