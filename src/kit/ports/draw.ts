// What the kit module asks of the check's browser while `kit compile` tries a kit's examples: the
// catalog built and the pages of some examples opened, each read as a drawing. The checks module
// implements it (`drawExamples`); `src/main.ts` hands it in.

import type { Drawing } from '../../compile/index.ts';

export type DrawnExample = Drawing & {
  /** The example key, `<Name>.<n>`. */
  key: string;
  /** The page keeps a font of its own: `InspectReport.base.font`. */
  font: boolean;
  /** The console lines that say something is deprecated: notices, which leave `clean` alone. */
  deprecations: string[];
};

/** One browser kept for a whole trial, so the pages it keeps serve every round. */
export type DrawSession = {
  /** Builds the kit's catalog and opens the pages of `keys` (every shown example when undefined). */
  draw(keys: readonly string[] | undefined): Promise<DrawnExample[]>;
  close(): Promise<void>;
};

/** Opens a drawing session for kit `id` of `project`; undefined when no browser can be opened. */
export type DrawExamples = (project: string, id: string) => Promise<DrawSession | undefined>;
