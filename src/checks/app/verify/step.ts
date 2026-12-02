// What every step of `kit verify` returns.

import type { BuildError } from '../../../render/index.ts';
import { pool } from '../../../shared/index.ts';
import type { StepState, VerifyIssue, VerifyStep } from '../../domain/kit/kit-verify.ts';
import type { Inspect, InspectReport } from '../../ports/browser.ts';

/** The part of a browser session the steps use. */
export type Inspector = (input: Inspect) => Promise<InspectReport>;

/** How many pages a step that opens them keeps open at once, and who hears of its progress. */
export type Pages = {
  /** The most pages open at once. */
  limit: number;
  /** Told after each unit (an example, a component) with how many of how many are done. */
  progress?: ((done: number, total: number) => void) | undefined;
};

/**
 * `run` over `items` on at most `pages.limit` pages at once, the answers in the items' order
 * whatever order the pages end in; `pages.progress` hears of each item done.
 */
export async function eachPage<T, R>(
  items: readonly T[],
  pages: Pages,
  run: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  let done = 0;
  return pool(items, pages.limit, async (item, index) => {
    const result = await run(item, index);
    done += 1;
    pages.progress?.(done, items.length);
    return result;
  });
}

/** A bundler or style error with its place, the same text whichever step meets it. */
export const buildErrorText = (error: BuildError): string =>
  error.file ? `${error.message} (${error.file}:${error.line})` : error.message;

export type StepResult = { state: StepState; issues: VerifyIssue[] };

export const SKIPPED: StepResult = { state: 'skipped', issues: [] };

/** A step that ran: failed when it found anything. */
export const ran = (issues: VerifyIssue[]): StepResult => ({
  state: issues.length > 0 ? 'failed' : 'passed',
  issues,
});

/** Text of esbuild, Sass or tsc, passed on unchanged. */
export const toolIssue = (step: VerifyStep, path: string, text: string): VerifyIssue => ({
  step,
  path,
  key: 'checkRule.tool',
  params: { text },
});
