// What a package's modules offer, read by running them in one offline page of the check's browser.
// Never throws: a read that cannot happen, and a module that does not bundle, are answers.

import { posix } from 'node:path';
import type { PackageFacts } from '../../../kit/index.ts';
import type { BuildError, BundleOutput } from '../../../render/index.ts';
import { packageDirFrom, referenceDir, z } from '../../../shared/index.ts';
import { bundlePage, bundleStarts, type PackagePageDeps, runPage } from './package-page.ts';
import { firstLine, WHY, whyThrown } from './why.ts';

type Request = Parameters<PackageFacts['read']>[0];
type Answer = Awaited<ReturnType<PackageFacts['read']>>;
type Left = { name: string; why: string };

const LeftSchema = z.array(z.strictObject({ name: z.string(), why: z.string() }));

const notRead = (why: string): Answer => ({ state: 'not-read', why });

const FactsSchema = z.strictObject({
  components: z.array(
    z.strictObject({
      name: z.string(),
      from: z.string(),
      exported: z.string(),
      props: z.array(
        z.strictObject({ name: z.string(), types: z.array(z.string()), required: z.boolean() }),
      ),
      inherited: z.array(z.string()),
      defaults: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
      slots: z.array(z.string()),
      events: z.array(z.string()),
    }),
  ),
  plugins: z.array(z.strictObject({ from: z.string(), exported: z.string(), make: z.boolean() })),
  shell: z
    .strictObject({
      html: z.record(z.string(), z.string()),
      body: z.record(z.string(), z.string()),
    })
    .optional(),
  calls: z.array(
    z.strictObject({
      from: z.string(),
      exported: z.string(),
      kind: z.enum(['hook', 'function']),
    }),
  ),
  skipped: LeftSchema,
});

/**
 * The modules that keep a bundle from building: those its errors name or stand in (`dir`: the
 * build's folder, which an error's file is told from), else those that fail alone, looked for in
 * each half of the modules that does not build.
 */
async function unbundled(
  build: (modules: string[]) => Promise<BundleOutput>,
  dir: string,
  modules: string[],
  errors: BuildError[],
): Promise<Left[]> {
  const from = dir.replaceAll('\\', '/');
  const named = modules.flatMap((name) => {
    const error = errors.find(
      (one) => one.message.includes(`"${name}"`) || posix.join(from, one.file) === name,
    );
    return error ? [{ name, why: firstLine(error.message) }] : [];
  });
  if (named.length > 0) return named;
  if (modules.length < 2) {
    return modules.map((name) => ({ name, why: firstLine(errors[0]?.message ?? '') }));
  }
  const left: Left[] = [];
  const middle = Math.ceil(modules.length / 2);
  for (const half of [modules.slice(0, middle), modules.slice(middle)]) {
    const { errors: found } = await build(half);
    if (found.length > 0) left.push(...(await unbundled(build, dir, half, found)));
  }
  return left;
}

async function run(deps: PackagePageDeps, { project, modules, names }: Request): Promise<Answer> {
  if (!deps.browser) return notRead(WHY.noBrowser);
  if (packageDirFrom(project, 'vue') === undefined) return notRead(WHY.notInstalled('vue'));

  const reads = { starter: 'vue-facts', reader: 'factsOf', names };
  const build = (taken: string[]): Promise<BundleOutput> =>
    bundlePage(deps, project, reads, [...taken, 'vue']);

  const skipped: Left[] = [];
  let taken = modules;
  let bundle = await build(taken);
  for (let [error] = bundle.errors; error !== undefined; [error] = bundle.errors) {
    const left = await unbundled(build, referenceDir(project), taken, bundle.errors);
    // With no module to leave out, or none left, the failure is the whole package's.
    if (left.length === 0 || left.length === taken.length) {
      return notRead(WHY.bundle(firstLine(error.message)));
    }
    skipped.push(...left);
    taken = taken.filter((name) => !left.some((one) => one.name === name));
    bundle = await build(taken);
  }

  let answer = await runPage(deps.browser, project, bundle.js);
  if (answer.state === 'not-read' && answer.why !== WHY.late) {
    // A package may name a module for a build tool too, and one that throws ends the whole page.
    const { js } = await bundleStarts(deps, project, taken);
    const alone = await runPage(deps.browser, project, js);
    const thrown = (alone.state === 'read' && LeftSchema.safeParse(alone.value).data) || [];
    if (thrown.length > 0 && thrown.length < taken.length) {
      skipped.push(...thrown.map(({ name, why }) => ({ name, why: firstLine(why) })));
      taken = taken.filter((name) => !thrown.some((one) => one.name === name));
      bundle = await build(taken);
      answer = await runPage(deps.browser, project, bundle.js);
    }
  }
  if (answer.state === 'not-read') return answer;
  // The value comes from the package's code.
  const parsed = FactsSchema.safeParse(answer.value);
  if (!parsed.success) return notRead(WHY.noAnswer);
  const facts = { ...parsed.data, skipped: [...skipped, ...parsed.data.skipped] };
  return { state: 'read', facts };
}

/** What the package's modules offer, or why they could not be read. */
export async function packageFacts(deps: PackagePageDeps, request: Request): Promise<Answer> {
  try {
    return await run(deps, request);
  } catch (error) {
    return notRead(whyThrown(error));
  }
}
