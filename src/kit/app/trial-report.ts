// What the trial of `kit compile` answers (`trialKit`), and the answer when it never ran.

export type TrialReport = {
  /** False when no browser opened: nothing was tried and kit.json is as the compile wrote it. */
  browser: boolean;
  /** The providers the trial put around the page, by name. */
  providers: string[];
  /** The props of those that hold no fixed value in the root file. */
  unset: string[];
  /** The root file's providers of other packages that no example needed, by name. */
  left: string[];
  /** The rounds after round 0. */
  rounds: number;
  /** How many components have an example that drew. */
  drawn: number;
  /** The components none of whose variants drew: their compiled example stays. */
  open: string[];
  /** The components whose category was `display` with the place open, and what they drew now names one. */
  categorised: string[];
  /**
   * `kept`: the page has a font or the kit a base; `system`: the trial wrote the page sheet, with
   * the font of the theme it read or else the system's; `none`: no browser. Always `kept` with names.
   */
  base: 'kept' | 'system' | 'none';
  /** How many tokens the kit, which had none, took from the pages or the package's exports. */
  tokens: number;
  /**
   * What switches each other colour scheme the drawn pages hold, when the kit has no themes; empty
   * with names.
   */
  schemes: string[];
};

export const NO_BROWSER: TrialReport = {
  browser: false,
  providers: [],
  unset: [],
  left: [],
  rounds: 0,
  drawn: 0,
  open: [],
  categorised: [],
  base: 'none',
  tokens: 0,
  schemes: [],
};
