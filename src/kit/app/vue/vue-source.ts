// What a Vue kit is compiled from, as its modules run: an installed package, or a folder of the
// project with `.vue` files.

import { isAbsolute, join, relative } from 'node:path';
import type { VueFacts, VueFolder, VueFolderFiles, VueWords } from '../../../compile/index.ts';
import { isNuxtUnprepared, KitvasError, readGlobalNames } from '../../../shared/index.ts';
import { type KitSource, PROJECT_PATH } from '../../domain/contract.ts';
import type { KitCompiler } from '../../ports/kit-compiler.ts';
import type { PackageFacts } from '../../ports/package-facts.ts';
import type { DescribedReport } from '../compile-described.ts';

export type CodeSource = Extract<KitSource, { type: 'code' }>;

export type VueSource = {
  /** A folder's is its path, with no version of its own. */
  source: { name: string; version: string };
  /** The source as a kit described from types names it. */
  from: DescribedReport['source'];
  /** The specifiers of its own sheets. */
  styles: string[];
  words: VueWords;
  facts: VueFacts;
  /** Only of a folder: what its kit's files are made of, and the kit files that hold their types. */
  folder?: Pick<VueFolderFiles, 'files' | 'given'> & { types: VueFolder['types'] };
};

type ReadDeps = { compiler: KitCompiler; packageFacts: PackageFacts };

export const refuse = (detail: string): KitvasError =>
  new KitvasError('KIT_SOURCE_INVALID', { detail });

export const NO_COMPONENT = 'no module of the package exports a component.';

const slashed = (path: string): string => path.replaceAll('\\', '/');

/** The way from the component files of the kit in `dir` to `target`, the project's root or a file. */
export const wayToProject = (dir: string, target: string): string =>
  slashed(relative(join(dir, 'components'), target));

/** What the modules offer. KIT_SOURCE_INVALID when they could not be run. */
async function factsOf(
  { packageFacts }: ReadDeps,
  request: Parameters<PackageFacts['read']>[0],
): Promise<VueFacts> {
  const answer = await packageFacts.read(request);
  if (answer.state === 'read') return answer.facts;
  throw refuse(`the modules of ${request.package} could not be read: ${answer.why}`);
}

async function readPackage(
  deps: ReadDeps,
  project: string,
  pkg: string,
): Promise<VueSource | undefined> {
  const found = deps.compiler.vue(project, pkg);
  if (found === undefined) return undefined;
  const { source, modules, styles, words } = found;
  const facts = await factsOf(deps, { project, package: pkg, modules });
  if (facts.components.length === 0) throw refuse(NO_COMPONENT);
  const { name, version } = source;
  return { source, from: { type: 'npm', package: name, version }, styles, words, facts };
}

const UNPREPARED =
  'Nuxt has not written yet what the names in its files stand for. Run `npx nuxt prepare` in the project once, then try again.';
const BAD_PATH = 'its path holds a space or another character a kit does not take';

async function readFolder(
  deps: ReadDeps,
  project: string,
  dir: string,
  root: string | undefined,
  path: string,
): Promise<VueSource | undefined> {
  const found = await deps.compiler.vueFolder(project, path, slashed(relative(project, dir)));
  if (found === undefined) return undefined;
  if (isNuxtUnprepared(project)) throw refuse(UNPREPARED);
  const components = found.components.filter((one) => PROJECT_PATH.test(one.path));
  const at = `${slashed(project)}/`;
  const names = Object.fromEntries(components.map((one) => [`${at}${one.path}`, one.name]));
  const read = await factsOf(deps, { project, package: path, modules: Object.keys(names), names });
  const facts: VueFacts = {
    // What a `.vue` file exports beside its component is its own code's, not the kit's.
    components: read.components.filter((one) => one.exported === 'default'),
    plugins: [],
    calls: [],
    skipped: [
      ...found.skipped,
      ...found.components
        .filter((one) => !components.includes(one))
        .map((one) => ({ name: one.path, why: BAD_PATH })),
      ...read.skipped.map(({ name, why }) => ({
        name: name.startsWith(at) ? name.slice(at.length) : name,
        why,
      })),
    ],
  };
  if (facts.components.length === 0) {
    const [first] = facts.skipped;
    const why = first === undefined ? '.' : `. ${first.name}: ${first.why}`;
    throw refuse(`no .vue file of "${path}" gives a component${why}`);
  }
  const up = wayToProject(dir, project);
  const given = [...readGlobalNames(project).components]
    // A file of the folder that is left out of the kit would break the kit's every page.
    .filter(([, { from }]) => !from.startsWith(`${at}${path}/`) || names[from] !== undefined)
    .map(([name, { from, exported }]) => {
      const way = isAbsolute(from) ? wayToProject(dir, from) : from;
      return [name, { from: way, exported }] as const;
    });
  return {
    source: { name: path, version: '0.0.0' },
    from: { type: 'repo', ...(root === undefined ? {} : { root }), path },
    styles: [],
    words: Object.fromEntries(components.map((one) => [one.name, one.words])),
    facts,
    folder: {
      files: components.map(({ name, path: file, asks, slots }) => ({
        name,
        path: file,
        asks,
        slots,
        from: `${up}/${file}`,
      })),
      given: new Map(given),
      types: found.types,
    },
  };
}

/**
 * The source of a `code` kit whose folder is `dir`, as its modules run; undefined for a package that
 * is not Vue's, a folder with no `.vue` file and one an agent writes the kit of. KIT_SOURCE_INVALID
 * when the modules could not be run or offer no component.
 */
export async function readVueSource(
  deps: ReadDeps,
  project: string,
  dir: string,
  { root, path, runs, package: pkg }: CodeSource,
): Promise<VueSource | undefined> {
  if (pkg !== undefined) return readPackage(deps, project, pkg);
  if (runs === undefined || path === undefined) return undefined;
  return readFolder(deps, project, dir, root, path);
}
