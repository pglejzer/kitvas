// Use case: build the latest version of a draft into a page. Its script comes in two parts (ADR
// 0102): the draft's own modules in `index.js`, bundled again only when a file they read changed
// (ADR 0103), and in `vendor.js` everything they import from outside the version's `src/` folder,
// built again only when its key changes.

import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';
import {
  checkLayout,
  DEFAULT_STATES,
  type DraftStore,
  drawnThings,
  inspectLayout,
  readOptions,
  readSharedValues,
  StatesSchema,
  serializeJson,
} from '../../drafts/index.ts';
import {
  iconPackageOf,
  type KitStore,
  type KitWriter,
  type LoadedKit,
  swapColors,
  syncGeneratedEntry,
  tokenSheet,
} from '../../kit/index.ts';
import { type Issue, KitvasError, PLUGIN_ROOT } from '../../shared/index.ts';
import { mountSource } from '../domain/mount.ts';
import { DRAFT_SCRIPTS, pageHtml } from '../domain/page.ts';
import { draftBanner } from '../domain/parts.ts';
import { type BuildReport, buildFiles } from '../domain/report.ts';
import { type ElementId, elementIds, idsFile, readSites, siteMap } from '../domain/sites.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import type { Bundler, DraftPartOutput } from '../ports/bundler.ts';
import type { StylePipeline } from '../ports/style-pipeline.ts';
import type { UtilityCss } from '../ports/utility-css.ts';
import { draftPart, type PartStamp, readPartStamp } from './draft-part.ts';
import {
  joinSheets,
  mountProviders,
  probeNames,
  projectInputs,
  sameFiles,
  utilityBuild,
  writeTailwindFile,
} from './project-kit.ts';
import { mayRead, sourceHash } from './source-hash.ts';
import { type VendorPart, vendorPart, writeVendorPart } from './vendor-part.ts';

export type RenderDeps = {
  drafts: DraftStore;
  kits: KitStore;
  bundler: Bundler;
  styles: StylePipeline;
  fs: BuildFs;
  /** Files of kitvas that end up in every bundle; a change in them rebuilds. */
  runtimeFiles: string[];
  /** Utility CSS of Tailwind kits. */
  utility: UtilityCss;
  /** Writes a project kit's generated entry before the build reads it; without one it must exist. */
  kitWriter?: KitWriter | undefined;
  /**
   * Throws when the draft may not use the kit: a project kit whose last `kit verify` failed a step
   * that blocks drafts (ADR 0031). Called before anything is written.
   */
  kitGate?: ((kit: LoadedKit) => void) | undefined;
};

/**
 * Bump when the shape of the build output changes, so old outputs are rebuilt (6: two parts; 7:
 * Fast Refresh, ADR 0103; 8: Tailwind 4 classes read whole and the fonts of its sheet inlined;
 * 9: a mapped token keeps its own value where the system has no variable, and a provider takes
 * props per theme; 10: the project's colour swaps in the kit's CSS; 11: no file from outside the
 * draft, its kit and packages, ADR 0175; 12: a module `import()` gives says that it is one, and an
 * application's router keeps its address in memory; 13: the vendor part holds only the icons the
 * draft names, ADR 0186).
 */
const OUTPUT_FORMAT = 13;

/** What the entry imports as `kitvas-frame`: the prototype's end of the studio channel. */
const FRAME_RUNTIME = join(PLUGIN_ROOT, 'client', 'frame', 'runtime.ts');

/** The vendor part's first module: `findDOMNode` back in react-dom before any module reads it. */
const FIND_DOM_NODE_RUNTIME = join(
  PLUGIN_ROOT,
  'client',
  'frame',
  'page',
  'react',
  'find-dom-node.ts',
);

/** The first module of the vendor part: React Refresh, before react-dom starts (ADR 0103). */
const REFRESH_PROLOGUE = join(PLUGIN_ROOT, 'client', 'frame', 'refresh', 'prologue.ts');

/**
 * `utility`: the files the last utility build read; their contents are part of the key. `script`:
 * the name of the `index.js` the build left. `part`: what that draft part read, and its output.
 */
type Stamp = {
  key: string;
  elements: number;
  utility: string[];
  script: string;
  part: PartStamp | undefined;
};

/** The stamp of the version's last build; one whose files may not be read is no stamp. */
function readStamp(text: string | undefined, versionDir: string): Stamp | undefined {
  if (text === undefined) return undefined;
  try {
    const raw = JSON.parse(text) as {
      key?: unknown;
      elements?: unknown;
      utility?: unknown;
      script?: unknown;
      part?: unknown;
    };
    if (typeof raw.key !== 'string' || typeof raw.elements !== 'number') return undefined;
    if (typeof raw.script !== 'string') return undefined;
    const utility =
      Array.isArray(raw.utility) && raw.utility.every((file) => typeof file === 'string')
        ? (raw.utility as string[])
        : [];
    const part = readPartStamp(raw.part);
    if (!mayRead([...utility, ...(part?.read ?? [])], versionDir)) return undefined;
    return { key: raw.key, elements: raw.elements, utility, script: raw.script, part };
  } catch {
    return undefined;
  }
}

/** The vendor part's key: what it is made of, the bundler's setup and the files it holds. */
const vendorKey = (made: string, part: DraftPartOutput): string =>
  createHash('sha256')
    .update(JSON.stringify([made, part.setup, part.outside, part.icons]))
    .digest('hex');

/** A name for the draft part's text: the vendor key it runs on, its element ids and its code. */
const scriptName = (key: string, ids: Record<string, string>, js: string): string =>
  createHash('sha256')
    .update(`${key}\0${JSON.stringify(ids)}\0`)
    .update(js)
    .digest('hex')
    .slice(0, 16);

export async function buildDraft(deps: RenderDeps, slug: string): Promise<BuildReport> {
  const { drafts, kits, bundler, styles, fs } = deps;
  const { draft, version, base, kit, issues } = inspectLayout(drafts, kits, slug);
  const first = issues[0];
  if (first) throw new KitvasError('DRAFT_INVALID', { slug, detail: first.path });
  // A build writes, copies and deletes in this folder: through a link it would do so elsewhere.
  const draftDir = drafts.dir(slug);
  const versionDir = join(draftDir, base);
  const link = fs.linkIn(versionDir);
  if (link !== undefined) {
    const path = relative(draftDir, link).split(sep).join('/');
    const detail = `${path} is a link; a draft holds only real files and folders`;
    throw new KitvasError('DRAFT_INVALID', { slug, detail });
  }
  deps.kitGate?.(kit);
  // Writes src/tsx/index.tsx and src/scss/index.scss from the layout.
  checkLayout(drafts, kits, slug);
  // A project kit's entry is generated from its catalog; it must be current before it is hashed.
  if (deps.kitWriter) syncGeneratedEntry(deps.kitWriter, kit);

  const sourceDir = join(versionDir, 'src');
  const tsxDir = join(sourceDir, 'tsx');
  const out = join(versionDir, 'build');
  const page = join(out, 'html', 'index.html');
  const ownFile = join(out, 'js', 'index.js');
  const stampFile = join(out, 'json', 'build.json');
  const report: BuildReport = {
    slug,
    version,
    built: true,
    cached: false,
    errors: [],
    warnings: [],
    elements: 0,
    files: buildFiles(base),
    path: page,
  };

  // The kit, the project's component folder and kitvas's runtime: the vendor part's inputs.
  const fromProject = projectInputs(fs, kit);
  const kitInputs = (): string =>
    sourceHash(fs, {
      format: OUTPUT_FORMAT,
      kitHash: kit.hash,
      dirs: [kit.dir, ...fromProject.dirs],
      files: [...deps.runtimeFiles, ...fromProject.files],
    });
  // The build's key: those, the draft's sources and the files the last utility build read.
  const keyOf = (made: string, utilityFiles: string[]): string =>
    sourceHash(fs, {
      format: OUTPUT_FORMAT,
      kitHash: made,
      dirs: [sourceDir],
      files: utilityFiles,
    });
  const inputs = kitInputs();
  const previous = readStamp(fs.readText(stampFile), versionDir);
  const before = keyOf(inputs, previous?.utility ?? []);
  if (previous?.key === before && fs.exists(page)) {
    // Another process may have damaged the images since: they are brought level on every build.
    fs.syncDir(join(sourceDir, 'img'), join(out, 'img'));
    return { ...report, cached: true, elements: previous.elements, script: previous.script };
  }

  const parsed = StatesSchema.safeParse(drafts.readJson(slug, `${base}/src/json/states.json`));
  const states = parsed.success ? parsed.data : DEFAULT_STATES;
  const common = {
    workingDir: versionDir,
    alias: {
      // The kit's entry, or the one kitvas writes for a built-in kit with additions.
      '@kit': kit.entry,
      '@draft': join(tsxDir, 'index.tsx'),
      'kitvas-frame': FRAME_RUNTIME,
    },
    project: kit.project,
    resolve: kit.kit.resolve,
  };
  const entry = {
    name: 'kitvas-mount.tsx',
    source: mountSource({
      providers: mountProviders(fs, kit),
      states: states.states.map((state) => state.id),
      defaultState: states.default,
      options: readOptions(drafts, slug, base),
      shared: readSharedValues(drafts, slug, base),
      things: drawnThings(drafts, slug, base).length > 0,
      themes: kit.themes.list,
      unmarked: kit.kit.components.filter((c) => c.unmarked === true).map((c) => c.name),
      // A page takes a later build in place only from the runtime that runs it (ADR 0058).
      runtime: sourceHash(fs, {
        format: OUTPUT_FORMAT,
        kitHash: '',
        dirs: [],
        files: deps.runtimeFiles,
      }).slice(0, 16),
    }),
  };
  // Besides the files it reads, the draft part depends on the kit and the runtime, its entry, the
  // way its imports are found and the files there are to be found.
  const made = {
    format: OUTPUT_FORMAT,
    kitHash: inputs,
    dirs: [],
    settings: [entry.source, common, fs.listFiles(sourceDir)],
  };
  /**
   * The draft's own part (the last one when nothing it read changed), then the vendor part for the
   * files it imports from outside `src/`.
   */
  const parts = async (): Promise<{
    part: DraftPartOutput;
    stamp: PartStamp;
    vendor?: VendorPart;
  }> => {
    const input = { ...common, entry, own: sourceDir, icons: iconPackageOf(kit.kit) };
    const { part, stamp } = await draftPart({ bundler, fs }, input, made, previous?.part, ownFile);
    if (part.errors.length > 0) return { part, stamp };
    const vendor = await vendorPart({ bundler, styles, fs }, kit, {
      ...common,
      modules: [FIND_DOM_NODE_RUNTIME, ...part.outside],
      ...(part.icons ? { icons: part.icons } : {}),
      key: vendorKey(inputs, part),
      prologue: REFRESH_PROLOGUE,
    });
    return { part, stamp, vendor };
  };

  /** One TSX file compiled alone, for the element ids read from its dev JSX calls. */
  const compile = async (relPath: string) => {
    const file = `src/tsx/${relPath}`;
    const code = await bundler.transform(fs.readText(join(tsxDir, relPath)) ?? '', file);
    return { file, code };
  };

  const tsxFiles = fs.listFiles(tsxDir).filter((name) => /\.tsx?$/.test(name));
  const [compiled, { part, stamp, vendor }, utility, draftSheets] = await Promise.all([
    Promise.all(tsxFiles.filter((name) => name.endsWith('.tsx')).map(compile)),
    parts(),
    utilityBuild(
      deps.utility,
      fs,
      kit,
      tsxFiles.map((relPath) => join(tsxDir, relPath)),
      probeNames(kit),
    ),
    styles.compile([join(sourceDir, 'scss', 'index.scss')], versionDir, sourceDir),
  ]);

  const ids: ElementId[] = [];
  const warnings: Issue[] = [];
  for (const { file, code } of compiled) {
    // A file that does not parse gets no ids here; the bundle reports its error.
    if (code === undefined) continue;
    const sites = readSites(code);
    if (sites) ids.push(...elementIds(file, sites));
    else warnings.push({ path: file, key: 'renderIssue.idsUnreadable', params: { file } });
  }

  const errors = [
    ...part.errors,
    ...(vendor?.errors ?? []),
    ...(utility?.errors ?? []),
    ...draftSheets.errors,
  ];
  if (vendor === undefined || errors.length > 0) {
    // The old page stays, but it no longer counts as up to date.
    fs.remove(stampFile);
    return { ...report, built: false, errors, warnings };
  }

  // Tokens and themes, utility CSS, the kit's style files with what the vendor part's modules
  // imported, what the draft's own modules imported, the draft. The project's colour swaps are for
  // the design system's part alone.
  const css = joinSheets([
    tokenSheet(kit),
    swapColors(joinSheets([utility?.css ?? '', vendor.css]), kit.swaps),
    part.css,
    draftSheets.css,
  ]);
  const map = siteMap(ids);
  const script = scriptName(vendor.key, map, part.js);
  // A frame refreshes a script into its render only when it was built on the entry it runs.
  const started = createHash('sha256').update(entry.source).digest('hex').slice(0, 16);
  const banner = draftBanner({ key: vendor.key, script, entry: started, ids: map });
  const js = `${banner}\n${part.js}`;
  writeVendorPart(fs, versionDir, vendor);
  // A build that changed only the sheets leaves the script as it was: a page takes the new sheet
  // alone, and a file the disk's scanner has seen is not written again.
  if (fs.readText(ownFile) !== js) fs.writeText(ownFile, js);
  fs.writeText(join(out, 'css', 'index.css'), `${css}\n`);
  fs.writeText(page, pageHtml({ title: draft.title, scripts: DRAFT_SCRIPTS }));
  fs.writeText(join(out, 'json', 'ids.json'), serializeJson(idsFile(ids)));
  writeTailwindFile(fs, versionDir, utility);
  fs.syncDir(join(sourceDir, 'img'), join(out, 'img'));
  const utilityFiles = utility?.files ?? [];
  const key = sameFiles(utilityFiles, previous?.utility ?? [])
    ? before
    : keyOf(inputs, utilityFiles);
  const built = { ...report, warnings, elements: ids.length, script };
  // A source saved while this build ran (an edit) is not in its output, though a key made now
  // would say so: no stamp, and the next build runs again.
  if (keyOf(kitInputs(), previous?.utility ?? []) !== before) {
    fs.remove(stampFile);
    return built;
  }
  fs.writeText(
    stampFile,
    serializeJson({
      schemaVersion: 1,
      key,
      elements: ids.length,
      utility: utilityFiles,
      script,
      part: stamp,
    }),
  );
  return built;
}
