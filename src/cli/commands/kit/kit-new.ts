// `kitvas kit new <id> --from <source>`: the skeleton of a kit, or the kit of a package or of a
// folder of `.vue` files compiled at once. A folder may lie in another project than the one kitvas
// runs in. `kit.ts` routes here.

import { resolve } from 'node:path';
import {
  type CompileReport,
  type KitSource,
  type NewBase,
  newCompiledKit,
  newKit,
  newVueKit,
  parseSourceFlag,
  sourceFolder,
  sourcePlace,
  type VueReport,
} from '../../../kit/index.ts';
import { KitvasError, projectKitsDir, type Translate } from '../../../shared/index.ts';
import { type CommandContext, requireWorkspace } from '../../registry.ts';
import type { KitDeps } from './kit.ts';
import { renderCompile, renderDescribed } from './kit-compile.ts';

export type KitNewView = {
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
  /** A Vue package or a folder of `.vue` files, in place of the two above: its compile from the types. */
  described?: VueReport;
};

export async function newView(deps: KitDeps, ctx: CommandContext, id: string): Promise<KitNewView> {
  const from = parseSourceFlag(ctx.flags.from);
  if (!from) throw new KitvasError('USAGE', { detail: ctx.t('kits.usage.from') });
  requireWorkspace(ctx);
  const { kits, kitWriter, compiler, reference, projectFiles } = deps;
  const files = projectFiles(ctx.cwd);
  const newDeps = { kits, kitWriter, files, kitsDir: projectKitsDir(ctx.cwd) };
  const { packageFacts, root, draw } = deps;
  const vueDeps = { ...newDeps, compiler, reference, packageFacts, root, draw };
  if (from.package) {
    const project = ctx.cwd;
    const vue = await newVueKit({ ...vueDeps, project }, id, from);
    if (vue !== undefined) return { view: 'new', ...vue };
    const made = await newCompiledKit({ ...newDeps, compiler, reference, project }, id, from);
    return { view: 'new', ...made };
  }
  if (from.type !== 'repo' && from.type !== 'code' && from.type !== 'images') {
    return { view: 'new', ...newKit(newDeps, id, from) };
  }
  const place = sourcePlace(projectFiles, { project: ctx.cwd, home: ctx.home }, from.value);
  const at = { ...from, value: place.path };
  if (from.type === 'code') {
    const project = resolve(ctx.cwd, place.root ?? '');
    const vue = await newVueKit({ ...vueDeps, files: place.files, project }, id, at, place.root);
    if (vue !== undefined) return { view: 'new', ...vue };
  }
  return { view: 'new', ...newKit({ ...newDeps, files: place.files }, id, at, place.root) };
}

const sourceLabel = (source: KitSource): string => {
  switch (source.type) {
    case 'npm':
      return `${source.package} ${source.version}`;
    case 'repo':
      return sourceFolder(source);
    case 'figma':
      return source.url;
    case 'web':
      return source.urls.map(hostOf).join(', ');
    case 'images':
      return 'images';
    case 'code':
      return source.path === undefined
        ? [source.package, source.version].filter(Boolean).join(' ')
        : sourceFolder({ root: source.root, path: source.path });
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

export function renderNew(data: KitNewView, t: Translate): string {
  return [
    t('kits.new.ok', { id: data.id, source: sourceLabel(data.source), path: data.path }),
    ...data.skipped.map((item) =>
      t('kits.new.skipped', { file: item.file, reason: t(item.reason) }),
    ),
    ...(data.base === undefined ? [] : [renderBase(data.base, t)]),
    ...(data.compiled === undefined ? [] : [renderCompile(data.id, data.compiled, t)]),
    ...(data.described === undefined ? [] : [renderDescribed(data.id, data.described, t)]),
  ].join('\n');
}
