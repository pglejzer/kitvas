// The reference run of a compiled kit: the installed package bundled with a starter and started in
// an offline page of the check's browser (a Vue package in several, each given a part of the
// examples), and what it drew for each example. Never throws: a run that cannot happen, and an
// example the package refuses, are answers.

import { sep } from 'node:path';
import {
  type AngularRequest,
  type ReferenceDrawn,
  type ReferenceRequest,
  type ReferenceRun,
  RUN_LINE,
  type StartOutput,
  type VueRequest,
} from '../../kit/index.ts';
import {
  type BundleInput,
  type Bundler,
  CATALOG_BODY_RULE,
  exampleFunction,
  type ProjectStyleResult,
  type ProjectStyles,
} from '../../render/index.ts';
import { packageDirFrom, referenceDir, z } from '../../shared/index.ts';
import { pinnedFrame } from '../domain/kit/original-page.ts';
import type { Browser, PageRun, PageRunReport } from '../ports/browser.ts';
import { firstLine, RUN_MS, WHY, whyThrown } from './reference/why.ts';
import { CONTROLS_MAX, DESKTOP, HEIGHT, PHONE } from './verify/original.ts';
import { eachPage } from './verify/step.ts';

export type ReferenceRunDeps = {
  browser?: Browser | undefined;
  /** The most pages open at once. */
  pages: number;
  bundler: Bundler;
  projectStyles: ProjectStyles;
  /** Absolute file of the starter of a technology. */
  starter(technology: ReferenceRequest['technology']): string;
  /** Makes a folder and the folders above it; one that is there stays as it is. */
  makeDir(path: string): void;
};

/**
 * The framework's own packages a starter loads from the project, by technology, in the order the
 * page loads them. A project that lacks one cannot run.
 */
const FRAMEWORK: Record<ReferenceRequest['technology'], string[]> = {
  angular: ['@angular/compiler', '@angular/core', '@angular/common', '@angular/platform-browser'],
  vue: ['vue'],
};

/**
 * The framework's packages the run gives the package when the project has them: its router, and
 * its forms, which an example of a form control imports.
 */
const GIVEN: Record<ReferenceRequest['technology'], string[]> = {
  angular: ['@angular/router', '@angular/forms'],
  vue: [],
};

/**
 * What the start has beside `RUN_MS` for each example, by technology: one whose starter mounts the
 * examples one after another waits for each to settle.
 */
const START_SHARE_MS: Record<ReferenceRequest['technology'], number> = { angular: 0, vue: 1000 };

/**
 * How many examples of a Vue package one page draws. The same on every machine, however many pages
 * it opens at once: what a package counts over the page (its ids) comes out the same on each.
 */
const VUE_PART = 10;

/**
 * The walk's time for each example in each window (ADR 0129), each walked as the judge walks an
 * original: the walk of a kit has its examples' shares, so a larger kit has more time. An example
 * that time does not reach is not walked, and the judge says so of it. One takes a fraction of it.
 */
const WALK_SHARE_MS = 5000;
/** The windows the judge reads an original in. */
const WINDOWS = [DESKTOP, PHONE].map((width) => ({ width, height: HEIGHT }));
/** The global function the bundle leaves in the page. */
const CALL = 'kitvasReference';
const NO_PARSE = 'the code of the example does not parse';

const notRun = (why: string): ReferenceRun => ({ state: 'not-run', why });

const DrawnSchema = z.union([
  z.strictObject({
    key: z.string(),
    state: z.literal('drawn'),
    html: z.string(),
    values: z.record(z.string(), z.json()),
    whole: z.literal(true).optional(),
    held: z.literal(true).optional(),
    states: z
      .array(
        z.strictObject({
          state: z.enum(['rest', 'hover', 'active', 'focus']),
          control: z.number(),
          html: z.string(),
          width: z.number(),
        }),
      )
      .optional(),
  }),
  z.strictObject({ key: z.string(), state: z.literal('refused'), why: z.string() }),
]);
const AnswerSchema = z.strictObject({
  examples: z.array(DrawnSchema),
  css: z.string(),
  written: z.array(z.string()),
});

/** The examples one page is given. */
type Part = ReferenceRequest['examples'];

/**
 * The page's answer when it is the contract's: each of `examples` under its key, in their order,
 * and nothing else. It comes from the package's code, so one part that does not hold refuses it
 * whole.
 */
function answerOf(value: unknown, examples: Part): StartOutput | undefined {
  let answer: StartOutput;
  try {
    const parsed = AnswerSchema.safeParse(value);
    if (!parsed.success) return undefined;
    answer = parsed.data;
  } catch {
    // A value that holds itself has no end to read.
    return undefined;
  }
  const asked =
    answer.examples.length === examples.length &&
    answer.examples.every((example, at) => example.key === examples[at]?.key);
  return asked ? answer : undefined;
}

const startImport = (starter: string): string =>
  `import { start } from ${JSON.stringify(starter.split(sep).join('/'))};`;

/**
 * The script the page runs for an Angular package: every framework package and entry point as a
 * namespace, resolved from the project, then the starter, each call the project makes of a provider
 * function of the package as a function that makes it again (what it imports beside the others, the
 * constants it uses inside it), and one global function that hands them all to the starter.
 */
function angularSource(
  starter: string,
  framework: string[],
  { entries, providers }: AngularRequest,
): string {
  const named = (names: string[], from: number): string =>
    names.map((name, at) => `${JSON.stringify(name)}: m${from + at}`).join(', ');
  return [
    ...[...framework, ...entries].map(
      (name, at) => `import * as m${at} from ${JSON.stringify(name)};`,
    ),
    ...new Set(providers.flatMap((one) => one.imports)),
    startImport(starter),
    'const kitvasCalls = {',
    ...providers.flatMap((one) => [
      `  ${JSON.stringify(one.name)}: () => {`,
      ...one.consts,
      `    return ${one.call};`,
      '  },',
    ]),
    '};',
    `globalThis.${CALL} = (input) =>`,
    `  start({ ${named(framework, 0)} }, { ${named(entries, framework.length)} }, input, kitvasCalls);`,
    '',
  ].join('\n');
}

/**
 * The script the page runs for a Vue package: the project's Vue, the kit's entry, each example as a
 * function that gives its nodes, and one global function that hands the starter those of the page's
 * input by key with what the kit gives an application. The function of an example that does not
 * parse throws that, so the starter refuses it and draws the others.
 */
async function vueSource(
  bundler: Bundler,
  starter: string,
  { examples }: VueRequest,
): Promise<string> {
  const functions: string[] = [];
  for (const [at, { key, code }] of examples.entries()) {
    const name = `KitvasExample${at}`;
    const text = exampleFunction(name, code);
    const parses = (await bundler.transform(text, `${key}.tsx`)) !== undefined;
    functions.push(
      parses ? text : `function ${name}() {\n  throw new Error(${JSON.stringify(NO_PARSE)});\n}`,
    );
  }
  const names = new Set(examples.flatMap((one) => one.imports));
  const keyed = examples.map(({ key }, at) => `${JSON.stringify(key)}: KitvasExample${at}`);
  return [
    "import * as kitvasFramework from 'vue';",
    "import { usesOf } from 'kitvas-vue';",
    "import * as KitvasKit from '@kit';",
    startImport(starter),
    // A name the kit does not export is no bundle error: only its example draws nothing.
    `const { ${[...names].join(', ')} } = KitvasKit;`,
    ...functions,
    `const kitvasExamples = { ${keyed.join(', ')} };`,
    `globalThis.${CALL} = ({ examples }) =>`,
    '  start(kitvasFramework, usesOf(), examples.map(({ key }) => [key, kitvasExamples[key]]));',
    '',
  ].join('\n');
}

/** What of the bundle is the technology's own. */
async function bundled(
  { bundler, starter }: ReferenceRunDeps,
  framework: string[],
  request: ReferenceRequest,
): Promise<Pick<BundleInput, 'entry' | 'alias' | 'vue'>> {
  const file = starter(request.technology);
  if (request.technology === 'angular') {
    const source = angularSource(file, framework, request);
    return { entry: { name: 'reference.ts', source }, alias: {} };
  }
  const source = await vueSource(bundler, file, request);
  return {
    entry: { name: 'reference.tsx', source },
    alias: { '@kit': request.kit },
    vue: 'own',
  };
}

/** One sheet of the kit, compiled as an original's sheets are. */
async function sheetOf(
  deps: ReferenceRunDeps,
  project: string,
  file: string,
): Promise<ProjectStyleResult> {
  try {
    return await deps.projectStyles({ project, file, resolve: undefined });
  } catch (error) {
    return { ok: false, reason: 'failed', detail: `${file}: ${firstLine(error)}` };
  }
}

/** The examples of the request by page, in its order: an Angular package's all in one. */
function partsOf(request: ReferenceRequest): Part[] {
  if (request.technology === 'angular') return [request.examples];
  const { examples } = request;
  return Array.from({ length: Math.ceil(examples.length / VUE_PART) }, (_, at) =>
    examples.slice(at * VUE_PART, (at + 1) * VUE_PART),
  );
}

/** What one page drew of `examples`, in the time of that many. */
async function drawnOn(
  page: (input: PageRun) => Promise<PageRunReport>,
  setup: Pick<PageRun, 'dir' | 'css' | 'script'>,
  shareMs: number,
  examples: Part,
): Promise<ReferenceRun> {
  const timeoutMs = RUN_MS + shareMs * examples.length;
  const report = await page({
    ...setup,
    call: CALL,
    input: { examples },
    timeoutMs,
    // In each window the judge reads an original in: a state the code sizes by it differs there.
    walk: {
      controls: CONTROLS_MAX,
      ms: WALK_SHARE_MS * examples.length * WINDOWS.length,
      windows: WINDOWS,
    },
  });
  if (report.state === 'late') return notRun(`the package did not settle in ${timeoutMs / 1000} s`);
  if (report.state === 'failed') return notRun(WHY.start(firstLine(report.error)));
  const answer = answerOf(report.value, examples);
  return answer === undefined ? notRun(WHY.noAnswer) : { state: 'ran', ...answer };
}

/**
 * The sheets of every page as one page would hold them, each text once, where the first page with
 * it wrote it last: one that only a later page wrote stands right before the sheet it stood before
 * there, or last.
 */
function joinedSheets(pages: string[][]): string[] {
  const joined: string[] = [];
  for (const sheets of pages) {
    let at = joined.length;
    for (const text of sheets.toReversed()) {
      const found = joined.indexOf(text);
      if (found === -1) joined.splice(at, 0, text);
      else at = Math.min(at, found);
    }
  }
  return joined;
}

/**
 * The pages' answers as one, in the parts' order. The examples of a page that gave no answer are
 * refused with its reason; when no page gave one, the run did not happen.
 */
function joinedRun(pages: { examples: Part; run: ReferenceRun }[]): ReferenceRun {
  const [first] = pages;
  if (first && (pages.length === 1 || pages.every(({ run }) => run.state === 'not-run')))
    return first.run;
  const written = joinedSheets(pages.map(({ run }) => (run.state === 'ran' ? run.written : [])));
  return {
    state: 'ran',
    examples: pages.flatMap(({ examples, run }): ReferenceDrawn[] =>
      run.state === 'ran'
        ? run.examples
        : examples.map(({ key }) => ({ key, state: 'refused', why: run.why })),
    ),
    // Vue adds no sheet of its own: all the text of a page is what the package's code wrote.
    css: written.join('\n'),
    written,
  };
}

async function run(deps: ReferenceRunDeps, request: ReferenceRequest): Promise<ReferenceRun> {
  const { project } = request;
  if (!deps.browser) return notRun(WHY.noBrowser);
  const has = (name: string): boolean => packageDirFrom(project, name) !== undefined;
  const lacking = FRAMEWORK[request.technology].find((name) => !has(name));
  if (lacking !== undefined) return notRun(WHY.notInstalled(lacking));
  const framework = [...FRAMEWORK[request.technology], ...GIVEN[request.technology].filter(has)];

  // Without a sheet the package would draw without the look the kit gives its originals.
  const css: string[] = [];
  for (const file of request.styles) {
    const sheet = await sheetOf(deps, project, file);
    if (!sheet.ok) return notRun(WHY.sheet(sheet.detail));
    // An empty sheet adds nothing, and the page refuses a style of no text.
    if (sheet.css.trim() !== '') css.push(sheet.css);
  }

  const workingDir = referenceDir(project);
  // The bundler finds the project's packages from this folder, and a person may have deleted it.
  deps.makeDir(workingDir);
  const own = await bundled(deps, framework, request);
  const bundle = await deps.bundler.bundle({ workingDir, ...own, project });
  const [error] = bundle.errors;
  if (error !== undefined) return notRun(WHY.bundle(firstLine(error.message)));
  // What the modules import follows the kit's sheets, as in the kit's own page; its files are in it.
  if (bundle.css !== '') css.push(bundle.css);
  // The frame the judge's pages have, last as there, held as firmly: what the walk keeps is drawn
  // where it is read, whatever the package's code puts on the page.
  css.push(CATALOG_BODY_RULE, pinnedFrame('html, body', 'body'));

  const session = await deps.browser.open();
  try {
    if (!session.run) return notRun(WHY.noBrowser);
    const page = session.run.bind(session);
    const setup = { dir: workingDir, css, script: bundle.js };
    const shareMs = START_SHARE_MS[request.technology];
    const pages = await eachPage(partsOf(request), { limit: deps.pages }, async (examples) => ({
      examples,
      run: await drawnOn(page, setup, shareMs, examples),
    }));
    const ran = joinedRun(pages);
    if (ran.state === 'not-run' || bundle.css === '') return ran;
    return { ...ran, css: `${bundle.css}${RUN_LINE}\n${ran.css}` };
  } finally {
    await session.close();
  }
}

/** Every example of the request as the package itself drew it, or why the run did not happen. */
export async function referenceRun(
  deps: ReferenceRunDeps,
  request: ReferenceRequest,
): Promise<ReferenceRun> {
  try {
    return await run(deps, request);
  } catch (error) {
    return notRun(whyThrown(error));
  }
}
