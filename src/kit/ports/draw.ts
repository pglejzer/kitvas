// What the kit module asks of the check's browser while `kit compile` tries a kit's examples: the
// catalog built and the pages of some examples opened, each read as a drawing. The checks module
// implements it (`drawExamples`); `src/main.ts` hands it in.

import type { Act, Drawing } from '../../compile/index.ts';
import type { ExportedObject } from '../domain/base/exported-theme.ts';
import type { ThemeProperty } from '../domain/base/theme-sheet.ts';

/** What a page asks for and has no sheet of. */
export type Lacking = {
  /** The classes no style rule names, of the elements that draw nothing: an icon without its sheet. */
  classes: string[];
  /** The families the page's text asks for first and no sheet of the page has, with the text's weights. */
  fonts: { family: string; weights: number[] }[];
};

export type DrawnExample = Drawing & {
  /** The example key, `<Name>.<n>`. */
  key: string;
  /** The page keeps a font of its own: `InspectReport.base.font`. */
  font: boolean;
  /** Custom properties read with no fallback by the rules that match the example's first mark and that compute to nothing on it: `InspectReport.unresolved`. */
  unresolved: number;
  /** How light the page is under the example's first mark: `InspectReport.lightness`. */
  lightness: number;
  /** The console lines that say something is deprecated: notices, which leave `clean` alone. */
  deprecations: string[];
  /** The custom properties the page's root holds, in a draw of every example: `InspectReport.root`. */
  root: ThemeProperty[];
  /** The colours the page paints, in a draw of every example: `InspectReport.paints`. */
  paints: string[];
  /** What the page lacks, in a draw of every example: `InspectReport.lacking`. */
  lacking: Lacking;
  /** The other colour schemes the page holds, in a draw of every example: `InspectReport.schemes`. */
  schemes: string[];
};

/** One browser kept for a whole trial, so the pages it keeps serve every round. */
export type DrawSession = {
  /**
   * Builds the kit's catalog and opens the pages of `keys` (every shown example when undefined).
   * `acts`: by key, what is done on that example's page before it is read.
   */
  draw(
    keys: readonly string[] | undefined,
    acts?: ReadonlyMap<string, Act>,
  ): Promise<DrawnExample[]>;
  /**
   * The plain objects the kit's package exports, read by running it once in an offline page; none
   * for a package that does not bundle or run. A kit of a project folder gives the variables of its
   * Sass files as one object. None for any other kit.
   */
  exported(): Promise<ExportedObject[]>;
  /** The keys of the examples kit.json holds that the package's types refuse, as `kit verify` reads them. */
  refused(): Promise<string[]>;
  close(): Promise<void>;
};

/** Opens a drawing session for kit `id` of `project`; undefined when no browser can be opened. */
export type DrawExamples = (project: string, id: string) => Promise<DrawSession | undefined>;
