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

/** Every module as a namespace, and one global function that hands them to the starter's `reader`. */
function entrySource(starter: string, reader: string, modules: string[]): string {
  const listed = modules.map((from, at) => `{ from: ${JSON.stringify(from)}, exports: m${at} }`);
  return [
    ...modules.map((from, at) => `import * as m${at} from ${JSON.stringify(from)};`),
    `import { ${reader} } from ${JSON.stringify(starter.split(sep).join('/'))};`,
    `globalThis.${CALL} = () => ${reader}([${listed.join(', ')}]);`,
    '',
  ].join('\n');
}

/** The script of a page that reads `modules` with the function `reader` of the starter `starter`. */
export function bundlePage(
  deps: PackagePageDeps,
  project: string,
  { starter, reader }: { starter: string; reader: string },
  modules: string[],
): Promise<BundleOutput> {
  const workingDir = referenceDir(project);
  // The bundler finds the project's packages from this folder, and a person may have deleted it.
  deps.makeDir(workingDir);
  return deps.bundler.bundle({
    workingDir,
    entry: { name: ENTRY, source: entrySource(deps.starter(starter), reader, modules) },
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
