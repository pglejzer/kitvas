// What the fitter is handed: one JSON file written by `kitvas handoff brief` (plan 22, task 2).
// All paths are relative to the project root unless said otherwise.

import type { WriteSet } from './listing.ts';

/** A token the draft uses, with its uses. */
export type UsedToken = {
  var: string;
  path: string;
  css: string;
  project: string | null;
  uses: number;
};

/**
 * The used tokens the kit has itself, and the ones the project added to it (`addedPaths`, dot
 * paths): the project has no variable for an added token, it creates one, so the brief lists
 * those apart, with no `project`.
 */
export function splitAddedTokens(
  used: readonly UsedToken[],
  addedPaths: readonly string[],
): { tokens: UsedToken[]; added: { var: string; path: string; css: string; uses: number }[] } {
  const added = new Set(addedPaths);
  return {
    tokens: used.filter((token) => !added.has(token.path)),
    added: used
      .filter((token) => added.has(token.path))
      .map(({ var: name, path, css, uses }) => ({ var: name, path, css, uses })),
  };
}

export type CodeBrief = {
  schemaVersion: 1;
  slug: string;
  version: number;
  kind: 'screen' | 'rework' | 'craft';
  kit: string;
  draft: {
    layout: string | null;
    sections: { id: string; tsx: string; scss: string | null; why: string | null }[];
    data: string[];
    images: string[];
    shots: { state: string; width: number; path: string }[];
  };
  components: {
    name: string;
    /** The import in the draft's TSX. */
    from: string;
    origin: 'kit' | 'addition' | 'draft';
    /** For a kit with source `npm` or `repo`: the project's own module behind the component. */
    project: string | null;
    uses: number;
  }[];
  tokens: {
    /** `--kit-space-12`. */
    var: string;
    path: string;
    css: string;
    /** The project's own variable, when the kit's `cssVarMap` names one. */
    project: string | null;
    uses: number;
  }[];
  /**
   * The kit's own code, when a kit component of the brief has no module of the project (`project`
   * null): `entry` (absolute) exports every component, `styles` (absolute) are the kit's sheets with
   * its font, `tokens` every token of the kit with its value. Absent when every kit component is
   * the project's own.
   */
  kitCode?: { entry: string; styles: string[]; tokens: { var: string; css: string }[] };
  /**
   * The tokens the draft uses that the project added to the kit (`.kitvas/additions/<kit>/`): not
   * part of the design system, so the project creates each one; absent when the draft uses none.
   */
  added?: { var: string; path: string; css: string; uses: number }[];
  /**
   * The colours of a theme the project designed that the draft's option `theme` offers: not part of
   * the design system, which needs these changes. `selectors` (at most three) are the kit's own
   * rules that paint the colour. Absent when the draft offers no such theme.
   */
  proposal?: {
    themes: string[];
    swaps: {
      var: string;
      color: string;
      role: string;
      at?: string;
      values: Record<string, string>;
      selectors: string[];
    }[];
  };
  write: WriteSet;
  /** The version's options with the value handed off (the default); absent when it has none. */
  options?: { id: string; default: string }[];
  /**
   * The version's shared values (ADR 0086, 0088): what a person chooses on the page, such as a date
   * range, kept by the page and handed to the sections. `values` is null for free text. `setIn` and
   * `readIn` are the draft's TSX files that set the value and that read it. Absent when it has none.
   */
  shared?: {
    id: string;
    label: string;
    default: string;
    values: { id: string; label: string }[] | null;
    setIn: string[];
    readIn: string[];
  }[];
  /** The flows that hold the draft: the address of each screen and what this one leads to. */
  flows?: {
    id: string;
    name: string;
    screens: {
      draft: string;
      title: string;
      paths: string[];
      start: boolean;
      current: boolean;
    }[];
    /**
     * `at`: an element's id (`by: 'link'`) or the address in the code (`by: 'address'`); `path`:
     * the first address of the screen it leads to, null when it has none.
     */
    leads: { by: 'link' | 'address'; at: string; to: string; path: string | null }[];
    /** Addresses this draft links to that no screen has. */
    missing: string[];
  }[];
  /**
   * The project's Tailwind, when the kit has it: the draft's classes are of this version and start
   * with this prefix (`tw-` in 3, `tw:` in 4). Absent for a kit without Tailwind.
   */
  tailwind?: { version: 3 | 4; prefix: string };
  /** Paths of `target.json`, the rules (`reference/handoff-code.md`) and the report to write. */
  target: string;
  rules: string;
  report: string;
  /** The lines under `## Handoff` in `.kitvas/decisions.md`. */
  decisions: string[];
  /**
   * The project's folder, absolute, when `--root` named one (ADR 0097): every path above that names
   * the draft is then absolute too, because the draft stays in the folder kitvas runs in.
   */
  root?: string;
  /** A project the hand-off makes (`--fresh`), with the stack as the person said it. */
  project?: { fresh: true; stack: string };
};

/** The brief with every path of the draft made absolute from `here`, the folder kitvas runs in. */
export function absoluteBrief(brief: CodeBrief, here: string): CodeBrief {
  const abs = (path: string): string => `${here}/${path}`;
  const orNull = (path: string | null): string | null => (path === null ? null : abs(path));
  return {
    ...brief,
    draft: {
      layout: orNull(brief.draft.layout),
      sections: brief.draft.sections.map((section) => ({
        ...section,
        tsx: abs(section.tsx),
        scss: orNull(section.scss),
        why: orNull(section.why),
      })),
      data: brief.draft.data.map(abs),
      images: brief.draft.images.map(abs),
      shots: brief.draft.shots.map((shot) => ({ ...shot, path: abs(shot.path) })),
    },
    ...(brief.shared === undefined
      ? {}
      : {
          shared: brief.shared.map((one) => ({
            ...one,
            setIn: one.setIn.map(abs),
            readIn: one.readIn.map(abs),
          })),
        }),
    target: abs(brief.target),
    report: abs(brief.report),
  };
}
