// Use case: build the examples of a kit into one page the studio shows in frames.

import { join } from 'node:path';
import { serializeJson } from '../../drafts/index.ts';
import {
  exampleKey,
  iconImports,
  iconPackageOf,
  type KitStore,
  type KitWriter,
  type LoadedKit,
  requireKit,
  swapColors,
  syncGeneratedEntry,
  tokenSheet,
} from '../../kit/index.ts';
import { type Issue, PLUGIN_ROOT, THEME_OPTION } from '../../shared/index.ts';
import {
  CATALOG_ENTRY,
  type CatalogExample,
  type CatalogThemes,
  catalogCss,
  catalogMarks,
  catalogMountSource,
  exampleFunction,
  examplesSource,
} from '../domain/catalog-mount.ts';
import {
  CATALOG_PAGE,
  CATALOG_STAMP,
  type CatalogStamp,
  readCatalogStamp,
} from '../domain/catalog-stamp.ts';
import { iconSheet } from '../domain/icon-sheet.ts';
import { pageHtml } from '../domain/page.ts';
import { idsLine } from '../domain/parts.ts';
import type { BuildError } from '../domain/report.ts';
import { readSites } from '../domain/sites.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import type { Bundler } from '../ports/bundler.ts';
import type { StylePipeline } from '../ports/style-pipeline.ts';
import type { UtilityCss } from '../ports/utility-css.ts';
import {
  addedFonts,
  joinSheets,
  mountProviders,
  probeNames,
  projectInputs,
  sameFiles,
  utilityBuild,
  writeTailwindFile,
} from './project-kit.ts';
import { mayRead, sourceHash } from './source-hash.ts';

export type CatalogDeps = {
  kits: KitStore;
  bundler: Bundler;
  styles: StylePipeline;
  fs: BuildFs;
  /** Files of kitvas that end up in the bundle; a change in them rebuilds. */
  runtimeFiles: string[];
  /** Utility CSS of Tailwind kits. */
  utility: UtilityCss;
  /** Writes a project kit's generated entry before the build reads it; without one it must exist. */
  kitWriter?: KitWriter | undefined;
};

export type CatalogOptions = {
  /** Custom properties a Tailwind kit's CSS must define even when no class uses them. */
  probe?: string[] | undefined;
};

export type CatalogReport = {
  id: string;
  /** False when the bundle or the styles had errors; the previous output is left as it was. */
  built: boolean;
  /** True when nothing changed since the last good build and no work was done. */
  cached: boolean;
  /** Example keys in the bundle. */
  shown: string[];
  /** Example keys whose code does not parse. */
  skipped: string[];
  errors: BuildError[];
  /** What the build could not do and went on without (element ids that cannot be read). */
  warnings: Issue[];
  /** Absolute path of the page. */
  path: string;
};

/**
 * Bump when the shape of the catalog output changes, so old outputs are rebuilt (6: element ids of
 * the examples; 7: Tailwind 4 classes read whole and the fonts of its sheet inlined; 8: a mapped
 * token keeps its own value where the system has no variable, and a provider's theme modules are
 * imported; 9: element ids are read from an entry with an element on line 1000, 2000 and so on;
 * 10: the page shows the theme its address names; 11: the page reads React's contexts; 12: each
 * render makes its own root, so a page kept loaded draws one example after another; 13: hook lines,
 * `opens` and `server` examples, the effects reader and `findDOMNode`; 14: the project's colour
 * swaps in the kit's CSS, and `kit.css`, that CSS before them; 15: as a draft's 12).
 */
const CATALOG_FORMAT = 15;

/** What the entry imports as `kitvas-example`: the example's end of the studio channel. */
const EXAMPLE_RUNTIME = join(PLUGIN_ROOT, 'client', 'frame', 'page', 'example.ts');

/** What the entry imports as `kitvas-contexts`, before the kit: the reader of React's contexts. */
const CONTEXTS_RUNTIME = join(PLUGIN_ROOT, 'client', 'frame', 'page', 'react', 'contexts.ts');

/** What the entry imports as `kitvas-effects`, after the contexts reader and before the kit. */
const EFFECTS_RUNTIME = join(PLUGIN_ROOT, 'client', 'frame', 'page', 'react', 'effects.ts');

/** What the entry imports as `kitvas-find-dom-node`: `findDOMNode` given back to react-dom. */
const FIND_DOM_NODE_RUNTIME = join(
  PLUGIN_ROOT,
  'client',
  'frame',
  'page',
  'react',
  'find-dom-node.ts',
);

/** Inside the catalog folder: the examples alone, where a utility build reads their class names. */
const EXAMPLES_SOURCE = join('build', 'json', 'examples.tsx');

/** The kit's themes as the option `theme` and what each one sets; none for a kit without themes. */
function catalogThemes({ themes }: LoadedKit): CatalogThemes | undefined {
  if (themes.list.length === 0) return undefined;
  return {
    option: {
      id: THEME_OPTION,
      label: THEME_OPTION,
      default: themes.default,
      values: themes.list.map((theme) => ({ id: theme.id, label: theme.label })),
    },
    attributes: Object.fromEntries(
      themes.list
        .filter((theme) => Object.keys(theme.attributes).length > 0)
        .map((theme): [string, Record<string, string>] => [theme.id, theme.attributes]),
    ),
  };
}

/** The disk and the runtime files are all a key needs; the bundler and the styles are not. */
export type CatalogKeyDeps = Pick<CatalogDeps, 'kits' | 'fs' | 'runtimeFiles'>;

/** The hash of everything a catalog build of `loaded` reads, with the utility files of one build. */
function catalogHash(
  deps: CatalogKeyDeps,
  loaded: LoadedKit,
  probe: string[],
  utilityFiles: string[],
): string {
  const fromProject = projectInputs(deps.fs, loaded);
  return sourceHash(deps.fs, {
    format: CATALOG_FORMAT,
    kitHash: loaded.hash,
    dirs: [loaded.dir, ...fromProject.dirs],
    files: [...deps.runtimeFiles, ...fromProject.files, ...utilityFiles],
    settings: { probe },
  });
}

/** The catalog stamp in `dir`; one whose files may not be read is no stamp. */
function stampIn(fs: BuildFs, dir: string): CatalogStamp | undefined {
  const stamp = readCatalogStamp(fs.readText(join(dir, CATALOG_STAMP)));
  return mayRead(stamp?.utility ?? [], dir) ? stamp : undefined;
}

/**
 * The key a catalog build of the kit would compare now, without building or writing anything: the
 * stamp's key when nothing changed since the last good build (ADR 0075). A project kit's generated
 * entry is not written first, so one that is out of date gives another key, and the next build
 * writes it. A kit that cannot be built throws as `buildCatalog` does.
 */
export function currentCatalogKey(
  deps: CatalogKeyDeps,
  kitId: string,
  dir: string,
  options: CatalogOptions = {},
): string {
  const loaded = requireKit(deps.kits, kitId);
  const previous = stampIn(deps.fs, dir);
  return catalogHash(deps, loaded, probeNames(loaded, options.probe), previous?.utility ?? []);
}

/**
 * `dir` is the kit's catalog folder (`catalogDir`). Only `<dir>/build/` is written; other files of
 * the folder, such as `verify.json`, stay.
 */
export async function buildCatalog(
  deps: CatalogDeps,
  kitId: string,
  dir: string,
  options: CatalogOptions = {},
): Promise<CatalogReport> {
  const { kits, bundler, styles, fs } = deps;
  const loaded = requireKit(kits, kitId);
  // A project kit's entry is generated from its catalog; it must be current before it is hashed.
  if (deps.kitWriter) syncGeneratedEntry(deps.kitWriter, loaded);
  const { kit } = loaded;
  const page = join(dir, CATALOG_PAGE);
  const stampFile = join(dir, CATALOG_STAMP);
  const report: CatalogReport = {
    id: kitId,
    built: true,
    cached: false,
    shown: [],
    skipped: [],
    errors: [],
    warnings: [],
    path: page,
  };

  const probe = probeNames(loaded, options.probe);
  const keyOf = (utilityFiles: string[]): string => catalogHash(deps, loaded, probe, utilityFiles);
  const previous = stampIn(fs, dir);
  const before = keyOf(previous?.utility ?? []);
  if (previous?.key === before && previous.kit === kitId && fs.exists(page)) {
    return { ...report, cached: true, shown: previous.shown, skipped: previous.skipped };
  }

  // Each example is compiled alone, in the same wrapper the entry uses, so one that does not
  // parse is left out instead of failing the whole bundle. They are transformed at once.
  const examples: CatalogExample[] = [];
  const named: string[] = [];
  const references = new Map<string, string>();
  const skipped: string[] = [];
  const pending = kit.components.flatMap((component) =>
    component.examples.map(async (example, index) => {
      const exampleId = exampleKey(component.name, index);
      const parsed = await bundler.transform(
        exampleFunction('KitvasCheck', example.code),
        `${exampleId}.tsx`,
      );
      return { exampleId, example, parsed };
    }),
  );
  for (const { exampleId, example, parsed } of await Promise.all(pending)) {
    if (parsed === undefined) skipped.push(exampleId);
    else {
      examples.push({
        key: exampleId,
        code: example.code,
        ...(example.opens ? { opens: true as const } : {}),
        ...(example.server ? { server: true as const } : {}),
      });
      named.push(...example.imports);
      if (example.reference !== undefined) references.set(exampleId, example.reference);
    }
  }
  const shown = examples.map((example) => example.key);
  // The editor's Insert pane shows the icons from one shot of this grid (ADR 0075).
  const sheet = kit.icons?.source === 'component' ? iconSheet(kit.icons) : undefined;

  // esbuild is given the folder as its working directory; make sure it exists on a first build.
  if (!fs.exists(dir)) fs.writeText(join(dir, 'build', 'json', '.gitkeep'), '');

  const { runtime } = kit;
  const components = kit.components.map((component) => component.name);
  const iconPackage = iconPackageOf(kit);
  const source = catalogMountSource({
    providers: mountProviders(fs, loaded),
    components: [...components, ...kit.helpers.map((helper) => helper.name)],
    icons: iconPackage === null ? undefined : { from: iconPackage, names: iconImports(kit, named) },
    examples,
    sheet,
    themes: catalogThemes(loaded),
    unmarked: kit.components.filter((c) => c.unmarked === true).map((c) => c.name),
  });
  const own: string[] = [];
  if (runtime.styles.tailwind) {
    const file = join(dir, EXAMPLES_SOURCE);
    fs.writeText(file, examplesSource(examples));
    own.push(file);
  }
  // None of the four reads another's result, so they run together.
  const [compiled, bundle, utility, sheets] = await Promise.all([
    bundler.transform(source, CATALOG_ENTRY),
    bundler.bundle({
      workingDir: dir,
      entry: { name: CATALOG_ENTRY, source },
      alias: {
        // The kit's entry, or the one kitvas writes for a built-in kit with additions.
        '@kit': loaded.entry,
        'kitvas-example': EXAMPLE_RUNTIME,
        'kitvas-contexts': CONTEXTS_RUNTIME,
        'kitvas-effects': EFFECTS_RUNTIME,
        'kitvas-find-dom-node': FIND_DOM_NODE_RUNTIME,
      },
      project: loaded.project,
      resolve: kit.resolve,
    }),
    utilityBuild(deps.utility, fs, loaded, own, probe),
    styles.compile(
      runtime.styles.files.map((file) => join(loaded.dir, file)),
      dir,
    ),
  ]);
  // Every kit component written in an example gets an element id, as in a draft (W10).
  const readable = compiled !== undefined && readSites(compiled) !== undefined;
  const ids = readable ? catalogMarks(source, compiled, examples, components) : {};
  if (!readable) {
    report.warnings.push({
      path: CATALOG_ENTRY,
      key: 'renderIssue.idsUnreadable',
      params: { file: CATALOG_ENTRY },
    });
  }

  const errors = [...bundle.errors, ...(utility?.errors ?? []), ...sheets.errors];
  if (errors.length > 0) {
    // The old page stays, but it no longer counts as up to date.
    fs.remove(stampFile);
    return { ...report, built: false, shown, skipped, errors };
  }

  const utilityFiles = utility?.files ?? [];
  const key = sameFiles(utilityFiles, previous?.utility ?? []) ? before : keyOf(utilityFiles);
  const stamp: CatalogStamp = {
    schemaVersion: 1,
    kit: kitId,
    key,
    shown,
    skipped,
    utility: utilityFiles,
    ...(sheet ? { icons: sheet.names } : {}),
  };
  // The ids first: the JSX dev runtime reads them when the examples render.
  fs.writeText(join(dir, 'build', 'js', 'index.js'), `${idsLine(ids)}\n${bundle.js}`);
  // The design system's own colours are read from `kit.css`: the page's sheet has them swapped.
  const kitCss = joinSheets([addedFonts(fs, loaded), utility?.css ?? '', sheets.css, bundle.css]);
  fs.writeText(join(dir, 'build', 'css', 'kit.css'), kitCss);
  fs.writeText(
    join(dir, 'build', 'css', 'index.css'),
    catalogCss(tokenSheet(loaded), swapColors(kitCss, loaded.swaps)),
  );
  // The images the examples should look like, for the studio's kit page; a missing file is skipped.
  fs.remove(join(dir, 'build', 'img', 'refs'));
  for (const [key, reference] of references) {
    const extension = reference.slice(reference.lastIndexOf('.'));
    fs.copyFile(
      join(loaded.dir, ...reference.split('/')),
      join(dir, 'build', 'img', 'refs', `${key}${extension}`),
    );
  }
  fs.writeText(page, pageHtml({ title: `${kit.name} examples`, scripts: ['index.js'] }));
  writeTailwindFile(fs, dir, utility);
  // The stamp goes last: a half-written build never looks finished.
  fs.writeText(stampFile, serializeJson(stamp));
  return { ...report, shown, skipped };
}
