// Use case: `kit compile` of a kit of an installed Vue package or of a project's folder of `.vue`
// files. Its components are files of the kit that run that code, one for each component it offers,
// described from their types as a folder of the project is and their examples tried in the catalog.
// Vue itself then draws each example, and what it drew is that example's original.

import { join } from 'node:path';
import {
  type Described,
  type DescribedComponent,
  type DescribedExample,
  inWords,
  type VueFacts,
  type VueWords,
  vueFiles,
} from '../../../compile/index.ts';
import { KitvasError, pathTargets, readProjectResolve } from '../../../shared/index.ts';
import { fileOwner } from '../../domain/compiled-entry.ts';
import {
  exampleKey,
  kitRoot,
  parseKit,
  parseKitResolve,
  parseKitSource,
} from '../../domain/contract.ts';
import { GENERATED_ENTRY } from '../../domain/generated-entry.ts';
import {
  joinedSheet,
  originalPath,
  originalsOf,
  PACKAGE_SHEET,
  parseReference,
  REFERENCE_FILE,
  statesPath,
} from '../../domain/reference.ts';
import type { DrawExamples } from '../../ports/draw.ts';
import type { KitFiles } from '../../ports/kit-store.ts';
import type { PackageFacts } from '../../ports/package-facts.ts';
import type { ProjectSetup } from '../../ports/project-files.ts';
import type { ReadProjectRoot } from '../../ports/project-root.ts';
import { type DescribedReport, openAfter, recordOf, writeDescribed } from '../compile-described.ts';
import {
  assertNames,
  COMPILED_LINE,
  type CompileKitDeps,
  kitFolderOf,
  NO_BROWSER,
  namedRecord,
  type ReferenceReport,
  referenceReport,
} from '../compile-kit.ts';
import { trialKit } from '../compile-trial.ts';
import { folderApplication, projectAppUses } from '../project-calls.ts';
import type { TrialReport } from '../trial-report.ts';
import { NO_COMPONENT, readVueSource, refuse, type VueSource, wayToProject } from './vue-source.ts';

export type CompileVueDeps = CompileKitDeps & {
  packageFacts: PackageFacts;
  draw: DrawExamples;
  root: ReadProjectRoot;
  projectFiles(project: string): ProjectSetup;
};

export type VueReport = DescribedReport & { trial: TrialReport; reference: ReferenceReport };

/** The components the package's files give, by kit name, each with its plain defaults by prop. */
type Offered = ReadonlyMap<string, Record<string, string | number | boolean>>;

/** A component of the kit: `components/<Name>.tsx`. */
const VIEW = /^components\/([^./]+)\.tsx$/;

/** The kit files that hold the types of a folder's `.vue` files: always written by kitvas. */
const TYPES = 'generated/vue';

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
  { facts, words }: VueSource,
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
 * Writes the component files of the package, and a folder's types, into the kit, but none a person
 * or an agent wrote (one without the compiled line), and removes, in a whole compile, each file of
 * kitvas's own that is no longer given. Answers the names removed.
 */
function writeFiles(
  { kits, kitWriter }: CompileKitDeps,
  id: string,
  given: { path: string; text: string }[],
  whole: boolean,
): Set<string> {
  const isOwn = (path: string, text: string): boolean =>
    path.startsWith(`${TYPES}/`) || text.startsWith(COMPILED_LINE);
  for (const { path, text } of given) {
    const current = kitWriter.readText(id, path);
    if (current === text || (current !== undefined && !isOwn(path, current))) continue;
    kitWriter.writeText(id, path, text);
  }
  const gone = new Set<string>();
  if (!whole) return gone;
  const paths = new Set(given.map((file) => file.path));
  const held = { ...kits.readTree?.(id, 'components'), ...kits.readTree?.(id, TYPES) };
  for (const [path, text] of Object.entries(held)) {
    if (paths.has(path) || !isOwn(path, text)) continue;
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
  { from, facts, words }: VueSource,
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
    source: from,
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
  { source: { name, version }, facts, folder }: VueSource,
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
  const { imports, files: sheets, tailwind } = kit.runtime.styles;
  // The page of an original has every sheet the kit's own page has, in its order.
  const kitSheets = sheets.map((sheet) => `${at.kitFolder}/${sheet}`);
  const styles = [
    ...new Set([
      ...(tailwind === undefined ? [] : [tailwind.entry]),
      ...imports.map((one) => compiler.sheetFile(at.project, one)),
      ...kitSheets,
    ]),
  ];
  // A path of kit.json never leaves the project: `kit verify` adds the sheets of a kit outside it.
  const named =
    kitRoot(kitJson) === undefined ? styles : styles.filter((one) => !kitSheets.includes(one));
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
  const placeOf = (component: string): { package: string } | { files: string[] } => {
    const file = folder?.files.find((one) => one.name === component);
    return file === undefined ? { package: name } : { files: [file.path] };
  };
  const next = {
    ...kit,
    source: {
      ...kit.source,
      styles: named,
      ...(facts.shell && { shell: { ...facts.shell, wrappers: [] } }),
    },
    components: kit.components.map((one) => ({
      ...one,
      ...(compiled.has(one.name)
        ? { project: { ...placeOf(one.name), name: one.name, styles: [], scoped: false } }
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
 * Compiles the installed Vue package, or the folder of `.vue` files, of kit `id`: its component
 * files, kit.json with what their types say and the examples that draw, and Vue's own drawing of
 * each example. Undefined for a kit of another source and for a package that is not Vue's. With
 * `names` only the named components' families are described, tried and drawn. `given` is the source
 * when the caller read it already. KIT_NOT_FOUND, KIT_COMPONENT_NOT_FOUND and KIT_SOURCE_INVALID for
 * a source that could not be read, before anything is written.
 */
export async function compileVueKit(
  deps: CompileVueDeps,
  id: string,
  names: string[] | undefined,
  given?: VueSource,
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
  if (source.type !== 'code') return undefined;
  const pkg = given ?? (await readVueSource(deps, project, files.dir, source));
  if (pkg === undefined) {
    if (source.runs === undefined) return undefined;
    throw refuse(`"${source.path}" holds no .vue file any more.`);
  }

  const { folder } = pkg;
  const disk = deps.projectFiles(project);
  const up = wayToProject(files.dir, project);
  const aliased = (specifier: string): string[] =>
    pathTargets(readProjectResolve(project, parseKitResolve(files.kitJson)).paths, specifier).map(
      (target) => wayToProject(files.dir, target),
    );
  const { uses, sheets } = folder
    ? folderApplication(disk, up, aliased)
    : { uses: projectAppUses(disk, up, pkg.source.name), sheets: undefined };
  const own = vueFiles(pkg.source, pkg.facts, uses, pkg.words, folder && { ...folder, sheets });
  const offered = offeredBy(own, pkg.facts);
  const all = [...offered.keys()].map((one) => ({ name: one }));
  if (names !== undefined) assertNames(all, id, names);
  const whole = names === undefined;
  const gone = writeFiles(deps, id, [...own, ...(folder?.types ?? [])], whole);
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
    pkg.from,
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
    pkg,
    written.named?.taking ?? offered,
    whole,
  );
  const open = openAfter(written.report.open, trial.categorised);
  return { ...written.report, open, trial, reference };
}
