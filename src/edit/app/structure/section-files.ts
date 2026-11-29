// Which source files of a draft version the editor reads and writes (plan 13, task D2). A section
// is `src/tsx/sections/<Pascal>.tsx` with its styles in `src/scss/sections/<id>.scss` or the
// partial `_<id>.scss` (the generated `index.scss` uses `@use 'sections/<id>'`, which finds either).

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

const SECTION_TSX = /^src\/tsx\/sections\/([A-Za-z0-9]+)\.tsx$/;
const BOARD_TSX = /^src\/tsx\/board\/([A-Za-z0-9]+)\.tsx$/;

/** The name of the thing of the board (plan 30) whose TSX file `file` is; `null` for another. */
export const thingOfFile = (file: string): string | null => BOARD_TSX.exec(file)?.[1] ?? null;

/** The TSX file of a thing of the board (plan 30). */
export const isThingFile = (file: string): boolean => thingOfFile(file) !== null;

/** The section ids of the version's layout; an id that could name another path is left out. */
function sectionIds(drafts: DraftStore, slug: string, version: number): string[] {
  const text = drafts.readText(slug, `${versionFolder(version)}/md/layout.md`);
  if (text === undefined) return [];
  return parseLayout(text)
    .sections.map((section) => section.id)
    .filter((id) => SECTION_ID.test(id));
}

/** Both names a section's SCSS may have, the plain one first. */
const scssNames = (id: string): string[] => [
  `src/scss/sections/${id}.scss`,
  `src/scss/sections/_${id}.scss`,
];

/**
 * The SCSS file of the section that `tsxFile` (`src/tsx/sections/Hero.tsx`) is, as a path inside
 * the version; `null` for a file that is no section of the layout, or a section without SCSS.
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
  if (thing !== null) {
    const { scss } = thingFiles(thing);
    return drafts.exists(slug, `${base}/${scss}`) ? scss : null;
  }
  const component = SECTION_TSX.exec(tsxFile)?.[1];
  if (component === undefined) return null;
  const id = sectionIds(drafts, slug, version).find((each) => pascalCase(each) === component);
  if (id === undefined) return null;
  return scssNames(id).find((file) => drafts.exists(slug, `${base}/${file}`)) ?? null;
}

/**
 * The version's source files the editor tracks by ETag, sorted: each section's TSX and SCSS and a
 * craft draft's sketches, and the two files of each thing of the board, those that exist. The generated `src/tsx/index.tsx` and
 * `src/scss/index.scss` are never among them. The draft store cannot list a folder, so the files
 * are the ones kitvas itself names; they are also the only ones an edit can reach with a style.
 */
export function sourceFiles(drafts: DraftStore, slug: string, version: number): string[] {
  const base = versionFolder(version);
  const named = [
    ...sectionIds(drafts, slug, version).flatMap((id) => [
      `src/tsx/sections/${pascalCase(id)}.tsx`,
      ...scssNames(id),
    ]),
    ...SKETCHES.map((sketch) => `src/tsx/sketches/${sketch}.tsx`),
    ...readVersionBoard(drafts, slug, base).things.flatMap((thing) => {
      const { tsx, scss } = thingFiles(thing.name);
      return [tsx, scss];
    }),
  ];
  return [...new Set(named)].filter((file) => drafts.exists(slug, `${base}/${file}`)).sort();
}

/** The TSX files in the order the page shows them: the layout's sections, then the sketches. */
export function inPageOrder(files: readonly string[], ids: readonly string[]): string[] {
  const order = ids.map((id) => `src/tsx/sections/${pascalCase(id)}.tsx`);
  const rank = (file: string): number => {
    const at = order.indexOf(file);
    return at < 0 ? order.length : at;
  };
  // The sort is stable, so the sketches keep the sorted order `sourceFiles` gives them.
  return files.filter((file) => file.endsWith('.tsx')).sort((a, b) => rank(a) - rank(b));
}
