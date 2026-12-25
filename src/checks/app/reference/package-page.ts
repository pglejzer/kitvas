// A package's modules bundled with a starter and run in one offline page of the check's browser, for
// what kitvas reads of them there.

import { sep } from 'node:path';
import type { BundleOutput, Bundler } from '../../../render/index.ts';
import { referenceDir } from '../../../shared/index.ts';
import type { Browser } from '../../ports/browser.ts';
import { firstLine, RUN_MS, WHY } from './why.ts';

export type PackagePageDeps = {
  browser?: Browser | undefined;
  bundler: Bundler;
  /** Absolute file of the code that runs in the page, by its name. */
  starter(name: string): string;
  /** Makes a folder and the folders above it; one that is there stays as it is. */
  makeDir(path: string): void;
};

const ENTRY = 'package-page.ts';
/** The global function the bundle leaves in the page. */
const CALL = 'kitvasRead';

/** What reads a page: a function of a starter, with the `names` it takes after the modules. */
type Reader = { starter: string; reader: string; names?: Record<string, string> | undefined };

/** Every module as a namespace, and one global function that hands them to the starter's `reader`. */
function entrySource({ starter, reader, names }: Reader, modules: string[]): string {
  const listed = modules.map((from, at) => `{ from: ${JSON.stringify(from)}, exports: m${at} }`);
  const named = names === undefined ? '' : `, ${JSON.stringify(names)}`;
  return [
    ...modules.map((from, at) => `import * as m${at} from ${JSON.stringify(from)};`),
    `import { ${reader} } from ${JSON.stringify(starter.split(sep).join('/'))};`,
    `globalThis.${CALL} = () => ${reader}([${listed.join(', ')}]${named});`,
    '',
  ].join('\n');
}

/** Each module started in a try of its own, and one global function that answers which threw and why. */
const startsSource = (modules: string[]): string =>
  [
    `globalThis.${CALL} = async () => {`,
    '  const thrown = [];',
    '  const start = (name, load) =>',
    '    load().catch((error) => thrown.push({ name, why: String(error?.message ?? error) }));',
    ...modules.map((from) => {
      const name = JSON.stringify(from);
      return `  await start(${name}, () => import(${name}));`;
    }),
    '  return thrown;',
    '};',
    '',
  ].join('\n');

/** The script of a page that reads `modules` as `reads` says. */
export const bundlePage = (
  deps: PackagePageDeps,
  project: string,
  reads: Reader,
  modules: string[],
): Promise<BundleOutput> =>
  bundleEntry(
    deps,
    project,
    entrySource({ ...reads, starter: deps.starter(reads.starter) }, modules),
  );

/** The script of a page that tells which of `modules` throw when they start. */
export const bundleStarts = (
  deps: PackagePageDeps,
  project: string,
  modules: string[],
): Promise<BundleOutput> => bundleEntry(deps, project, startsSource(modules));

function bundleEntry(
  deps: PackagePageDeps,
  project: string,
  source: string,
): Promise<BundleOutput> {
  const workingDir = referenceDir(project);
  // The bundler finds the project's packages from this folder, and a person may have deleted it.
  deps.makeDir(workingDir);
  return deps.bundler.bundle({
    workingDir,
    entry: { name: ENTRY, source },
    alias: {},
    project,
    // The real Vue answers here.
    vue: 'own',
  });
}

/** What such a script answers, a value from the package's code, or why it gave no answer. */
export async function runPage(
  browser: Browser,
  project: string,
  script: string,
): Promise<{ state: 'read'; value: unknown } | { state: 'not-read'; why: string }> {
  const session = await browser.open();
  try {
    if (!session.run) return { state: 'not-read', why: WHY.noBrowser };
    const report = await session.run({
      dir: referenceDir(project),
      css: [],
      script,
      call: CALL,
      input: null,
      timeoutMs: RUN_MS,
    });
    if (report.state === 'late') return { state: 'not-read', why: WHY.late };
    if (report.state === 'failed') {
      return { state: 'not-read', why: WHY.start(firstLine(report.error)) };
    }
    return { state: 'read', value: report.value };
  } finally {
    await session.close();
  }
}
