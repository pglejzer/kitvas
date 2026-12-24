// What a package's modules offer, read by running them in one offline page of the check's browser.
// Never throws: a read that cannot happen, and a module that does not bundle, are answers.

import { sep } from 'node:path';
import type { PackageFacts } from '../../../kit/index.ts';
import type { BuildError, BundleOutput, Bundler } from '../../../render/index.ts';
import { packageDirFrom, referenceDir, z } from '../../../shared/index.ts';
import type { Browser } from '../../ports/browser.ts';
import { firstLine, RUN_MS, WHY, whyThrown } from './why.ts';

export type PackageFactsDeps = {
  browser?: Browser | undefined;
  bundler: Bundler;
  /** Absolute file of the code that runs in the page, by its name. */
  starter(name: string): string;
  /** Makes a folder and the folders above it; one that is there stays as it is. */
  makeDir(path: string): void;
};

type Request = Parameters<PackageFacts['read']>[0];
type Answer = Awaited<ReturnType<PackageFacts['read']>>;
type Left = { name: string; why: string };

const ENTRY = 'package-facts.ts';
/** The global function the bundle leaves in the page. */
const CALL = 'kitvasFacts';

const notRead = (why: string): Answer => ({ state: 'not-read', why });

const FactsSchema = z.strictObject({
  components: z.array(
    z.strictObject({
      name: z.string(),
      from: z.string(),
      exported: z.string(),
      props: z.array(z.string()),
      defaults: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
      slots: z.array(z.string()),
      events: z.array(z.string()),
    }),
  ),
  plugins: z.array(z.strictObject({ from: z.string(), exported: z.string(), make: z.boolean() })),
  skipped: z.array(z.strictObject({ name: z.string(), why: z.string() })),
});

/** Every module as a namespace, `vue` last, and one global function that reads them. */
function entrySource(starter: string, modules: string[]): string {
  const all = [...modules, 'vue'];
  const listed = all.map((from, at) => `{ from: ${JSON.stringify(from)}, exports: m${at} }`);
  return [
    ...all.map((from, at) => `import * as m${at} from ${JSON.stringify(from)};`),
    `import { factsOf } from ${JSON.stringify(starter.split(sep).join('/'))};`,
    `globalThis.${CALL} = () => factsOf([${listed.join(', ')}]);`,
    '',
  ].join('\n');
}

/** The modules that keep a bundle from building: those its errors name, else those that fail alone. */
async function unbundled(
  build: (modules: string[]) => Promise<BundleOutput>,
  modules: string[],
  errors: BuildError[],
): Promise<Left[]> {
  const named = modules.flatMap((name) => {
    const error = errors.find((one) => one.message.includes(`"${name}"`));
    return error ? [{ name, why: firstLine(error.message) }] : [];
  });
  if (named.length > 0) return named;
  const alone: Left[] = [];
  for (const name of modules) {
    const [error] = (await build([name])).errors;
    if (error) alone.push({ name, why: firstLine(error.message) });
  }
  return alone;
}

async function run(deps: PackageFactsDeps, { project, modules }: Request): Promise<Answer> {
  if (!deps.browser) return notRead(WHY.noBrowser);
  if (packageDirFrom(project, 'vue') === undefined) return notRead(WHY.notInstalled('vue'));

  const workingDir = referenceDir(project);
  // The bundler finds the project's packages from this folder, and a person may have deleted it.
  deps.makeDir(workingDir);
  const build = (taken: string[]): Promise<BundleOutput> =>
    deps.bundler.bundle({
      workingDir,
      entry: { name: ENTRY, source: entrySource(deps.starter('vue-facts'), taken) },
      alias: {},
      project,
      // The real Vue answers here.
      vue: 'own',
    });

  const skipped: Left[] = [];
  let taken = modules;
  let bundle = await build(taken);
  for (let [error] = bundle.errors; error !== undefined; [error] = bundle.errors) {
    const left = await unbundled(build, taken, bundle.errors);
    // With no module to leave out, or none left, the failure is the whole package's.
    if (left.length === 0 || left.length === taken.length) {
      return notRead(WHY.bundle(firstLine(error.message)));
    }
    skipped.push(...left);
    taken = taken.filter((name) => !left.some((one) => one.name === name));
    bundle = await build(taken);
  }

  const session = await deps.browser.open();
  try {
    if (!session.run) return notRead(WHY.noBrowser);
    const report = await session.run({
      dir: workingDir,
      css: [],
      script: bundle.js,
      call: CALL,
      input: null,
      timeoutMs: RUN_MS,
    });
    if (report.state === 'late') return notRead(WHY.late);
    if (report.state === 'failed') return notRead(WHY.start(firstLine(report.error)));
    // The value comes from the package's code.
    const parsed = FactsSchema.safeParse(report.value);
    if (!parsed.success) return notRead(WHY.noAnswer);
    const facts = { ...parsed.data, skipped: [...skipped, ...parsed.data.skipped] };
    return { state: 'read', facts };
  } finally {
    await session.close();
  }
}

/** What the package's modules offer, or why they could not be read. */
export async function packageFacts(deps: PackageFactsDeps, request: Request): Promise<Answer> {
  try {
    return await run(deps, request);
  } catch (error) {
    return notRead(whyThrown(error));
  }
}
