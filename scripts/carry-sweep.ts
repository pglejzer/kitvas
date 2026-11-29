// The carry sweep in a browser (plan 31): every element of a draft carried out of its page into a
// thing as the editor carries it, undone, carried out again and put back (`scripts/sweep/carry.ts`,
// the steps the gate test `test/edit/apply/carry-sweep.test.ts` runs), and while it is out the
// draft built and drawn: what left the page is the element and what it holds (nothing for a copy),
// the thing alone draws, as wide and tall as something, with the element's text, and neither page
// says an error the draft did not say before.
//
//   node scripts/carry-sweep.ts                         the gate test's fixture draft
//   node scripts/carry-sweep.ts <project> <draft slug>  a draft of a project, on its kits
//
// It never writes the person's files: the draft is copied into a temp drafts folder, and the copy
// is carried. One line per element, a summary, a shot of each thing; exit 1 when a check failed.

import { cpSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { createFsDraftStore } from '../src/drafts/adapters/fs-draft-store.ts';
import {
  createDraft,
  type DraftStore,
  editSession,
  latestVersion,
  loadDraft,
  startEditSession,
  versionFolder,
} from '../src/drafts/index.ts';
import { createEsbuildCompiler } from '../src/edit/adapters/esbuild-compiler.ts';
import { type StructureEntryView, sourceFiles } from '../src/edit/index.ts';
import { createFolderKitStore } from '../src/kit/adapters/folder-store.ts';
import { createLayeredKitStore } from '../src/kit/adapters/layered-store.ts';
import type { KitStore } from '../src/kit/index.ts';
import { createEsbuildBundler } from '../src/render/adapters/esbuild-bundler.ts';
import { createNodeBuildFs } from '../src/render/adapters/node-build-fs.ts';
import { createSassPipeline } from '../src/render/adapters/sass-pipeline.ts';
import { createTailwindCss } from '../src/render/adapters/tailwind-css.ts';
import { type BuildReport, buildDraft, type RenderDeps } from '../src/render/index.ts';
import {
  BOARD_FILE,
  defaultDepRoots,
  PLUGIN_ROOT,
  projectKitsDir,
  workspaceDir,
} from '../src/shared/index.ts';
import { type Browser, type Drawn, openBrowser, readPage, readThing } from './sweep/browser.ts';
import {
  type AfterOut,
  type Carried,
  type Failure,
  FIXTURE,
  type Outcome,
  pageElements,
  resetDraft,
  type SweepDraft,
  structureOf,
  sweepElement,
} from './sweep/carry.ts';

const USAGE = 'usage: node scripts/carry-sweep.ts [<project folder> <draft slug>]';

/** Files beside the sections that a carry must leave as they were. */
const KEPT = [
  'md/layout.md',
  BOARD_FILE,
  'src/json/shared.json',
  'src/json/options.json',
  'src/json/states.json',
];

const say = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

/** The draft to sweep, copied into `drafts`: the fixture, or a project's own with its kits. */
function copyDraft(drafts: DraftStore, args: string[]): { slug: string; kits: KitStore } {
  const builtin = createFolderKitStore(join(PLUGIN_ROOT, 'kits'));
  const [folder, asked] = args;
  if (folder === undefined) {
    const { slug, title, kit } = FIXTURE;
    createDraft(drafts, { slug, title, kit, now: new Date() });
    cpSync(FIXTURE.version, join(drafts.dir(slug), versionFolder(1)), { recursive: true });
    return { slug, kits: createLayeredKitStore(builtin, undefined) };
  }
  if (asked === undefined || args.length > 2) throw new Error(USAGE);
  const project = resolve(folder);
  const from = join(workspaceDir(project), 'drafts', asked);
  if (!existsSync(from)) throw new Error(`no draft at ${from}`);
  // A build of the person's draft stays where it is: the copy builds its own.
  cpSync(from, drafts.dir(asked), {
    recursive: true,
    filter: (source) => basename(source) !== 'build',
  });
  const store = createFolderKitStore(projectKitsDir(project));
  return { slug: asked, kits: createLayeredKitStore(builtin, { dir: project, store }) };
}

/** Every file of the latest version a carry may write, as it is now. */
function startFiles(drafts: DraftStore, slug: string): Record<string, string> {
  const version = latestVersion(loadDraft(drafts, slug));
  const files = [...new Set([...sourceFiles(drafts, slug, version), ...KEPT])];
  return Object.fromEntries(
    files.flatMap((file): [string, string][] => {
      const text = drafts.readText(slug, `${versionFolder(version)}/${file}`);
      return text === undefined ? [] : [[file, text]];
    }),
  );
}

/** What `from` holds that `take` does not, as multisets. */
function minus(from: readonly string[], take: readonly string[]): string[] {
  const left = [...take];
  return from.filter((tag) => {
    const at = left.indexOf(tag);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
}

const listed = (tags: readonly string[]): string => [...tags].sort().join(' ') || 'nothing';
const quoted = (text: string | undefined): string => JSON.stringify(text?.slice(0, 80) ?? null);

function buildFailure(report: BuildReport): Failure {
  const first = report.errors[0];
  const where = first === undefined ? '' : `${first.file}:${first.line} `;
  return { step: 'build', detail: `${where}${first?.message ?? 'not built'}` };
}

/**
 * What the page drew after the carry, held to what it drew before and to what the thing holds:
 * a move takes it from every place the page drew it (`times`: a helper drawn thrice loses it thrice).
 */
function pageFailures(
  before: Drawn,
  after: Drawn,
  held: readonly string[],
  how: Carried,
  times: number,
) {
  const failures: Failure[] = [];
  const fail = (detail: string): void => {
    failures.push({ step: 'page', detail });
  };
  const gained = minus(after.tags, before.tags);
  if (gained.length > 0) fail(`the page draws more: ${listed(gained)}`);
  const left = minus(before.tags, after.tags);
  if (how === 'copy' && left.length > 0) fail(`a copy took from the page: ${listed(left)}`);
  const every = Array.from({ length: times }, () => held).flat();
  if (how === 'move' && listed(left) !== listed(every)) {
    fail(`${listed(left)} left the page, the thing holds ${listed(held)} (${times} times)`);
  }
  // A row takes its whole copy of the list: what the thing holds and what wrapped it there.
  const kept = minus(held, left);
  if (how === 'row' && kept.length > 0) fail(`the thing holds ${listed(kept)}, still on the page`);
  for (const error of minus(after.errors, before.errors)) fail(error);
  return failures;
}

type Sweep = SweepDraft & { render: RenderDeps; browser: Browser; before: Drawn; shots: string };

const shotOf = (sweep: Sweep, index: number, name: string): string =>
  join(sweep.shots, `${String(index).padStart(3, '0')}-${name}.png`);

/** The build and the browser's checks while the element is out. */
const drawnChecks =
  (sweep: Sweep, index: number): AfterOut =>
  async ({ entry, how, thing }) => {
    const report = await buildDraft(sweep.render, sweep.slug);
    if (!report.built) return [buildFailure(report)];
    const after = await readPage(sweep.browser, report.path);
    const shot = shotOf(sweep, index, thing.name);
    const alone = await readThing(sweep.browser, report.path, {
      name: thing.name,
      box: thing.box,
      shot,
    });
    const times = sweep.before.counts[entry.id] ?? 1;
    const failures = pageFailures(sweep.before, after, alone.held, how, times);
    const fail = (detail: string): void => {
      failures.push({ step: 'drawn', detail });
    };
    if (alone.mark !== 'shown') fail(`the thing's page marks ${alone.mark ?? 'nothing'}`);
    // The element's own box: a root holding only an absolute, clipped text is 0 tall, rightly.
    if (alone.own === null || alone.own.width <= 0 || alone.own.height <= 0) {
      fail(`the element draws no box in the thing (${JSON.stringify(alone.own)})`);
    }
    for (const error of minus(alone.errors, sweep.before.errors)) fail(error);
    // The element's own node in both: a component sets its id where it puts it (a field on its
    // input), and a helper that does not hand it on has it on neither.
    const was = sweep.before.texts[entry.id];
    const now = alone.texts[`board/${thing.name}:div/${entry.tag}`];
    if (was !== now) fail(`the thing's text is ${quoted(now)}, the page's was ${quoted(was)}`);
    return failures;
  };

function stateOf(outcome: Outcome): string {
  if (outcome.failures.length > 0) return 'FAIL';
  if (outcome.bound !== null) return 'bound';
  return outcome.refused === null ? 'ok' : 'refused';
}

/** One line of the report for an element, and a line under it for each failed check. */
function reported(sweep: Sweep, index: number, entry: StructureEntryView, outcome: Outcome) {
  const { how, bound, refused, thing, failures } = outcome;
  const name = bound === null && refused === null ? thing?.name : undefined;
  const kind = bound ?? refused ?? how;
  const into = name === undefined ? '' : ` -> ${name}`;
  const head = `${String(index).padStart(3)} ${stateOf(outcome).padEnd(7)} ${kind.padEnd(13)}`;
  const lines = [`${head} ${entry.id}${into}`];
  const shot = name === undefined ? undefined : shotOf(sweep, index, name);
  if (shot !== undefined && existsSync(shot)) lines.push(`      shot ${shot}`);
  for (const failure of failures) lines.push(`      [${failure.step}] ${failure.detail}`);
  return lines;
}

/** The count of each value, as `a 3, b 1`, most first. */
function counted(values: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([value, count]) => `${value} ${count}`)
    .join(', ');
}

/** The table under the lines: how many went out and how, were bound, refused and failed. */
function summary(outcomes: readonly Outcome[], shots: string): string[] {
  const out = outcomes.filter((one) => one.bound === null && one.refused === null);
  const bound = outcomes.flatMap((one) => (one.bound === null ? [] : [one.bound]));
  const refused = outcomes.flatMap((one) => (one.refused === null ? [] : [one.refused]));
  const failed = outcomes.filter((one) => one.failures.length > 0);
  const steps = failed.flatMap((one) => one.failures.map((failure) => failure.step));
  const row = (name: string, count: number, detail: string): string =>
    `${name.padEnd(9)} ${String(count).padStart(4)}${detail === '' ? '' : `  (${detail})`}`;
  return [
    '',
    row('elements', outcomes.length, ''),
    row('out', out.length, counted(out.map((one) => one.how))),
    row('bound', bound.length, counted(bound)),
    row('refused', refused.length, counted(refused)),
    row('failed', failed.length, counted(steps)),
    `shots     ${shots}`,
  ];
}

/** The sweep of one copied draft, built and drawn: 0 when every check held, else 1. */
async function sweepDrawn(sweep: Sweep): Promise<number> {
  const first = await buildDraft(sweep.render, sweep.slug);
  if (!first.built) {
    say(`the draft does not build: ${buildFailure(first).detail}`);
    return 1;
  }
  sweep.before = await readPage(sweep.browser, first.path);
  for (const error of sweep.before.errors) say(`the draft itself says: ${error}`);
  sweep.start = startFiles(sweep.drafts, sweep.slug);
  const structure = await structureOf(sweep);
  const outcomes: Outcome[] = [];
  for (const [at, entry] of pageElements(structure).entries()) {
    const outcome = await sweepElement(sweep, entry, structure, drawnChecks(sweep, at + 1));
    resetDraft(sweep, outcome.thing === null ? [] : [outcome.thing.name]);
    outcomes.push(outcome);
    for (const line of reported(sweep, at + 1, entry, outcome)) say(line);
  }
  for (const line of summary(outcomes, sweep.shots)) say(line);
  return outcomes.some((one) => one.failures.length > 0) ? 1 : 0;
}

async function main(args: string[]): Promise<number> {
  const work = mkdtempSync(join(tmpdir(), 'kitvas-sweep-'));
  const drafts = createFsDraftStore(join(work, 'drafts'));
  const { slug, kits } = copyDraft(drafts, args);
  // One edit session for the whole sweep, as the editor's first edit starts it.
  if (editSession(loadDraft(drafts, slug)) === null) {
    startEditSession(drafts, slug, new Date(), true);
  }
  const browser = await openBrowser();
  if (browser === undefined) {
    say('no browser: Chrome, Edge or the Chromium of `kitvas browser install`');
    return 1;
  }
  const roots = defaultDepRoots();
  const jsxRuntime = join(PLUGIN_ROOT, 'client', 'jsx', 'jsx-dev-runtime.ts');
  const styles = createSassPipeline({ roots });
  const bundler = createEsbuildBundler({ roots, jsxRuntime, scss: styles.compileFile });
  const utility = createTailwindCss();
  const compiler = createEsbuildCompiler(roots);
  const fs = createNodeBuildFs();
  const render: RenderDeps = {
    drafts,
    kits,
    bundler,
    styles,
    fs,
    runtimeFiles: [jsxRuntime],
    utility,
  };
  try {
    return await sweepDrawn({
      drafts,
      kits,
      compiler,
      slug,
      start: {},
      render,
      browser,
      before: { tags: [], text: '', texts: {}, counts: {}, errors: [] },
      shots: join(work, 'shots'),
    });
  } finally {
    await browser.close();
    await bundler.dispose();
    await styles.dispose();
    await utility.dispose();
    await compiler.dispose();
  }
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (cause) {
  say(cause instanceof Error ? cause.message : String(cause));
  process.exitCode = 1;
}
