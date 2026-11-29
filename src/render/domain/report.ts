// What a build reports.

import type { Issue } from '../../shared/index.ts';

export type BuildError = {
  source: 'bundle' | 'styles';
  /** Path inside the draft version when the file is there, with forward slashes. */
  file: string;
  /** 1-based; 0 when unknown. */
  line: number;
  column: number;
  message: string;
};

/** Paths inside the draft folder. `vendor` and `js` are the two parts of the script (ADR 0102). */
export type BuildFiles = { html: string; js: string; vendor: string; css: string; ids: string };

export type BuildReport = {
  slug: string;
  version: number;
  /** False when the bundle or the styles had errors; the previous output is left as it was. */
  built: boolean;
  /** True when nothing changed since the last build and no work was done. */
  cached: boolean;
  errors: BuildError[];
  warnings: Issue[];
  /** Number of elements that have an id. */
  elements: number;
  files: BuildFiles;
  /** Absolute path of the page. */
  path: string;
  /**
   * A name for the text of `index.js`, the draft's own part: a build that changed only the sheets
   * keeps the name, and the file (ADR 0102). Absent when the build had errors.
   */
  script?: string;
};

export const buildFiles = (base: string): BuildFiles => ({
  html: `${base}/build/html/index.html`,
  js: `${base}/build/js/index.js`,
  vendor: `${base}/build/js/vendor.js`,
  css: `${base}/build/css/index.css`,
  ids: `${base}/build/json/ids.json`,
});
