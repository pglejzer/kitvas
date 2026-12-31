import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import type {
  Described,
  DescribedComponent,
  DescribedProvider,
} from '../../../src/compile/index.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import {
  compileDescribedKit,
  type RuntimeExports,
} from '../../../src/kit/app/compile-described.ts';
import { describedEntry } from '../../../src/kit/domain/described/entry.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import type { ReadProjectRoot, RootFacts } from '../../../src/kit/ports/project-root.ts';
import type { ExportsInput } from '../../../src/render/ports/bundler.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { type Json, writeProjectKit, writeText } from '../helpers/project-kit.ts';
import {
  asJson,
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitText,
  packageKitJson,
  packageProject,
  readKit,
} from './fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

const part = (name: string, extra: Partial<DescribedComponent> = {}): DescribedComponent => ({
  name,
  import: { from: PACKAGE_NAME, name },
  description: `${name} of the test package.`,
  deprecated: false,
  host: { tags: [], role: null },
  controls: [],
  props: [{ name: 'tone', type: 'enum', values: ['solid', 'plain'], default: 'solid' }],
  pairs: [],
  parts: [],
  styling: [],
  example: null,
  opening: null,
  alone: null,
  bare: null,
  full: null,
  fullOpening: null,
  last: [],
  open: [],
  ...extra,
});

const BUTTON = part('Button', {
  host: { tags: ['button'], role: null },
  example: { title: 'Default', code: '<Button>Save</Button>', imports: ['Button'] },
});
const BADGE = part('Badge', { open: ['example'] });

const described = (extra: Partial<Described> = {}): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' },
  components: [BUTTON, BADGE],
  helpers: [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      kind: 'hook',
      description: 'The theme.',
    },
  ],
  styleProps: ['margin'],
  styles: [`${PACKAGE_NAME}/styles.css`],
  unset: 0,
  skipped: [{ name: 'formatPrice', why: 'a function that is no hook' }],
  missing: [],
  providers: [],
  ...extra,
});

/** A compiler whose `describe` answers `answers` in turn, the last again, and records its calls. */
function describing(...answers: (Described | undefined)[]) {
  const calls: { project: string; source: unknown; resolve: unknown }[] = [];
  const compiler: KitCompiler & { calls: typeof calls } = {
    ...fakeCompiler(),
    calls,
    describe(project, source, resolve) {
      calls.push({ project, source, resolve });
      return Promise.resolve(answers[Math.min(calls.length, answers.length) - 1]);
    },
  };
  return compiler;
}

/** A bundler whose run exports `names`, recording what it was asked. */
function exporting(names: string[]) {
  const asked: ExportsInput[] = [];
  return {
    asked,
    exportNames(input: ExportsInput) {
      asked.push(input);
      return Promise.resolve({ names, errors: [] });
    },
  };
}

/** A project with no root file. */
const noRoot: ReadProjectRoot = () => Promise.resolve(undefined);

/**
 * The use case's deps; by default the run exports every component of `described()` and the
 * project has no root file.
 */
const deps = (
  project: string,
  compiler: KitCompiler,
  bundler: RuntimeExports = exporting(['Badge', 'Button', 'useTheme']),
  root: ReadProjectRoot = noRoot,
) => ({ ...compileDeps(project, compiler), projectFiles: createProjectFiles, bundler, root });

/** The report of a compile; undefined for a kit of another source. */
const reportOf = async (...args: Parameters<typeof compileDescribedKit>) =>
  (await compileDescribedKit(...args))?.report;

/** A root reader that answers `facts` and records the projects it was asked about. */
function rooted(facts: RootFacts | undefined) {
  const asked: string[] = [];
  const root: ReadProjectRoot = (project) => {
    asked.push(project);
    return Promise.resolve(facts);
  };
  return { asked, root };
}

/** What the report says of a compile that took nothing from a root. */
const NO_ROOT = { file: null, providers: [], imports: [], tailwind: null, open: [] };

const npmSource = { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' };

const LEARNER = part('Extra');

/** A project with an npm kit holding `components`, `imports` and `providers`. */
const npmProject = (
  components: DescribedComponent[] = [],
  imports: string[] = [],
  providers: Json[] = [],
): string =>
  packageProject(
    packageKitJson({
      source: npmSource,
      components: components.map((one) => asJson(describedEntry(one))),
      runtime: {
        packages: [
          { name: PACKAGE_NAME, version: '1.0.0' },
          { name: 'react', version: '19.3.1' },
        ],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports },
        providers,
        clientOnly: false,
      },
    }),
  );

type RawRuntime = {
  packages: unknown;
  providers: unknown;
  styles: { imports: unknown; tailwind?: unknown };
};

/** The runtime of the kit's kit.json, as written. */
const runtimeOf = (project: string): RawRuntime =>
  (JSON.parse(kitText(project, 'kit.json')) as { runtime: RawRuntime }).runtime;

test('an npm kit gets the described components, helpers, style props and version', async () => {
  const project = npmProject();
  const compiler = describing(described());
  const report = await reportOf(deps(project, compiler), KIT_ID, undefined);

  assert.deepEqual(
    compiler.calls.map((call) => [call.project, call.source]),
    [[project, { type: 'npm', package: PACKAGE_NAME }]],
  );
  assert.deepEqual(report, {
    source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' },
    components: 2,
    open: [{ name: 'Badge', open: ['example'] }],
    helpers: 1,
    styleProps: 1,
    unstyled: false,
    unset: 0,
    skipped: [{ name: 'formatPrice', why: 'a function that is no hook' }],
    removed: [],
    missing: [],
    root: NO_ROOT,
  });

  const raw = JSON.parse(kitText(project, 'kit.json')) as Record<string, unknown>;
  assert.deepEqual(
    raw.components,
    [BUTTON, BADGE].map((one) => asJson(describedEntry(one))),
  );
  assert.deepEqual(raw.helpers, [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      kind: 'hook',
      description: 'The theme.',
    },
  ]);
  assert.deepEqual(raw.styleProps, ['margin']);
  assert.deepEqual(raw.source, { ...npmSource, version: '2.0.0' });
  assert.equal(raw.id, KIT_ID);
  assert.ok(kitText(project, 'generated/kit.ts').includes('Button'));
});

test('an example that calls a hook is written with the call as its first line', async () => {
  const example = {
    title: 'Default',
    code: '<Skin value={useTheme()}>Skin</Skin>',
    imports: ['Skin', 'useTheme'],
  };
  const project = npmProject();
  const compiler = describing(described({ components: [part('Skin', { example })] }));
  await reportOf(deps(project, compiler, exporting(['Skin', 'useTheme'])), KIT_ID, undefined);
  const code = 'const theme = useTheme();\n<Skin value={theme}>Skin</Skin>';
  const { components } = JSON.parse(kitText(project, 'kit.json')) as { components: unknown[] };
  assert.deepEqual(components, [
    asJson(describedEntry(part('Skin', { example: { ...example, code } }))),
  ]);
});

test('each helper is written with its own kind, and the entry exports each', async () => {
  const project = npmProject();
  const helpers: Described['helpers'] = [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      kind: 'hook',
      description: 'The theme.',
    },
    {
      name: 'makeList',
      import: { from: PACKAGE_NAME, name: 'makeList' },
      kind: 'function',
      description: 'Makes a list.',
    },
  ];
  await reportOf(deps(project, describing(described({ helpers }))), KIT_ID, undefined);
  const raw = JSON.parse(kitText(project, 'kit.json')) as Record<string, unknown>;
  assert.deepEqual(raw.helpers, helpers);
  const entry = kitText(project, 'generated/kit.ts');
  for (const name of ['useTheme', 'makeList']) assert.ok(entry.includes(name), name);
});

test('a component the types export and the run does not is skipped before the kit is written', async () => {
  const project = npmProject();
  const bundler = exporting(['Badge', 'Button', 'useTheme']);
  const compiled = await compileDescribedKit(
    deps(
      project,
      describing(described({ components: [BUTTON, BADGE, part('GhostRoot')] })),
      bundler,
    ),
    KIT_ID,
    undefined,
  );
  const report = compiled?.report;
  // The description the trial goes on with is the one written: without the skipped component.
  assert.deepEqual(
    compiled?.described.components.map((one) => one.name),
    ['Button', 'Badge'],
  );
  assert.deepEqual(
    bundler.asked.map((input) => [input.workingDir, input.modules]),
    [[project, [PACKAGE_NAME]]],
  );
  assert.equal(report?.components, 2);
  assert.deepEqual(report?.skipped, [
    { name: 'formatPrice', why: 'a function that is no hook' },
    { name: 'GhostRoot', why: 'not exported at run time' },
  ]);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Badge'],
  );
  assert.ok(!kitText(project, 'generated/kit.ts').includes('GhostRoot'));
});

test('a run that cannot be read skips nothing', async () => {
  const project = npmProject();
  const bundler: RuntimeExports = {
    exportNames: () => Promise.resolve({ names: [], errors: [{ text: 'no such module' }] }),
  };
  const report = await reportOf(deps(project, describing(described()), bundler), KIT_ID, undefined);
  assert.equal(report?.components, 2);
  assert.deepEqual(report?.skipped, [{ name: 'formatPrice', why: 'a function that is no hook' }]);
});

test('compiling twice gives the same kit.json and the same generated entry', async () => {
  const project = npmProject();
  const compiler = describing(described());
  await compileDescribedKit(deps(project, compiler), KIT_ID, undefined);
  const first = [kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')];
  await compileDescribedKit(deps(project, compiler), KIT_ID, undefined);
  assert.deepEqual([kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')], first);
});

test('a component the source no longer holds is removed and listed in its old order', async () => {
  const project = npmProject([LEARNER, BUTTON, part('Gone')]);
  const report = await reportOf(deps(project, describing(described())), KIT_ID, undefined);
  assert.deepEqual(report?.removed, ['Extra', 'Gone']);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Badge'],
  );
});

test("the package's style sheet is imported only when the kit's list is empty", async () => {
  const empty = npmProject();
  await compileDescribedKit(deps(empty, describing(described())), KIT_ID, undefined);
  const filled = npmProject([], ['src/own.css']);
  await compileDescribedKit(deps(filled, describing(described())), KIT_ID, undefined);
  assert.deepEqual(runtimeOf(empty).styles.imports, [`${PACKAGE_NAME}/styles.css`]);
  assert.deepEqual(runtimeOf(filled).styles.imports, ['src/own.css']);
});

/** A root that wraps the application in the package's provider and imports its sheet. */
const ROOT: RootFacts = {
  file: 'src/main.tsx',
  elements: [
    {
      name: 'PaintProvider',
      from: PACKAGE_NAME,
      props: [
        { name: 'mode', value: { text: 'dark' } },
        { name: 'palette', value: { from: 'src/theme', name: 'palette' } },
        { name: 'onChange', value: { open: true } },
      ],
    },
  ],
  styles: [`${PACKAGE_NAME}/styles.css`, 'src/index.css'],
};

test("a kit with no providers or style imports takes the root's, named in the report", async () => {
  const project = npmProject();
  const { asked, root } = rooted(ROOT);
  const report = await reportOf(
    deps(project, describing(described()), undefined, root),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(asked, [project]);
  assert.deepEqual(runtimeOf(project).providers, [
    {
      import: { from: PACKAGE_NAME, name: 'PaintProvider' },
      props: { mode: 'dark' },
      bindings: { palette: { from: 'src/theme', name: 'palette' } },
    },
  ]);
  // The root's sheet and the package's are one; the project's own sheet is no import.
  assert.deepEqual(runtimeOf(project).styles.imports, [`${PACKAGE_NAME}/styles.css`]);
  assert.deepEqual(report?.root, {
    file: 'src/main.tsx',
    providers: ['PaintProvider'],
    imports: [`${PACKAGE_NAME}/styles.css`],
    tailwind: null,
    open: ['PaintProvider.onChange'],
  });
});

test("the kit's own providers and style imports stay, whatever the root holds", async () => {
  const own = { import: { from: PACKAGE_NAME, name: 'ToneProvider' }, props: {}, bindings: {} };
  const project = npmProject([], ['src/own.css'], [own]);
  const report = await reportOf(
    deps(project, describing(described()), undefined, rooted(ROOT).root),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).providers, [own]);
  assert.deepEqual(runtimeOf(project).styles.imports, ['src/own.css']);
  assert.deepEqual(report?.root, { ...NO_ROOT, file: 'src/main.tsx' });
});

/** A provider the compiler offers as a candidate, and so the trial may have picked. */
const CANDIDATE: DescribedProvider = {
  import: { from: PACKAGE_NAME, name: 'CandidateProvider' },
  props: { mode: 'light' },
  bindings: { palette: { from: 'src/theme', name: 'palette' } },
};

test('a provider the compiler offers, as it offers it, is the trial pick and is judged again', async () => {
  const project = npmProject([], [], [CANDIDATE]);
  await compileDescribedKit(
    deps(project, describing(described({ providers: [CANDIDATE] }))),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).providers, []);
});

test("a provider the trial picked gives way to the root's", async () => {
  const project = npmProject([], [], [CANDIDATE]);
  await compileDescribedKit(
    deps(project, describing(described({ providers: [CANDIDATE] })), undefined, rooted(ROOT).root),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).providers, [
    {
      import: { from: PACKAGE_NAME, name: 'PaintProvider' },
      props: { mode: 'dark' },
      bindings: { palette: { from: 'src/theme', name: 'palette' } },
    },
  ]);
});

const LOOK: DescribedProvider = {
  import: { from: 'react', name: 'LookProvider' },
  props: {},
  bindings: {},
};
/** The root with a provider of another package of the project around the source's own. */
const LOOK_ROOT: RootFacts = {
  ...ROOT,
  elements: [{ name: 'LookProvider', from: 'react', props: [] }, ...ROOT.elements],
};
const compiledIn = async (project: string, facts: RootFacts) =>
  compileDescribedKit(
    deps(project, describing(described()), undefined, rooted(facts).root),
    KIT_ID,
    undefined,
  );

test("a root's provider of another package goes to the trial, and one it picked is judged again", async () => {
  const project = npmProject();
  const first = await compiledIn(project, LOOK_ROOT);
  const own = runtimeOf(project).providers;
  assert.deepEqual(
    first?.around.map((one) => one.provider.import.name),
    ['LookProvider', 'PaintProvider'],
  );
  assert.deepEqual(own, [first?.around[1]?.provider]);

  const picked = npmProject([], [], [LOOK, ...(own as Json[])]);
  const again = await compiledIn(picked, LOOK_ROOT);
  assert.deepEqual(runtimeOf(picked).providers, own);
  assert.deepEqual(again?.around, first?.around);
});

test("beside a provider the root does not hold, every one of the kit's stays and none is tried", async () => {
  const tone = { import: { from: PACKAGE_NAME, name: 'ToneProvider' }, props: {}, bindings: {} };
  const project = npmProject([], [], [LOOK, tone]);
  const written = await compiledIn(project, LOOK_ROOT);
  assert.deepEqual(runtimeOf(project).providers, [LOOK, tone]);
  assert.deepEqual(written?.around, []);
});

test('a candidate a person changed stays', async () => {
  const changed = {
    ...CANDIDATE,
    themes: { dark: { props: { mode: 'dark' }, bindings: {} } },
  };
  const project = npmProject([], [], [changed]);
  await compileDescribedKit(
    deps(project, describing(described({ providers: [CANDIDATE] }))),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).providers, [changed]);
});

/** A project with a repo kit, styled with the project's Tailwind, and these style files of its own. */
function repoProject(files: Record<string, string>, styles: Json = {}): string {
  const project = packageProject(
    packageKitJson({
      source: { type: 'repo', path: 'src/ds' },
      components: [],
      runtime: {
        packages: [{ name: 'react', version: '19.3.1' }],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports: [], ...styles },
        providers: [],
        clientOnly: false,
      },
    }),
  );
  for (const [path, text] of Object.entries(files)) {
    writeText(join(project, ...path.split('/')), text);
  }
  return project;
}

const repoDescribed = () => described({ source: { type: 'repo', path: 'src/ds' } });

test('no root: the one style file under src/ that Tailwind builds is the entry', async () => {
  const project = repoProject({
    'src/index.css': '@import "tailwindcss";\n',
    'src/base.css': 'body { margin: 0; }\n',
  });
  const report = await reportOf(
    deps(project, describing(repoDescribed()), exporting([])),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).styles.tailwind, { entry: 'src/index.css' });
  assert.deepEqual(report?.root, { ...NO_ROOT, tailwind: 'src/index.css' });
});

test('no root and two style files Tailwind builds: no entry, named open', async () => {
  const project = repoProject({
    'src/index.css': '@import "tailwindcss";\n',
    'src/admin/admin.css': '@tailwind base;\n@tailwind utilities;\n',
  });
  const report = await reportOf(
    deps(project, describing(repoDescribed()), exporting([])),
    KIT_ID,
    undefined,
  );
  assert.equal(runtimeOf(project).styles.tailwind, undefined);
  assert.deepEqual(report?.root, { ...NO_ROOT, open: ['styles.tailwind.entry'] });
});

test("the kit's own Tailwind entry stays", async () => {
  const project = repoProject(
    { 'src/index.css': '@import "tailwindcss";\n' },
    { tailwind: { entry: 'src/own.css' } },
  );
  const report = await reportOf(
    deps(project, describing(repoDescribed()), exporting([])),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).styles.tailwind, { entry: 'src/own.css' });
  assert.deepEqual(report?.root, NO_ROOT);
});

/** An npm kit whose package depends on Tailwind, with these style files of the project. */
function tailwindPackageProject(files: Record<string, string>): string {
  const project = npmProject();
  writeText(
    join(project, 'node_modules', PACKAGE_NAME, 'package.json'),
    JSON.stringify({
      name: PACKAGE_NAME,
      version: '1.0.0',
      dependencies: { tailwindcss: '4.0.0' },
    }),
  );
  for (const [path, text] of Object.entries(files)) {
    writeText(join(project, ...path.split('/')), text);
  }
  return project;
}

test('an npm package: a Tailwind sheet that names the package in a directive is the entry', async () => {
  const shapes = [
    '@import "tailwindcss";\n@source "../node_modules/fixture-ui";\n',
    '@import "tailwindcss";\n@plugin "fixture-ui/plugin";\n',
  ];
  for (const sheet of shapes) {
    const project = tailwindPackageProject({ 'src/index.css': sheet });
    const report = await reportOf(deps(project, describing(described())), KIT_ID, undefined);
    assert.deepEqual(runtimeOf(project).styles.tailwind, { entry: 'src/index.css' }, sheet);
    assert.equal(report?.root.tailwind, 'src/index.css', sheet);
  }
});

test('an npm package: a Tailwind sheet that does not name the package leaves the entry open', async () => {
  const shapes = [
    '@import "tailwindcss";\n',
    '@import "tailwindcss";\n@source "../node_modules/other-ui";\n',
    '@import "tailwindcss";\n/* fixture-ui */\n',
  ];
  for (const sheet of shapes) {
    const project = tailwindPackageProject({ 'src/index.css': sheet });
    const report = await reportOf(deps(project, describing(described())), KIT_ID, undefined);
    assert.equal(runtimeOf(project).styles.tailwind, undefined, sheet);
    assert.deepEqual(report?.root, { ...NO_ROOT, open: ['styles.tailwind.entry'] }, sheet);
  }
});

test("an npm package: the root's own sheets are judged the same way", async () => {
  const project = tailwindPackageProject({
    'src/app.css': '@import "tailwindcss";\n',
    'src/theme.css':
      '@import "tailwindcss";\n@config "../node_modules/fixture-ui/tailwind.config.js";\n',
  });
  const facts: RootFacts = {
    file: 'src/main.tsx',
    elements: [],
    styles: ['src/app.css', 'src/theme.css'],
  };
  const report = await reportOf(
    deps(project, describing(described()), undefined, rooted(facts).root),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).styles.tailwind, { entry: 'src/theme.css' });
  assert.equal(report?.root.tailwind, 'src/theme.css');
});

test('the report says the written kit is unstyled only with no import, no Tailwind entry and no base', async () => {
  const unstyled = async (project: string, styles: string[]) =>
    (await reportOf(deps(project, describing(described({ styles }))), KIT_ID, undefined))?.unstyled;
  assert.equal(await unstyled(npmProject(), []), true);
  // The package's sheet is written as an import.
  assert.equal(await unstyled(npmProject(), [`${PACKAGE_NAME}/styles.css`]), false);
  // The kit's own import stays.
  assert.equal(await unstyled(npmProject([], ['src/own.css']), []), false);
});

test("a kit's own Tailwind entry or its base is no unstyled kit", async () => {
  const entry = repoProject({}, { tailwind: { entry: 'src/own.css' } });
  const report = await reportOf(
    deps(entry, describing(repoDescribed()), exporting([])),
    KIT_ID,
    undefined,
  );
  assert.equal(report?.unstyled, false);

  const based = packageProject(
    packageKitJson({
      source: npmSource,
      components: [],
      tokens: {
        file: 'json/tokens.json',
        format: 'dtcg-2025.10',
        cssVars: { prefix: '--fx-', map: 'json/map.json' },
      },
    }),
    { 'json/map.json': '{}\n' },
  );
  const withBase = await reportOf(
    deps(based, describing(described({ styles: [] }))),
    KIT_ID,
    undefined,
  );
  assert.equal(withBase?.unstyled, false);
});

test('a repo kit is described from its folder', async () => {
  const project = packageProject(
    packageKitJson({ source: { type: 'repo', path: 'src/ds' }, components: [] }),
  );
  const compiler = describing(described({ source: { type: 'repo', path: 'src/ds' } }));
  const bundler = exporting([]);
  const report = await reportOf(deps(project, compiler, bundler), KIT_ID, undefined);
  assert.deepEqual(
    compiler.calls.map((call) => call.source),
    [{ type: 'repo', path: 'src/ds' }],
  );
  // The run's exports are asked of a package only.
  assert.deepEqual(bundler.asked, []);
  assert.deepEqual(report?.source, { type: 'repo', path: 'src/ds' });
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Badge'],
  );
});

test('a repo kit of another project is read there, with the workspace for what is written', async () => {
  const outside = tempDir('kitvas-described-');
  const work = packageProject();
  const root = relative(work, outside).replaceAll('\\', '/');
  const source = { type: 'repo', root, path: 'src/ds' };
  writeProjectKit(work, packageKitJson({ source, components: [] }), { 'json/tokens.json': '{}\n' });
  const asked: unknown[] = [];
  const compiler: KitCompiler = {
    ...fakeCompiler(),
    describe(project, read, _resolve, _neighbours, workspace) {
      asked.push([project, read, workspace]);
      return Promise.resolve(repoDescribed());
    },
  };
  const rootOf: ReadProjectRoot = (project, workspace) => {
    asked.push([project, workspace]);
    return Promise.resolve(undefined);
  };
  const report = await reportOf(deps(work, compiler, exporting([]), rootOf), KIT_ID, undefined);
  assert.deepEqual(asked, [
    [outside, { type: 'repo', path: 'src/ds' }, work],
    [outside, work],
  ]);
  assert.deepEqual(report?.source, source);
  assert.deepEqual(readdirSync(outside), []);
});

test('a repo kit lists once the installed package of its helpers, and the entry names it bare', async () => {
  const project = repoProject({});
  writeText(
    join(project, 'node_modules', 'fixture-toast', 'package.json'),
    JSON.stringify({ name: 'fixture-toast', version: '3.2.1' }),
  );
  const helper = (name: string, from: string): Described['helpers'][number] => ({
    name,
    import: { from, name },
    kind: 'function',
    description: `The ${name}.`,
  });
  const helpers = [
    helper('toast', 'fixture-toast'),
    helper('toastError', 'fixture-toast/extra'),
    helper('joinNames', 'src/lib/join-names'),
  ];
  await reportOf(
    deps(project, describing(described({ ...repoDescribed(), helpers })), exporting([])),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(runtimeOf(project).packages, [
    { name: 'react', version: '19.3.1' },
    { name: 'fixture-toast', version: '3.2.1' },
  ]);
  const entry = kitText(project, 'generated/kit.ts');
  assert.ok(entry.includes('export { toast } from "fixture-toast";'), entry);
  assert.ok(entry.includes('export { toastError } from "fixture-toast/extra";'), entry);
  assert.ok(entry.includes('"../../../../src/lib/join-names"'), entry);
});

test('a code kit is no described kit: undefined, and the source is not read', async () => {
  const project = packageProject();
  const compiler = describing(described());
  assert.equal(await compileDescribedKit(deps(project, compiler), KIT_ID, undefined), undefined);
  assert.deepEqual(compiler.calls, []);
});

const refusing =
  (code: string) =>
  (error: unknown): boolean => {
    assert.ok(error instanceof KitvasError, String(error));
    assert.equal(error.code, code);
    return true;
  };

test('a source no front end reads is KIT_SOURCE_INVALID and kit.json stays', async () => {
  const project = npmProject([LEARNER]);
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    compileDescribedKit(deps(project, describing(undefined)), KIT_ID, undefined),
    refusing('KIT_SOURCE_INVALID'),
  );
  assert.equal(kitText(project, 'kit.json'), before);
});

test('no components and missing modules is refused, naming them, and kit.json stays', async () => {
  const project = npmProject([LEARNER]);
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    compileDescribedKit(
      deps(project, describing(described({ components: [], missing: [PACKAGE_NAME] }))),
      KIT_ID,
      undefined,
    ),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_SOURCE_INVALID');
      assert.match(String(error.params.detail), /fixture-ui/);
      return true;
    },
  );
  assert.equal(kitText(project, 'kit.json'), before);
});

test('no components and nothing missing is refused: no module exports a component; kit.json stays', async () => {
  const project = npmProject([LEARNER]);
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    compileDescribedKit(
      deps(project, describing(described({ components: [], missing: [] }))),
      KIT_ID,
      undefined,
    ),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_SOURCE_INVALID');
      assert.match(String(error.params.detail), /exports a component/);
      return true;
    },
  );
  assert.equal(kitText(project, 'kit.json'), before);
});

test('missing modules beside components are reported and the compile goes on', async () => {
  const project = npmProject();
  const report = await reportOf(
    deps(project, describing(described({ missing: [`${PACKAGE_NAME}/extra`] }))),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(report?.missing, [`${PACKAGE_NAME}/extra`]);
  assert.equal(readKit(project).components.length, 2);
});
