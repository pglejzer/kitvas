// Use case: the latest version of a draft as a page that leaves the studio: one production script
// without element ids, the kit's names or the studio's frame runtime, and one sheet from the same
// bundle (CSS Modules names are made per bundle). The build of `build-draft.ts` runs first: it
// holds every guard and writes the generated entries.

import { join } from 'node:path';
import { inspectLayout } from '../../drafts/index.ts';
import { swapColors, tokenSheet } from '../../kit/index.ts';
import { PLUGIN_ROOT } from '../../shared/index.ts';
import { mountSource } from '../domain/mount.ts';
import { buildDraft, type RenderDeps } from './build-draft.ts';
import { draftInputs, FIND_DOM_NODE_RUNTIME } from './draft-entry.ts';
import { addedFonts, joinSheets, probeNames, utilityBuild } from './project-kit.ts';

/** What the entry of a published page imports as `kitvas-frame`. */
const ALONE_RUNTIME = join(PLUGIN_ROOT, 'client', 'frame', 'alone.ts');

export type PublishedDraft = {
  version: number;
  /** The version's folder in the draft: `v2`. */
  base: string;
  title: string;
  js: string;
  css: string;
  /** The files of the version's `src/img`, relative to it, forward slashes; none without the folder. */
  images: string[];
};

/** `undefined` when the draft does not build. */
export async function publishDraft(
  deps: RenderDeps,
  slug: string,
): Promise<PublishedDraft | undefined> {
  const { drafts, kits, bundler, styles, fs } = deps;
  if (!(await buildDraft(deps, slug)).built) return undefined;
  const { draft, version, base, kit } = inspectLayout(drafts, kits, slug);
  const { common, mount } = draftInputs(drafts, fs, kit, slug, base);
  const versionDir = common.workingDir;
  const sourceDir = join(versionDir, 'src');
  const tsxDir = join(sourceDir, 'tsx');
  const source = mountSource({
    ...mount,
    things: false,
    unmarked: [],
    runtime: '',
    kit: false,
  });
  const [bundle, utility, kitSheets, draftSheets] = await Promise.all([
    bundler.bundle({
      ...common,
      alias: {
        ...common.alias,
        'kitvas-frame': ALONE_RUNTIME,
        'kitvas-find-dom-node': FIND_DOM_NODE_RUNTIME,
      },
      entry: { name: 'kitvas-mount.tsx', source: `import 'kitvas-find-dom-node';\n${source}` },
      production: true,
    }),
    utilityBuild(
      deps.utility,
      fs,
      kit,
      fs
        .listFiles(tsxDir)
        .filter((name) => /\.tsx?$/.test(name))
        .map((name) => join(tsxDir, name)),
      probeNames(kit),
    ),
    styles.compile(
      kit.kit.runtime.styles.files.map((file) => join(kit.dir, file)),
      versionDir,
    ),
    styles.compile([join(sourceDir, 'scss', 'index.scss')], versionDir, sourceDir),
  ]);
  const errors = [
    ...bundle.errors,
    ...(utility?.errors ?? []),
    ...kitSheets.errors,
    ...draftSheets.errors,
  ];
  if (errors.length > 0) return undefined;
  // The order of a build's sheet (`build-draft.ts`).
  const css = joinSheets([
    tokenSheet(kit),
    swapColors(
      joinSheets([utility?.css ?? '', addedFonts(fs, kit), kitSheets.css, bundle.css]),
      kit.swaps,
    ),
    draftSheets.css,
  ]);
  const [smallJs, smallCss] = await Promise.all([
    bundler.minify(bundle.js, 'js'),
    bundler.minify(css, 'css'),
  ]);
  return {
    version,
    base,
    title: draft.title,
    js: smallJs,
    css: smallCss,
    images: fs.listFiles(join(sourceDir, 'img')),
  };
}
