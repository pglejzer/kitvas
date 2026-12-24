// Step `render`: every example of the built catalog shows in the browser without an error, and in
// a written kit every component puts the element id kitvas hands it on the page (W10). The page
// draws the first family of each font token, unless an operating system ships it: one that is
// neither loaded nor installed falls back to another font in every draft. Each page is opened with
// the class probe: a component takes a class when one shown example that writes it shows its class
// on the page. A few examples are open at once (`Pages`); their reports are read in the catalog's
// order.

import type { FlatToken } from '../../../kit/index.ts';
import { type Bundler, type CatalogReport, exampleMarkOf } from '../../../render/index.ts';
import { isAdvice, type VerifyIssue } from '../../domain/kit/kit-verify.ts';
import { isNotice } from '../../domain/page/page.ts';
import { type ParsedExample, parseError } from './example-parse.ts';
import {
  buildErrorText,
  eachPage,
  type Inspector,
  type Pages,
  type StepResult,
  toolIssue,
} from './step.ts';

/** The desktop viewport of the checks. */
export const EXAMPLE_VIEWPORT = { width: 1280, height: 800 };

export const exampleSearch = (key: string): string => `?example=${encodeURIComponent(key)}`;

export type RenderInput = Pages & {
  /** The catalog build made for this run. */
  build: CatalogReport;
  /** The kit's catalog folder. */
  dir: string;
  /** Every example of the kit, for its place in kit.json. */
  examples: ParsedExample[];
  /** Keys of examples the `types` step already reported. */
  reported: ReadonlySet<string>;
  /**
   * The parts the package drew only whole, with the parts that hold them: such a part draws no
   * element of its own where it stands, so no example says anything of the id or class it takes.
   */
  heldWhole: ReadonlySet<string>;
  inspect: Inspector;
  bundler: Bundler;
  /**
   * The components that must put the props they do not name on their root and take the class they
   * are given: a written kit's, by place.
   */
  forwards: { name: string; path: string }[];
  /**
   * A kit that runs its source's own code: its `styling` is read from types, so a listed
   * `className` the source drops is a wrong claim to take back, not an issue.
   */
  compiled: boolean;
  /**
   * The components measured for the class they take, by place; `listed`: their entry's `styling`
   * lists `className`.
   */
  components: { name: string; path: string; listed: boolean }[];
  /** The kit's tokens, for the families of its font tokens. */
  tokens: readonly FlatToken[];
};

/**
 * `takesClass`: the components that take a class their entry does not list; `dropsClass`: those of
 * a compiled kit that list it and never show it; each absent when none.
 */
export type RenderResult = StepResult & { takesClass?: string[]; dropsClass?: string[] };

/** True when the example's code writes the component as an element: `<Button`, not `<ButtonGroup`. */
const writes = (code: string, name: string): boolean =>
  new RegExp(`<${name}(?![\\w$.])`).test(code);

/**
 * The families an operating system ships and the generic ones, in lower case: a stack lists those of
 * several systems, and no machine has them all.
 */
const SYSTEM_FAMILIES = new Set([
  ...['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'math', 'emoji', 'fangsong'],
  ...['system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded'],
  ...['-apple-system', 'blinkmacsystemfont', 'segoe ui', 'helvetica neue', 'helvetica', 'arial'],
  ...['pingfang sc', 'hiragino sans gb', 'microsoft yahei', 'ubuntu', 'cantarell', 'oxygen'],
  ...['sfmono-regular', 'sf mono', 'menlo', 'monaco', 'consolas', 'liberation mono'],
  ...['courier new', 'courier', 'georgia', 'times new roman', 'times', 'tahoma', 'verdana'],
  ...['apple color emoji', 'segoe ui emoji', 'segoe ui symbol', 'noto color emoji'],
]);

/**
 * The first family of each font token, with the token's path. A stack that opens with a system's
 * font is meant to look like the system it is on, so it is not judged.
 */
function judgedFamilies(tokens: readonly FlatToken[]): { token: string; family: string }[] {
  return tokens.flatMap((token) => {
    if (token.type !== 'fontFamily') return [];
    const [family] = [token.value].flat();
    if (family === undefined || SYSTEM_FAMILIES.has(family.toLowerCase())) return [];
    return [{ token: token.path.join('.'), family }];
  });
}

export async function renderStep(input: RenderInput): Promise<RenderResult> {
  const { build, dir, examples, reported, heldWhole, inspect, bundler } = input;
  const { forwards, compiled, components } = input;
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

  // The element ids on the page of each example that rendered, and the ids whose class reached it.
  const marks = new Map<string, Set<string>>();
  // Of those, the ids an element with a box carries: only these have a class to judge.
  const drawnIds = new Map<string, Set<string>>();
  const classes = new Map<string, Set<string>>();
  // The base is the page's, so one example that lacks it speaks for the kit.
  const lacks = { margin: false, font: false };
  // The fonts are the page's too: the first example's page is asked about each family once.
  const fonts = judgedFamilies(input.tokens);
  const pages = await eachPage(build.shown, input, async (key, index) => ({
    key,
    report: await inspect({
      page: build.path,
      search: exampleSearch(key),
      ...EXAMPLE_VIEWPORT,
      vars: [],
      fonts: index === 0 ? [...new Set(fonts.map((font) => font.family))] : [],
      // The id of each measured component the example writes.
      classes: components
        .filter(({ name }) => writes(byKey.get(key)?.code ?? '', name))
        .map(({ name }) => exampleMarkOf(key, name)),
    }),
  }));
  const drawn: Record<string, boolean> = pages[0]?.report.fonts ?? {};
  for (const { key, report } of pages) {
    const path = pathOf(key);
    if (report.example === 'shown') {
      marks.set(key, new Set(report.marks));
      drawnIds.set(key, new Set(report.drawn));
      classes.set(key, new Set(report.classes));
      lacks.margin ||= !report.base.margin;
      lacks.font ||= !report.base.font;
    } else issues.push({ step: 'render', path, key: 'kitIssue.exampleNotShown', params: { key } });
    for (const detail of [...report.errors.filter((text) => !isNotice(text)), ...report.failed]) {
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
  // A family the page did not answer for counts as drawn: a failed read never blames the kit.
  for (const { token, family } of fonts) {
    if (drawn[family] !== false) continue;
    issues.push({
      step: 'render',
      path: `tokens.${token}`,
      key: 'kitIssue.fontMissing',
      params: { family, token },
    });
  }
  /**
   * Whether the id of `name` is among what `read` holds for one shown example that writes it;
   * undefined when no shown example writes it.
   */
  const reached = (name: string, read: Map<string, Set<string>>): boolean | undefined => {
    const shown = examples.filter((example) => read.has(example.key) && writes(example.code, name));
    if (shown.length === 0 || heldWhole.has(name)) return undefined;
    return shown.some((example) => read.get(example.key)?.has(exampleMarkOf(example.key, name)));
  };
  for (const { name, path } of forwards) {
    if (reached(name, marks) === false) {
      issues.push({ step: 'render', path, key: 'kitIssue.restNotForwarded', params: { name } });
    }
  }
  // A written kit's component is kitvas's to fix, so it owes the class whether its entry lists it.
  const owed = new Set(forwards.map(({ name }) => name));
  const takesClass: string[] = [];
  const dropsClass: string[] = [];
  for (const { name, path, listed } of components) {
    // A class on the page proves the component drew it. Only "shows the class nowhere" needs an
    // element id the page draws: a component that drew none (a closed popup, a part shown on
    // hover, a hidden mount) has no class to judge.
    const shown = reached(name, classes);
    const takes = shown === true || reached(name, drawnIds) === true ? shown : undefined;
    if (takes === true && !listed) takesClass.push(name);
    if (takes === false && listed && compiled) dropsClass.push(name);
    else if (takes === false && (listed || owed.has(name))) {
      issues.push({ step: 'render', path, key: 'kitIssue.classNotTaken', params: { name } });
    }
  }
  return {
    state: issues.some((issue) => !isAdvice(issue.key)) ? 'failed' : 'passed',
    issues,
    ...(takesClass.length > 0 ? { takesClass } : {}),
    ...(dropsClass.length > 0 ? { dropsClass } : {}),
  };
}
