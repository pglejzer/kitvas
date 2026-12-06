// The reference run of a compiled kit: the installed package bundled with a starter and started in
// one offline page of the check's browser, and what it drew for each example. Never throws: a run
// that cannot happen, and an example the package refuses, are answers.

import { sep } from 'node:path';
import type { ReferenceRequest, ReferenceRun, StartInput, StartOutput } from '../../kit/index.ts';
import {
  type Bundler,
  CATALOG_BODY_RULE,
  type ProjectStyleResult,
  type ProjectStyles,
} from '../../render/index.ts';
import { KitvasError, packageDirFrom, referenceDir, z } from '../../shared/index.ts';
import { pinnedFrame } from '../domain/kit/original-page.ts';
import type { Browser } from '../ports/browser.ts';
import { CONTROLS_MAX, DESKTOP, HEIGHT, PHONE } from './verify/original.ts';

export type ReferenceRunDeps = {
  browser?: Browser | undefined;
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
};

/**
 * The framework's packages the run gives the package when the project has them: its router, and
 * its forms, which an example of a form control imports.
 */
const GIVEN: Record<ReferenceRequest['technology'], string[]> = {
  angular: ['@angular/router', '@angular/forms'],
};

/** The page run without its walk: from the blank page to every example at rest, and the openings. */
const RUN_MS = 60_000;
/**
 * The walk's time for each example in each window (ADR 0129), each walked as the judge walks an
 * original: the walk of a kit has its examples' shares, so a larger kit has more time. An example
 * that time does not reach is not walked, and the judge says so of it. One takes a fraction of it.
 */
const WALK_SHARE_MS = 5000;
/** The windows the judge reads an original in. */
const WINDOWS = [DESKTOP, PHONE].map((width) => ({ width, height: HEIGHT }));
const ENTRY = 'reference.ts';
/** The global function the bundle leaves in the page. */
const CALL = 'kitvasReference';

/** Why a run did not happen: data, kept in the kit's record and shown as it is. */
const WHY = {
  noBrowser: 'no browser',
  notInstalled: (name: string) => `${name} is not installed in the project (npm install ${name})`,
  sheet: (detail: string) => `a sheet of the kit did not compile: ${detail}`,
  bundle: (line: string) => `the package did not bundle: ${line}`,
  start: (line: string) => `the package did not start: ${line}`,
  late: `the package did not settle in ${RUN_MS / 1000} s`,
  noAnswer: 'the page gave no answer kitvas can read',
};

const notRun = (why: string): ReferenceRun => ({ state: 'not-run', why });

/** The first line of an error's words: a stack or a call log follows it. */
const firstLine = (error: unknown): string => {
  const text = error instanceof Error ? error.message : String(error);
  return text.split('\n')[0]?.trim() ?? '';
};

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

/**
 * The page's answer when it is the contract's: each example of the request under its key, in the
 * request's order, and nothing else. It comes from the package's code, so one part that does not
 * hold refuses it whole.
 */
function answerOf(value: unknown, request: ReferenceRequest): StartOutput | undefined {
  let answer: StartOutput;
  try {
    const parsed = AnswerSchema.safeParse(value);
    if (!parsed.success) return undefined;
    answer = parsed.data;
  } catch {
    // A value that holds itself has no end to read.
    return undefined;
  }
  const { examples } = request;
  const asked =
    answer.examples.length === examples.length &&
    answer.examples.every((example, at) => example.key === examples[at]?.key);
  return asked ? answer : undefined;
}

/**
 * The script the page runs: every framework package and entry point as a namespace, resolved from
 * the project, then the starter, each call the project makes of a provider function of the package
 * as a function that makes it again (what it imports beside the others, the constants it uses
 * inside it), and one global function that hands them all to the starter.
 */
function entrySource(
  starter: string,
  framework: string[],
  { entries, providers }: ReferenceRequest,
): string {
  const named = (names: string[], from: number): string =>
    names.map((name, at) => `${JSON.stringify(name)}: m${from + at}`).join(', ');
  return [
    ...[...framework, ...entries].map(
      (name, at) => `import * as m${at} from ${JSON.stringify(name)};`,
    ),
    ...new Set(providers.flatMap((one) => one.imports)),
    `import { start } from ${JSON.stringify(starter.split(sep).join('/'))};`,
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
  // The frame the judge's pages have, last as there, held as firmly: what the walk keeps is drawn
  // where it is read, whatever the package's code puts on the page.
  css.push(CATALOG_BODY_RULE, pinnedFrame('html, body', 'body'));

  const workingDir = referenceDir(project);
  // The bundler finds the project's packages from this folder, and a person may have deleted it.
  deps.makeDir(workingDir);
  const source = entrySource(deps.starter(request.technology), framework, request);
  const bundle = await deps.bundler.bundle({
    workingDir,
    entry: { name: ENTRY, source },
    alias: {},
    project,
  });
  const [error] = bundle.errors;
  if (error !== undefined) return notRun(WHY.bundle(firstLine(error.message)));

  const session = await deps.browser.open();
  try {
    if (!session.run) return notRun(WHY.noBrowser);
    const input: StartInput = { examples: request.examples };
    const report = await session.run({
      dir: workingDir,
      css,
      script: bundle.js,
      call: CALL,
      input,
      timeoutMs: RUN_MS,
      // In each window the judge reads an original in: a state the code sizes by it differs there.
      walk: {
        controls: CONTROLS_MAX,
        ms: WALK_SHARE_MS * request.examples.length * WINDOWS.length,
        windows: WINDOWS,
      },
    });
    if (report.state === 'late') return notRun(WHY.late);
    if (report.state === 'failed') return notRun(WHY.start(firstLine(report.error)));
    const answer = answerOf(report.value, request);
    return answer === undefined ? notRun(WHY.noAnswer) : { state: 'ran', ...answer };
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
    const missing = error instanceof KitvasError && error.code === 'BROWSER_MISSING';
    return notRun(missing ? WHY.noBrowser : WHY.start(firstLine(error)));
  }
}
