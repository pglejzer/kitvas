// Turns style sources into CSS. Stage 1 has one pipeline: Sass.

import type { BuildError } from '../domain/report.ts';

export type StyleOutput = { css: string; errors: BuildError[] };

export interface StylePipeline {
  /**
   * Compiles each file (absolute paths) and joins the results in order. With `own`, a draft's
   * `src/`, the files load sheets of that folder and nothing else (ADR 0175).
   */
  compile(files: string[], workingDir: string, own?: string): Promise<StyleOutput>;
  dispose(): Promise<void>;
}
