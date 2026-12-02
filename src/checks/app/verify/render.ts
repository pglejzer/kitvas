// Step `render`: every example of the built catalog shows in the browser without an error, and in
// a written kit every component puts the element id kitvas hands it on the page (W10).

import { type Bundler, type CatalogReport, exampleMarkOf } from '../../../render/index.ts';
import type { VerifyIssue } from '../../domain/kit/kit-verify.ts';
import { type ParsedExample, parseError } from './example-parse.ts';
import { buildErrorText, type Inspector, type StepResult, toolIssue } from './step.ts';

/** The desktop viewport of the checks. */
export const EXAMPLE_VIEWPORT = { width: 1280, height: 800 };

export const exampleSearch = (key: string): string => `?example=${encodeURIComponent(key)}`;

export type RenderInput = {
  /** The catalog build made for this run. */
  build: CatalogReport;
  /** The kit's catalog folder. */
  dir: string;
  /** Every example of the kit, for its place in kit.json. */
  examples: ParsedExample[];
  /** Keys of examples the `types` step already reported. */
  reported: ReadonlySet<string>;
  inspect: Inspector;
  bundler: Bundler;
  /** The components that must put the props they do not name on their root: a written kit's, by place. */
  forwards: { name: string; path: string }[];
};

/** True when the example's code writes the component as an element: `<Button`, not `<ButtonGroup`. */
const writes = (code: string, name: string): boolean =>
  new RegExp(`<${name}(?![\\w$.])`).test(code);

export async function renderStep(input: RenderInput): Promise<StepResult> {
  const { build, dir, examples, reported, inspect, bundler, forwards } = input;
  if (!build.built) {
    const issues = build.errors.map((error) =>
      toolIssue('render', 'runtime.entry', buildErrorText(error)),
    );
    return { state: 'failed', issues };
  }

  const byKey = new Map(examples.map((example) => [example.key, example]));
  const pathOf = (key: string): string => byKey.get(key)?.path ?? 'components';
  const issues: VerifyIssue[] = [];

  // Left out of the bundle because it does not parse; `types` says so first when it ran on it.
  for (const key of build.skipped) {
    if (reported.has(key)) continue;
    const example = byKey.get(key);
    const detail = example ? await parseError(bundler, dir, example) : '';
    issues.push({
      step: 'render',
      path: pathOf(key),
      key: 'kitIssue.exampleRejected',
      params: { key, detail },
    });
  }

  // The element ids on the page of each example that rendered.
  const marks = new Map<string, Set<string>>();
  // The base is the page's, so one example that lacks it speaks for the kit.
  const lacks = { margin: false, font: false };
  for (const key of build.shown) {
    const report = await inspect({
      page: build.path,
      search: exampleSearch(key),
      ...EXAMPLE_VIEWPORT,
      vars: [],
    });
    const path = pathOf(key);
    if (report.example === 'shown') {
      marks.set(key, new Set(report.marks));
      lacks.margin ||= !report.base.margin;
      lacks.font ||= !report.base.font;
    } else issues.push({ step: 'render', path, key: 'kitIssue.exampleNotShown', params: { key } });
    for (const detail of [...report.errors, ...report.failed]) {
      issues.push({
        step: 'render',
        path,
        key: 'kitIssue.exampleError',
        params: { key, detail },
      });
    }
  }
  if (lacks.margin || lacks.font) {
    const missing = lacks.margin ? (lacks.font ? 'margin and font' : 'margin') : 'font';
    issues.push({
      step: 'render',
      path: 'runtime.styles',
      key: 'kitIssue.pageBase',
      params: { missing },
    });
  }
  for (const { name, path } of forwards) {
    const shown = examples.filter(
      (example) => marks.has(example.key) && writes(example.code, name),
    );
    const reached = shown.some((example) =>
      marks.get(example.key)?.has(exampleMarkOf(example.key, name)),
    );
    if (shown.length > 0 && !reached) {
      issues.push({ step: 'render', path, key: 'kitIssue.restNotForwarded', params: { name } });
    }
  }
  return { state: issues.length > 0 ? 'failed' : 'passed', issues };
}
