// Use case: `kit compile` of a kit of an installed Vue package. Its components are files of the kit
// that run the package's own code, one for each component the package offers, described from their
// types as a folder of the project is and their examples tried in the catalog. Vue itself then
// draws each example, and what it drew is that example's original.

import { join } from 'node:path';
import {
  type Described,
  type DescribedComponent,
  type DescribedExample,
  inWords,
  type VueFacts,
  type VueWords,
  vueFiles,
} from '../../compile/index.ts';
import { KitvasError } from '../../shared/index.ts';
import { fileOwner } from '../domain/compiled-entry.ts';
import { exampleKey, parseKit, parseKitResolve, parseKitSource } from '../domain/contract.ts';
import { GENERATED_ENTRY } from '../domain/generated-entry.ts';
import {
  joinedSheet,
  originalPath,
  originalsOf,
  PACKAGE_SHEET,
  parseReference,
  REFERENCE_FILE,
  statesPath,
} from '../domain/reference.ts';
import type { DrawExamples } from '../ports/draw.ts';
import type { KitFiles } from '../ports/kit-store.ts';
import type { PackageFacts } from '../ports/package-facts.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import type { ReadProjectRoot } from '../ports/project-root.ts';
import { type DescribedReport, openAfter, recordOf, writeDescribed } from './compile-described.ts';
import {
  assertNames,
  COMPILED_LINE,
  type CompileKitDeps,
  kitFolderOf,
  NO_BROWSER,
  namedRecord,
  type ReferenceReport,
  referenceReport,
} from './compile-kit.ts';
import { type TrialReport, trialKit } from './compile-trial.ts';
import { projectAppUses } from './project-calls.ts';

export type CompileVueDeps = CompileKitDeps & {
  packageFacts: PackageFacts;
  draw: DrawExamples;
  root: ReadProjectRoot;
  projectFiles(project: string): ProjectSetup;
};

/** An installed Vue package and what its modules offer when they run. */
export type VuePackage = {
  source: { name: string; version: string };
  /** The specifiers of its own sheets. */
  styles: string[];
  words: VueWords;
  facts: VueFacts;
};

export type VueReport = DescribedReport & { trial: TrialReport; reference: ReferenceReport };

/** The components the package's files give, by kit name, each with its plain defaults by prop. */
type Offered = ReadonlyMap<string, Record<string, string | number | boolean>>;

const refuse = (detail: string): KitvasError => new KitvasError('KIT_SOURCE_INVALID', { detail });

const NO_COMPONENT = 'no module of the package exports a component.';

/** A component of the kit: `components/<Name>.tsx`. */
const VIEW = /^components\/([^./]+)\.tsx$/;

/**
 * The installed package `pkg` as its modules run; undefined when it is no Vue package.
 * KIT_SOURCE_INVALID when the modules could not be run or offer no component.
 */
export async function readVuePackage(
  deps: Pick<CompileVueDeps, 'compiler' | 'packageFacts'>,
  project: string,
  pkg: string,
): Promise<VuePackage | undefined> {
  const found = deps.compiler.vue(project, pkg);
  if (found === undefined) return undefined;
  const { source, modules, styles, words } = found;
  const answer = await deps.packageFacts.read({ project, package: pkg, modules });
  if (answer.state === 'not-read') {
    throw refuse(`the modules of ${pkg} could not be read: ${answer.why}`);
  }
  if (answer.facts.components.length === 0) throw refuse(NO_COMPONENT);
  return { source, styles, words, facts: answer.facts };
}

/** Each component file with the component its first line names. */
function offeredBy(files: { path: string; text: string }[], facts: VueFacts): Offered {
  return new Map(
    files.flatMap(({ path, text }) => {
      const name = VIEW.exec(path)?.[1];
      if (name === undefined) return [];
      const of = facts.components.find((one) =>
        text.startsWith(`${COMPILED_LINE} \`${one.name}\` of `),
      );
      return [[name, of?.defaults ?? {}] as const];
    }),
  );
}

/**
 * The functions of the package that have a file, as helpers of the kit. A hook is one by its name; a
 * plain function the types tell from no other.
 */
function functionsOf(
  files: { path: string; text: string }[],
  { facts, words }: VuePackage,
): Described['helpers'] {
  return facts.calls
    .filter(
      ({ exported: name, kind }) =>
        kind === 'function' &&
        files.some(
          ({ path, text }) =>
            path === `components/${name}.ts` && text.startsWith(`${COMPILED_LINE} \`${name}\` of `),
        ),
    )
    .map(({ exported: name }) => ({
      name,
      import: { from: `components/${name}`, name },
      kind: 'function',
      description: words[name]?.description || inWords(name),
    }));
}

/**
 * Writes the component files of the package into the kit, but none a person or an agent wrote (one
 * without the compiled line), and removes, in a whole compile, each compiled one the package no
 * longer gives. Answers the names removed.
 */
function writeFiles(
  { kits, kitWriter }: CompileKitDeps,
  id: string,
  given: { path: string; text: string }[],
  whole: boolean,
): Set<string> {
  for (const { path, text } of given) {
    const current = kitWriter.readText(id, path);
    if (current === text || current?.startsWith(COMPILED_LINE) === false) continue;
    kitWriter.writeText(id, path, text);
  }
  const gone = new Set<string>();
  if (!whole) return gone;
  const paths = new Set(given.map((file) => file.path));
  for (const [path, text] of Object.entries(kits.readTree?.(id, 'components') ?? {})) {
    if (paths.has(path) || !text.startsWith(COMPILED_LINE)) continue;
    kitWriter.remove(id, path);
    gone.add(fileOwner(path) ?? '');
  }
  return gone;
}

/**
 * `one` with each required prop its examples write as a sample written as its default: a package's
 * types may require what its code has a default for. An empty, zero or off default leaves the
 * sample, which shows no less.
 */
function withDefaultsWritten(one: DescribedComponent): DescribedComponent {
  const written = (code: string): string =>
    one.props.reduce((text, { name, required, default: value }) => {
      if (!required || !value) return text;
      const attribute = new RegExp(` ${name}=(?:"[^"]*"|\\{[^{}]*\\})`);
      const own = typeof value === 'string' ? `"${value}"` : `{${value}}`;
      return text.replace(attribute, () => ` ${name}=${own}`);
    }, code);
  const example = (each: DescribedExample | null): DescribedExample | null =>
    each && { ...each, code: written(each.code) };
  return {
    ...one,
    example: example(one.example),
    opening: one.opening && written(one.opening),
    alone: example(one.alone),
    bare: example(one.bare),
    full: example(one.full),
    fullOpening: one.fullOpening && written(one.fullOpening),
    last: one.last.map((each) => ({ ...each, code: written(each.code) })),
  };
}

/**
 * `one` with the words its package's documentation has where its types say nothing of the component
 * or of a prop.
 */
function described(
  one: DescribedComponent,
  words: VueWords[string] | undefined,
): DescribedComponent {
  if (words === undefined) return one;
  const { description, props } = words;
  const untold = one.open.includes('description') && description !== '';
  return {
    ...one,
    ...(untold ? { description, open: one.open.filter((path) => path !== 'description') } : {}),
    props: one.props.map((prop) => {
      const said = prop.description ?? props[prop.name];
      return said === undefined ? prop : { ...prop, description: said };
    }),
  };
}

/**
 * The description of the kit's component files as the package's own: imports from the kit, a
 * prop's plain default from the package when the types name none, in the examples too where the
 * types require the prop, the package's `functions` among the helpers, and no provider, as what an
 * application gives the package stands in the files.
 */
function asPackage(
  read: Described,
  { source, facts, words }: VuePackage,
  styles: string[],
  offered: Offered,
  functions: Described['helpers'],
  kitFolder: string,
): Described {
  const inKit = <T extends { from: string }>(one: T): T => ({
    ...one,
    from: one.from.startsWith(`${kitFolder}/`) ? one.from.slice(kitFolder.length + 1) : one.from,
  });
  return {
    ...read,
    source: { type: 'npm', package: source.name, version: source.version },
    components: read.components
      .filter((one) => offered.has(one.name))
      .map((one) => ({
        ...one,
        import: inKit(one.import),
        props: one.props.map((prop) => {
          const value = offered.get(one.name)?.[prop.name];
          const fits = prop.values === undefined || prop.values.includes(String(value));
          return prop.default === undefined && value !== undefined && fits
            ? { ...prop, default: value }
            : prop;
        }),
      }))
      .map(withDefaultsWritten)
      .map((one) => described(one, words[one.name])),
    helpers: [...read.helpers.map((one) => ({ ...one, import: inKit(one.import) })), ...functions],
    styles,
    skipped: [
      ...read.skipped.filter((one) => !functions.some(({ name }) => name === one.name)),
      ...facts.skipped,
    ],
    providers: [],
  };
}

/**
 * Has Vue draw the examples kit.json holds of the components `taking`, but of one whose file a
 * person wrote, and writes each original with its states, the record, the package's sheet and
 * kit.json with them; an original no longer given leaves. A component that does not take part keeps
 * its own.
 */
async function writeOriginals(
  deps: CompileKitDeps,
  { dir, kitJson }: KitFiles,
  id: string,
  at: { project: string; kitFolder: string },
  { name, version }: VuePackage['source'],
  taking: { has(name: string): boolean },
  whole: boolean,
): Promise<ReferenceReport> {
  const { kitWriter, compiler, reference } = deps;
  const read = (path: string): string | undefined => kitWriter.readText(id, path);
  const kit = parseKit(kitJson, id);
  const compiled = new Set(
    kit.components
      .map((one) => one.name)
      .filter((one) => taking.has(one) && read(`components/${one}.tsx`)?.startsWith(COMPILED_LINE)),
  );
  const { imports, files: sheets } = kit.runtime.styles;
  // The page of an original has every sheet the kit's own page has.
  const styles = [
    ...new Set([
      ...imports.map((one) => compiler.sheetFile(at.project, one)),
      ...sheets.map((sheet) => `${at.kitFolder}/${sheet}`),
    ]),
  ];
  const examples = kit.components
    .filter((one) => compiled.has(one.name))
    .flatMap((one) =>
      one.examples.map((each, index) => ({
        key: exampleKey(one.name, index),
        code: each.code,
        imports: each.imports,
      })),
    );
  const run =
    (await reference?.run({
      technology: 'vue',
      project: at.project,
      package: name,
      styles,
      kit: join(dir, GENERATED_ENTRY),
      examples,
    })) ?? NO_BROWSER;

  const source = { package: name, version };
  const kitRecord = parseReference(read(REFERENCE_FILE));
  const found = originalsOf(
    source,
    examples.map(({ key, code }) => ({ key, markup: code, frame: ['', ''] })),
    run,
    { record: kitRecord, read },
  );
  const next = {
    ...kit,
    source: { ...kit.source, styles },
    components: kit.components.map((one) => ({
      ...one,
      ...(compiled.has(one.name)
        ? { project: { package: name, name: one.name, styles: [], scoped: false } }
        : {}),
      examples: !taking.has(one.name)
        ? one.examples
        : one.examples.map((each, index) => {
            const key = exampleKey(one.name, index);
            return { ...each, original: found.drawn.has(key) ? originalPath(key) : undefined };
          }),
    })),
  };
  // The contract refuses before a file of the run is written.
  parseKit(next, id);

  const files = new Map([['kit.json', `${JSON.stringify(next, null, 2)}\n`]]);
  for (const [key, html] of found.drawn) files.set(originalPath(key), `${html}\n`);
  for (const [key, text] of found.walked) files.set(statesPath(key), text);
  const { components } = kit;
  const joined = joinedSheet(whole ? '' : (read(PACKAGE_SHEET) ?? ''), found);
  const record = namedRecord({ source, components }, taking, joined.record, kitRecord);
  const leaving = new Set<string>();
  if (record === undefined) {
    leaving.add(REFERENCE_FILE).add(PACKAGE_SHEET);
  } else {
    files.set(REFERENCE_FILE, `${JSON.stringify(record, null, 2)}\n`);
    files.set(PACKAGE_SHEET, joined.sheet);
  }
  const entries = new Set(components.map((one) => one.name));
  for (const path of Object.keys(deps.kits.readTree?.(id, 'originals') ?? {})) {
    const owner = fileOwner(path);
    if (owner === undefined || path === PACKAGE_SHEET || files.has(path)) continue;
    if (taking.has(owner) || !entries.has(owner)) leaving.add(path);
  }
  for (const path of leaving) if (read(path) !== undefined) kitWriter.remove(id, path);
  for (const [path, text] of files) if (read(path) !== text) kitWriter.writeText(id, path, text);
  return referenceReport(run, found.record);
}

/**
 * Compiles the installed Vue package of kit `id`: its component files, kit.json with what their
 * types say and the examples that draw, and Vue's own drawing of each example. Undefined for a kit
 * of another source and for a package that is not Vue's. With `names` only the named components'
 * families are described, tried and drawn. `given` is the package when the caller read it already.
 * KIT_NOT_FOUND, KIT_COMPONENT_NOT_FOUND and KIT_SOURCE_INVALID for a package that could not be
 * read, before anything is written.
 */
export async function compileVueKit(
  deps: CompileVueDeps,
  id: string,
  names: string[] | undefined,
  given?: VuePackage,
): Promise<VueReport | undefined> {
  const read = (): KitFiles => {
    const files = deps.kits.read(id);
    if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
    return files;
  };
  const files = read();
  const source = parseKitSource(files.kitJson, id);
  const { project, workspace } = files;
  if (project === undefined || workspace === undefined) return undefined;
  if (source.type !== 'code' || source.package === undefined) return undefined;
  const pkg = given ?? (await readVuePackage(deps, project, source.package));
  if (pkg === undefined) return undefined;

  const { name, version } = pkg.source;
  const uses = projectAppUses(deps.projectFiles(project), project, name);
  const own = vueFiles(pkg.source, pkg.facts, uses, pkg.words);
  const offered = offeredBy(own, pkg.facts);
  const all = [...offered.keys()].map((one) => ({ name: one }));
  if (names !== undefined) assertNames(all, id, names);
  const whole = names === undefined;
  const gone = writeFiles(deps, id, own, whole);
  const { components } = recordOf(files.kitJson);
  const persons = new Set(
    (Array.isArray(components) ? components : [])
      .map((one) => String(recordOf(one).name))
      .filter((one) => !offered.has(one) && !gone.has(one)),
  );

  const kitFolder = kitFolderOf(files, project);
  const types = await deps.compiler.describe(
    project,
    { type: 'repo', path: `${kitFolder}/components` },
    parseKitResolve(files.kitJson),
    [],
    workspace,
  );
  if (types === undefined) throw refuse(NO_COMPONENT);
  // A whole sheet of the package the project's own application imports stands for them all; the
  // same file may be imported under another path.
  const root = whole ? await deps.root(project, workspace, 'vue') : undefined;
  const fileOf = (sheet: string): string => deps.compiler.sheetFile(project, sheet);
  const imported = root?.styles.some((one) => pkg.styles.map(fileOf).includes(fileOf(one)));
  const written = await writeDescribed(
    { ...deps, root: () => Promise.resolve(root) },
    { ...files, project, workspace },
    { type: 'npm', package: name, version },
    asPackage(types, pkg, imported ? [] : pkg.styles, offered, functionsOf(own, pkg), kitFolder),
    names,
    persons,
  );
  const trial = await trialKit(deps, workspace, id, written.described, written.named);
  const reference = await writeOriginals(
    deps,
    read(),
    id,
    { project, kitFolder },
    pkg.source,
    written.named?.taking ?? offered,
    whole,
  );
  const open = openAfter(written.report.open, trial.categorised);
  return { ...written.report, open, trial, reference };
}
