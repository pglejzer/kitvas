// `kitvas kit …`: list kits, show one, check it, read one component, print its token sheet, build
// its rendered examples; for project kits also start one, verify it and use it in this project,
// list what its source exports and merge its fragments (`kit-exports.ts`, `kit-merge.ts`), copy
// screenshots into one (`kit-images.ts`), and say what changed in the project (`kit-detect.ts`).

import { join } from 'node:path';
import type {
  CropResult,
  PreviewsResult,
  ScanResult,
  VerifyFile,
  VerifyProgress,
} from '../../../checks/index.ts';
import {
  type CompileReport,
  type DrawExamples,
  findComponent,
  type KitCompiler,
  type KitComponent,
  type KitIssue,
  type KitListItem,
  type KitSource,
  type KitStore,
  type KitSummary,
  type KitWriter,
  type LoadedKit,
  listKits,
  loadKit,
  type NewBase,
  newCompiledKit,
  newKit,
  outdatedComponents,
  type PackageReference,
  type ProjectSetup,
  parseSourceFlag,
  projectIssues,
  type ReadProjectRoot,
  summarizeKit,
  syncGeneratedEntry,
  tokenSheet,
} from '../../../kit/index.ts';
import { buildCatalog, type CatalogReport } from '../../../render/index.ts';
import {
  catalogDir,
  KitvasError,
  projectKitsDir,
  saveProjectKit,
  type Translate,
} from '../../../shared/index.ts';
import { columns } from '../../output/columns.ts';
import {
  type Command,
  type CommandContext,
  defineCommand,
  requireWorkspace,
} from '../../registry.ts';
import type { RenderTools } from '../draft/build.ts';
import { briefView, type KitBriefView, renderBrief } from './kit-brief.ts';
import {
  compileView,
  type KitCompileDescribedView,
  type KitCompileView,
  renderCompile,
  renderDescribed,
} from './kit-compile.ts';
import { detectView, type KitDetectView, renderDetect } from './kit-detect.ts';
import { exportsView, type KitExportsView, renderExports } from './kit-exports.ts';
import { imagesView, type KitImagesView, renderImages } from './kit-images.ts';
import { type KitMergeView, mergeView, renderMerge } from './kit-merge.ts';
import { type KitVerifyView, renderVerify, verifyView } from './kit-verify.ts';
import { projectKitId } from './project-kit.ts';

type IssueLine = { path: string; message: string };

export type KitView =
  | { view: 'list'; kits: KitListItem[] }
  | { view: 'show'; kit: KitSummary }
  | {
      view: 'check';
      id: string;
      valid: boolean;
      issues: IssueLine[];
      /** Without an id: project kit folders hidden by a built-in kit of the same id. */
      shadowed: { id: string; path: string; issues: IssueLine[] }[];
    }
  | { view: 'component'; id: string; component: KitComponent }
  | { view: 'css'; id: string; css: string }
  | ({ view: 'build' } & CatalogReport)
  | ({ view: 'previews' } & PreviewsResult)
  | {
      view: 'new';
      id: string;
      path: string;
      source: KitSource;
      /** Files of an images folder that were not copied, with the reason. */
      skipped: { file: string; reason: string }[];
      /** `code:npm:<package>`: the compile that wrote the kit at once. */
      compiled?: CompileReport;
      /** `code:npm:<package>`: the theme sheet the base took (null: the package has none) and its tokens. */
      base?: NewBase;
    }
  | ({ view: 'scan' } & ScanResult)
  | ({ view: 'crop' } & CropResult)
  | { view: 'use'; id: string }
  | KitDetectView
  | KitImagesView
  | KitVerifyView
  | KitExportsView
  | KitMergeView
  | KitCompileView
  | KitCompileDescribedView
  | KitBriefView;

const problems = (title: string, issues: IssueLine[]): string[] => [
  title,
  ...issues.map((issue) => `  ${issue.path}: ${issue.message}`),
];

const sourceLabel = (source: KitSource): string => {
  switch (source.type) {
    case 'npm':
      return `${source.package} ${source.version}`;
    case 'repo':
      return source.path;
    case 'figma':
      return source.url;
    case 'web':
      return source.urls.map(hostOf).join(', ');
    case 'images':
      return 'images';
    case 'code':
      return source.path ?? [source.package, source.version].filter(Boolean).join(' ');
    case 'builtin':
      return source.type;
  }
};

/** The host of a page URL; the text as written when it does not parse. */
function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** What the base took from the package, or that the package has no theme sheet. */
function renderBase(base: NewBase, t: Translate): string {
  if (base.theme === null) return t('kits.new.noTheme');
  return t('kits.new.base', { theme: base.theme, tokens: base.tokens });
}

function renderView(data: KitView, t: Translate): string {
  switch (data.view) {
    case 'list': {
      if (data.kits.length === 0) return t('kits.list.empty');
      return columns(
        data.kits.map((kit) => [
          kit.id,
          kit.valid ? `${kit.name} ${kit.version}` : t('kits.list.invalid'),
        ]),
      ).join('\n');
    }
    case 'show': {
      const { kit } = data;
      const lines = [
        t('kits.show.title', { name: kit.name, version: kit.version, id: kit.id }),
        t('kits.show.counts', {
          components: kit.components.length,
          tokens: kit.tokens,
          icons: kit.icons,
        }),
        ...columns(kit.components.map((c) => [`  ${c.name}`, c.category, c.description])),
      ];
      if (kit.themes.list.length > 0) {
        lines.push(t('kits.show.themes', { default: kit.themes.default }));
        const rows = kit.themes.list.map((theme) => {
          const attributes = Object.entries(theme.attributes)
            .map(([name, value]) => `${name}="${value}"`)
            .join(' ');
          const rest = [attributes, theme.added ? t('kits.show.themeAdded') : ''].filter(Boolean);
          return [`  ${theme.id}`, theme.label, ...(rest.length > 0 ? [rest.join('  ')] : [])];
        });
        lines.push(...columns(rows));
      }
      if (kit.addedTokens.length > 0) {
        lines.push(t('kits.show.addedTokens', { paths: kit.addedTokens.join(', ') }));
      }
      if (kit.outdated.length > 0) {
        const list = kit.outdated.map((item) => `${item.name} (${t(`kits.show.${item.reason}`)})`);
        lines.push(t('kits.show.outdated', { list: list.join(', ') }));
      }
      if (kit.gaps.length > 0) {
        lines.push(t('kits.show.gaps', { count: kit.gaps.length }));
        for (const gap of kit.gaps) {
          const reason = gap.reason === 'part' ? t('kits.show.gapPart') : gap.reason;
          lines.push(`  ${gap.path}  ${reason}`);
        }
      }
      if (kit.issues > 0) lines.push(t('kits.show.issues', { count: kit.issues, id: kit.id }));
      return lines.join('\n');
    }
    case 'check': {
      const lines = data.valid
        ? [t('kits.check.ok', { id: data.id })]
        : problems(t('kits.check.failed', { id: data.id, count: data.issues.length }), data.issues);
      for (const hidden of data.shadowed) {
        const title = t('kits.check.failed', { id: hidden.path, count: hidden.issues.length });
        lines.push(...problems(title, hidden.issues));
      }
      return lines.join('\n');
    }
    case 'component':
      return [
        t('kits.component.title', { name: data.component.name, id: data.id }),
        JSON.stringify(data.component, null, 2),
      ].join('\n');
    case 'css':
      return data.css;
    case 'build': {
      const counts = { id: data.id, shown: data.shown.length, skipped: data.skipped.length };
      if (!data.built) {
        return [
          t('kits.build.failed', { id: data.id, count: data.errors.length }),
          ...data.errors.map(
            (error) => `  ${error.file}:${error.line}:${error.column} ${error.message}`,
          ),
        ].join('\n');
      }
      return t(data.cached ? 'kits.build.cached' : 'kits.build.ok', { ...counts, path: data.path });
    }
    case 'previews': {
      const key = data.cached ? 'kits.previews.cached' : 'kits.previews.ok';
      const counts = { id: data.id, components: data.components.length, icons: data.icons };
      return [
        t(key, { ...counts, path: data.path }),
        ...data.failed.map((miss) => t('kits.previews.failed', miss)),
      ].join('\n');
    }
    case 'new':
      return [
        t('kits.new.ok', { id: data.id, source: sourceLabel(data.source), path: data.path }),
        ...data.skipped.map((item) =>
          t('kits.new.skipped', { file: item.file, reason: t(item.reason) }),
        ),
        ...(data.base === undefined ? [] : [renderBase(data.base, t)]),
        ...(data.compiled === undefined ? [] : [renderCompile(data.id, data.compiled, t)]),
      ].join('\n');
    case 'compile':
      return renderCompile(data.id, data, t);
    case 'compile-described':
      return renderDescribed(data.id, data, t);
    case 'brief':
      return renderBrief(data, t);
    case 'scan':
      return [
        t('kits.scan.ok', { count: data.pages.length, id: data.id }),
        ...data.pages.map((page) => t('kits.scan.page', page)),
      ].join('\n');
    case 'crop':
      return [
        t('kits.crop.ok', { count: data.written.length, id: data.id }),
        ...data.errors.map((error) => t('kits.crop.failed', error)),
      ].join('\n');
    case 'use':
      return t('kits.use.ok', { id: data.id });
    case 'detect':
      return renderDetect(data, t);
    case 'verify':
      return renderVerify(data, t);
    case 'images':
      return renderImages(data, t);
    case 'exports':
      return renderExports(data, t);
    case 'merge':
      return renderMerge(data, t);
  }
}

export type KitDeps = {
  /** Both layers: built-in kits, then the project's `.kitvas/kits/`. */
  kits: KitStore;
  /** Writes into project kit folders: `kit new`, `generated/kit.ts`. */
  kitWriter: KitWriter;
  /** The project on disk, for the project checks and `kit new`. */
  projectFiles(project: string): ProjectSetup;
  /** `render` is called once per catalog build, so the bundler and Sass only start when needed. */
  render(): RenderTools;
  /** `kit verify`: the checks module's verifyKit, with its tools; `progress` hears each page. */
  verify(
    project: string,
    id: string,
    only?: readonly string[],
    progress?: VerifyProgress,
  ): Promise<VerifyFile>;
  /** `kit scan`: the checks module's scanKit, with its browser and address lookup. */
  scan(
    project: string,
    id: string,
    options: { urls: string[]; allowPrivate: boolean },
  ): Promise<ScanResult>;
  /** `kit crop`: the checks module's cropKit, with its browser. */
  crop(project: string, id: string): Promise<CropResult>;
  /** `kit previews`: the checks module's makePreviews, with its tools and browser (ADR 0075). */
  previews(project: string, id: string): Promise<PreviewsResult>;
  /** `kit compile`, `kit brief` and `kit new --from code:npm:`: the compiler (ADR 0112). */
  compiler: KitCompiler;
  /** `kit compile` and `kit new --from code:npm:`: the package's own render in the check's browser. */
  reference?: PackageReference | undefined;
  /** `kit compile` of an `npm` or `repo` kit: the project's root file, for its providers and styles. */
  root: ReadProjectRoot;
  /** `kit compile` of an `npm` or `repo` kit: the checks module's drawExamples, with its browser. */
  draw: DrawExamples;
};

export function createKitCommand(deps: KitDeps): Command {
  const idAt = (ctx: CommandContext, index: number): string =>
    ctx.positionals[index] ?? projectKitId(deps.kits, ctx);
  const requiredId = (ctx: CommandContext, command: string): string => {
    const id = ctx.positionals[1];
    if (!id) throw new KitvasError('USAGE', { detail: ctx.t('kits.usage.id', { command }) });
    return id;
  };
  const lines = (ctx: CommandContext, issues: KitIssue[]): IssueLine[] =>
    issues.map((issue) => ({ path: issue.path, message: ctx.t(issue.key, issue.params) }));
  /** loadKit's issues plus, for a kit of the project, the checks against the project on disk. */
  const allIssues = (loaded: LoadedKit): KitIssue[] =>
    loaded.project === undefined
      ? loaded.issues
      : [...loaded.issues, ...projectIssues(deps.projectFiles(loaded.project), loaded)];

  return defineCommand<KitView>({
    name: 'kit',
    summary: 'command.kit.summary',
    async run(ctx) {
      const sub = ctx.positionals[0] ?? 'show';
      switch (sub) {
        case 'list':
          return { view: 'list', kits: listKits(deps.kits) };
        case 'show': {
          const id = idAt(ctx, 1);
          const loaded = loadKit(deps.kits, id);
          const outdated =
            loaded.project === undefined
              ? []
              : outdatedComponents(
                  { kits: deps.kits, kitWriter: deps.kitWriter, files: deps.projectFiles(ctx.cwd) },
                  id,
                );
          return { view: 'show', kit: summarizeKit(loaded, outdated) };
        }
        case 'check': {
          const explicit = ctx.positionals[1] !== undefined;
          const id = idAt(ctx, 1);
          const issues = allIssues(loadKit(deps.kits, id));
          const hidden: string[] = explicit ? [] : (deps.kits.shadowedIds?.() ?? []);
          return {
            view: 'check',
            id,
            valid: issues.length === 0,
            issues: lines(ctx, issues),
            shadowed: hidden.map((hiddenId) => ({
              id: hiddenId,
              path: join(projectKitsDir(ctx.cwd), hiddenId),
              issues: lines(ctx, [
                { path: 'id', key: 'kitIssue.idTaken', params: { id: hiddenId } },
              ]),
            })),
          };
        }
        case 'component': {
          const name = ctx.positionals[1];
          if (!name) throw new KitvasError('USAGE', { detail: ctx.t('kits.usage.component') });
          const id = idAt(ctx, 2);
          return { view: 'component', id, component: findComponent(loadKit(deps.kits, id), name) };
        }
        case 'css': {
          const id = idAt(ctx, 1);
          return { view: 'css', id, css: tokenSheet(loadKit(deps.kits, id)) };
        }
        case 'build': {
          const id = idAt(ctx, 1);
          requireWorkspace(ctx);
          syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
          const tools = deps.render();
          try {
            const report = await buildCatalog(
              { kits: deps.kits, ...tools },
              id,
              catalogDir(ctx.cwd, id),
            );
            return { view: 'build', ...report };
          } finally {
            await tools.bundler.dispose();
            await tools.styles.dispose();
            await tools.utility.dispose();
          }
        }
        case 'previews': {
          // The studio runs it as a job when the editor's Insert pane asks for previews.
          const id = idAt(ctx, 1);
          requireWorkspace(ctx);
          return { view: 'previews', ...(await deps.previews(ctx.cwd, id)) };
        }
        case 'new': {
          const id = requiredId(ctx, 'new');
          const from = parseSourceFlag(ctx.flags.from);
          if (!from) throw new KitvasError('USAGE', { detail: ctx.t('kits.usage.from') });
          requireWorkspace(ctx);
          const newDeps = {
            kits: deps.kits,
            kitWriter: deps.kitWriter,
            files: deps.projectFiles(ctx.cwd),
            kitsDir: projectKitsDir(ctx.cwd),
          };
          const created = from.package
            ? await newCompiledKit(
                {
                  ...newDeps,
                  compiler: deps.compiler,
                  reference: deps.reference,
                  project: ctx.cwd,
                },
                id,
                from,
              )
            : newKit(newDeps, id, from);
          return { view: 'new', ...created };
        }
        case 'compile': {
          const id = requiredId(ctx, 'compile');
          requireWorkspace(ctx);
          return compileView(deps, ctx, id);
        }
        case 'brief': {
          const id = requiredId(ctx, 'brief');
          requireWorkspace(ctx);
          return briefView(deps, ctx, id);
        }
        case 'scan': {
          const id = requiredId(ctx, 'scan');
          requireWorkspace(ctx);
          const result = await deps.scan(ctx.cwd, id, {
            urls: ctx.flags.url,
            allowPrivate: ctx.flags.allowPrivate,
          });
          return { view: 'scan', ...result };
        }
        case 'crop': {
          const id = requiredId(ctx, 'crop');
          requireWorkspace(ctx);
          return { view: 'crop', ...(await deps.crop(ctx.cwd, id)) };
        }
        case 'use': {
          const id = requiredId(ctx, 'use');
          requireWorkspace(ctx);
          syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
          saveProjectKit(ctx.cwd, id);
          return { view: 'use', id };
        }
        case 'detect':
          return detectView(deps, ctx);
        case 'verify': {
          const id = idAt(ctx, 1);
          requireWorkspace(ctx);
          return verifyView(deps, ctx, id);
        }
        case 'images': {
          const id = requiredId(ctx, 'images');
          requireWorkspace(ctx);
          return imagesView(deps, ctx, id);
        }
        case 'exports':
          return exportsView(deps, idAt(ctx, 1));
        case 'merge':
          return mergeView(deps, ctx, requiredId(ctx, 'merge'));
        default:
          throw new KitvasError('USAGE', { detail: ctx.t('kits.usage.unknown', { name: sub }) });
      }
    },
    render: renderView,
  });
}
