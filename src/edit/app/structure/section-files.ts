// Which source files of a draft version the editor reads and writes (plan 13, task D2). A section
// is `src/tsx/sections/<Pascal>.tsx` with its styles in `src/scss/sections/<id>.scss` or the
// partial `_<id>.scss` (the generated `index.scss` uses `@use 'sections/<id>'`, which finds either).
// A part is a component in its section's folder, `src/tsx/sections/<id>/<Name>.tsx`, with
// a sheet of its own, `src/scss/sections/<id>/<kebab>.scss` or its partial, when it has one.

import {
  type DraftStore,
  parseLayout,
  pascalCase,
  readVersionBoard,
  SECTION_ID,
  SKETCHES,
  thingFiles,
  versionFolder,
} from '../../../drafts/index.ts';
import { isRecord, kebab } from '../../../shared/index.ts';
import { pathOf } from '../../domain/carry/bring.ts';
import { readNeeds } from '../../domain/carry/reads.ts';
import { importNames } from '../../domain/tsx/import-edit.ts';
import { importStatements } from '../../domain/tsx/kit-imports.ts';
import type { Span } from '../../domain/types.ts';

const SECTION_TSX = /^src\/tsx\/sections\/([A-Za-z0-9]+)\.tsx$/;
/** A component in a folder of `src/tsx/sections/`: the folder, then the component. */
const PART_TSX = /^src\/tsx\/sections\/([^/]+)\/([A-Za-z0-9]+)\.tsx$/;
const BOARD_TSX = /^src\/tsx\/board\/([A-Za-z0-9]+)\.tsx$/;

/** The name of the thing of the board (plan 30) whose TSX file `file` is; `null` for another. */
export const thingOfFile = (file: string): string | null => BOARD_TSX.exec(file)?.[1] ?? null;

/** The TSX file of a thing of the board (plan 30). */
export const isThingFile = (file: string): boolean => thingOfFile(file) !== null;

/** The TSX file of a part: a component in a section's folder, drawn by that section. */
export const isPartFile = (file: string): boolean => PART_TSX.test(file);

/** The section ids of the version's layout; an id that could name another path is left out. */
function sectionIds(drafts: DraftStore, slug: string, version: number): string[] {
  const text = drafts.readText(slug, `${versionFolder(version)}/md/layout.md`);
  if (text === undefined) return [];
  return parseLayout(text)
    .sections.map((section) => section.id)
    .filter((id) => SECTION_ID.test(id));
}

/** The two names a sheet of `src/scss/sections/` may have, plain first: `crm`, `crm/totals`. */
function scssNames(path: string): string[] {
  const cut = path.lastIndexOf('/') + 1;
  return [
    `src/scss/sections/${path}.scss`,
    `src/scss/sections/${path.slice(0, cut)}_${path.slice(cut)}.scss`,
  ];
}

/**
 * The sheets a TSX file of the sections may write its styles to, the first that exists winning:
 * a section's own; a part's own, then its section's. None for a folder no section of `ids` has.
 */
function sheetsOf(ids: readonly string[], tsxFile: string): string[] {
  const [, folder = '', name = ''] = PART_TSX.exec(tsxFile) ?? [];
  if (ids.includes(folder)) {
    return [...scssNames(`${folder}/${kebab(name)}`), ...scssNames(folder)];
  }
  const component = SECTION_TSX.exec(tsxFile)?.[1];
  const id = ids.find((each) => pascalCase(each) === component);
  return id === undefined ? [] : scssNames(id);
}

/**
 * The SCSS file the styles of `tsxFile` (`src/tsx/sections/Hero.tsx`) are written to, as a path
 * inside the version: a section's sheet, a part's own or else its section's, a thing's;
 * `null` for a file that is none of these, or one without a sheet.
 */
export function sectionScss(
  drafts: DraftStore,
  slug: string,
  version: number,
  tsxFile: string,
): string | null {
  const base = versionFolder(version);
  // A thing of the board (plan 30) has one sheet, named from the component.
  const thing = thingOfFile(tsxFile);
  const sheets =
    thing === null
      ? sheetsOf(sectionIds(drafts, slug, version), tsxFile)
      : [thingFiles(thing).scss];
  return sheets.find((file) => drafts.exists(slug, `${base}/${file}`)) ?? null;
}

/**
 * The files the elements of a version's build are in (`build/json/ids.json`). A version the editor
 * just started has no build yet: it is a copy of the one before, whose build names the same files.
 */
function builtFiles(drafts: DraftStore, slug: string, version: number): string[] {
  for (const at of [version, version - 1]) {
    if (at < 1) break;
    let raw: unknown;
    try {
      raw = drafts.readJson(slug, `${versionFolder(at)}/build/json/ids.json`);
    } catch {
      // A file that is not JSON is no build.
      continue;
    }
    if (!isRecord(raw) || !isRecord(raw.ids)) continue;
    return Object.values(raw.ids).flatMap((entry) =>
      isRecord(entry) && typeof entry.file === 'string' ? [entry.file] : [],
    );
  }
  return [];
}

/**
 * The version's source files the editor tracks by ETag, sorted, those that exist: each section's
 * TSX and SCSS, each part file the build names in a section's folder with its own sheet,
 * a craft draft's sketches and the two files of each thing of the board. The generated
 * `src/tsx/index.tsx` and `src/scss/index.scss` are never among them. The draft store cannot list
 * a folder, so the files are the ones kitvas names or its build named; they are also the only ones
 * an edit can reach with a style.
 */
export function sourceFiles(drafts: DraftStore, slug: string, version: number): string[] {
  const base = versionFolder(version);
  const ids = sectionIds(drafts, slug, version);
  const parts = builtFiles(drafts, slug, version).filter((file) =>
    ids.includes(PART_TSX.exec(file)?.[1] ?? ''),
  );
  const named = [
    ...ids.flatMap((id) => [`src/tsx/sections/${pascalCase(id)}.tsx`, ...scssNames(id)]),
    ...parts.flatMap((file) => [file, ...sheetsOf(ids, file)]),
    ...SKETCHES.map((sketch) => `src/tsx/sketches/${sketch}.tsx`),
    ...readVersionBoard(drafts, slug, base).things.flatMap((thing) => {
      const { tsx, scss } = thingFiles(thing.name);
      return [tsx, scss];
    }),
  ];
  return [...new Set(named)].filter((file) => drafts.exists(slug, `${base}/${file}`)).sort();
}

/**
 * The files of the draft that the element at `span` of the file `file` draws, its whole text being
 * `text`: those of `files` among the imports it needs, itself or through what its file declares,
 * as a carry reads them. All that the file imports for a `null` span (the file drawn whole) and for
 * an element whose needs cannot be told. The file's component counts as drawn with the draft's
 * props, as only the imports matter here, not what it is given. An import may leave out `.tsx`.
 */
export function drawnFiles(
  text: string,
  span: Span | null,
  file: string,
  files: ReadonlySet<string>,
): string[] {
  const component = file.slice(file.lastIndexOf('/') + 1, -'.tsx'.length);
  const needs =
    span === null
      ? null
      : readNeeds({ text, span, path: undefined, kitNames: new Set(), drawnWith: [component] });
  const imports =
    needs === null || 'refused' in needs ? importNames(importStatements(text)) : needs.imports;
  return imports.flatMap(({ source }) => {
    if (!source.startsWith('.')) return [];
    const path = pathOf(source, file).join('/');
    return [path, `${path}.tsx`].filter((found) => files.has(found));
  });
}

/** The TSX files in the order the page shows them: the layout's sections, then the rest. */
export function inPageOrder(files: readonly string[], ids: readonly string[]): string[] {
  const order = ids.map((id) => `src/tsx/sections/${pascalCase(id)}.tsx`);
  const rank = (file: string): number => {
    const at = order.indexOf(file);
    return at < 0 ? order.length : at;
  };
  // The sort is stable, so the parts and the sketches keep the sorted order `sourceFiles` gives.
  return files.filter((file) => file.endsWith('.tsx')).sort((a, b) => rank(a) - rank(b));
}
