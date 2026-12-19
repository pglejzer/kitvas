// What the kit module asks of the check's browser while `kit compile` tries a kit's examples: the
// catalog built and the pages of some examples opened, each read as a drawing. The checks module
// implements it (`drawExamples`); `src/main.ts` hands it in.

import type { Drawing } from '../../compile/index.ts';

export type DrawnExample = Drawing & {
  /** The example key, `<Name>.<n>`. */
  key: string;
  /** The page keeps a font of its own: `InspectReport.base.font`. */
  font: boolean;
};

/** Builds the kit's catalog and opens the pages of `keys` (every example when undefined); undefined when no browser can be opened. */
export type DrawExamples = (
  project: string,
  id: string,
  keys: readonly string[] | undefined,
) => Promise<DrawnExample[] | undefined>;
