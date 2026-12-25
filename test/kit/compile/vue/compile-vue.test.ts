// `compileVueKit` and `newVueKit`: the kit of an installed Vue package, its files, its entries and the
// originals Vue drew, with the modules, the types and both browsers faked.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { DescribedComponent, VueFacts } from '../../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { type CompileVueDeps, compileVueKit } from '../../../../src/kit/app/vue/compile-vue.ts';
import { loadKit, newVueKit, type PackageReference, RUN_LINE } from '../../../../src/kit/index.ts';
import { KitvasError, projectKitsDir } from '../../../../src/shared/index.ts';
import { type Json, layeredStore, tempProject } from '../../helpers/project-kit.ts';
import {
  compileDeps,
  drawnHtml,
  fakeCompiler,
  KIT_FOLDER,
  KIT_ID,
  kitDir,
  kitText,
  PACKAGE,
  PACKAGE_CSS,
  packageKitJson,
  packageProject,
  REACT,
  recording,
  VERSION,
  writeKitFile,
} from '../fixtures.ts';
import { drawing } from '../trial/trial-fixtures.ts';
import {
  factsOf,
  factsReader,
  filePiece,
  VUE_SHEET,
  vueCompiler,
  vueReference,
} from './vue-fixtures.ts';

const BOTH = ['Button', 'Chip'];

type Given = {
  components?: DescribedComponent[];
  facts?: VueFacts | string;
  reference?: PackageReference | undefined;
  extra?: Partial<CompileVueDeps>;
};

/** The deps of a package that offers `names`, each described from its file and drawn by Vue. */
const vueDeps = (project: string, names: string[], given: Given = {}): CompileVueDeps => ({
  ...compileDeps(
    project,
    vueCompiler(given.components ?? names.map((name) => filePiece(name))),
    undefined,
    'reference' in given ? given.reference : vueReference(),
  ),
  projectFiles: createProjectFiles,
  packageFacts: factsReader(given.facts ?? factsOf(names)),
  draw: drawing().draw,
  root: () => Promise.resolve(undefined),
  ...given.extra,
});

type Entry = Json & {
  name: string;
  import: unknown;
  props: Json[];
  project?: unknown;
  examples: { code: string; original?: string }[];
};
type WrittenKit = {
  source: { version: string; styles: string[] };
  runtime: { packages: { name: string; version: string }[]; styles: { imports: string[] } };
  components: Entry[];
  helpers: unknown[];
};

const readKit = (project: string): WrittenKit =>
  JSON.parse(kitText(project, 'kit.json')) as WrittenKit;

const entryOf = (project: string, name: string): Entry => {
  const entry = readKit(project).components.find((one) => one.name === name);
  assert.ok(entry !== undefined, `no entry ${name}`);
  return entry;
};

const has = (project: string, path: string): boolean =>
  existsSync(join(kitDir(project), ...path.split('/')));

/** Every file a compile of a Vue package writes, by its kit path. */
const filesOf = (project: string): Record<string, string | undefined> => ({
  ...layeredStore(project).readTree?.(KIT_ID, 'components'),
  ...layeredStore(project).readTree?.(KIT_ID, 'originals'),
  ...Object.fromEntries(
    ['kit.json', 'reference.json', 'generated/kit.ts'].map((path) => [
      path,
      kitText(project, path),
    ]),
  ),
});

const recordOf = (project: string): unknown =>
  (JSON.parse(kitText(project, 'reference.json')) as { examples: unknown }).examples;

const fails = (code: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === code;

const FROM = { type: 'code', value: PACKAGE, package: true } as const;

const newDeps = (project: string, given: Given = {}) => ({
  ...vueDeps(project, BOTH, given),
  files: createProjectFiles(project),
  kitsDir: projectKitsDir(project),
  project,
});

test('a new kit has a file and an entry for each component, and what Vue drew as its originals', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const reference = vueReference();
  const made = await newVueKit(newDeps(project, { reference }), KIT_ID, FROM);

  assert.equal(made?.path, kitDir(project));
  assert.ok(kitText(project, 'components/Button.tsx').startsWith('// Compiled from `Button` of '));
  assert.ok(has(project, 'components/vue-app.ts'));
  const kit = readKit(project);
  assert.deepEqual(
    kit.components.map((one) => [one.name, one.import]),
    BOTH.map((name) => [name, { from: `components/${name}`, name }]),
  );
  assert.equal(kit.source.version, VERSION);
  assert.deepEqual(kit.runtime.styles.imports, [VUE_SHEET]);
  assert.deepEqual(kit.source.styles, [`node_modules/${VUE_SHEET}`]);
  const button = entryOf(project, 'Button');
  assert.deepEqual(button.project, { package: PACKAGE, name: 'Button', styles: [], scoped: false });
  assert.equal(button.examples[0]?.original, 'originals/Button.1.html');
  assert.equal(kitText(project, 'originals/Button.1.html'), `${drawnHtml('Button', 'Button.1')}\n`);
  assert.equal(kitText(project, 'originals/package.css'), PACKAGE_CSS);

  const [request] = reference.requests;
  assert.equal(request?.kit, join(kitDir(project), 'generated', 'kit.ts'));
  assert.deepEqual(request?.styles, kit.source.styles);
  assert.deepEqual(request?.examples, [
    { key: 'Button.1', code: '<Button>Button</Button>', imports: ['Button'] },
    { key: 'Chip.1', code: '<Chip>Chip</Chip>', imports: ['Chip'] },
  ]);
  const described = made?.described;
  assert.deepEqual(described?.source, { type: 'npm', package: PACKAGE, version: VERSION });
  assert.equal(described?.components, 2);
  assert.equal(described?.trial.drawn, 2);
  assert.deepEqual(described?.reference, { state: 'ran', drawn: 2, refused: [] });
  assert.deepEqual(described?.skipped, [{ name: 'Mixin', why: 'no render' }]);
  assert.deepEqual(loadKit(layeredStore(project), KIT_ID).issues, []);
});

test('the marks a plugin puts on the page stand around every original', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const facts = { ...factsOf(BOTH), shell: { html: { mode: 'md' }, body: {} } };
  await newVueKit(newDeps(project, { facts }), KIT_ID, FROM);

  const { source } = JSON.parse(kitText(project, 'kit.json')) as { source: { shell?: unknown } };
  assert.deepEqual(source.shell, { html: { mode: 'md' }, body: {}, wrappers: [] });
});

test('a package whose modules could not run, or offer nothing, is refused before a file is written', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  for (const facts of ['the page did not start', factsOf([])]) {
    await assert.rejects(
      newVueKit(newDeps(project, { facts }), KIT_ID, FROM),
      fails('KIT_SOURCE_INVALID'),
    );
    assert.equal(existsSync(kitDir(project)), false);
  }
});

test('a package that is not Vue, and a kit of another source, are not read', async () => {
  const project = packageProject();
  const extra = { compiler: fakeCompiler() };
  assert.equal(
    await compileVueKit(vueDeps(project, BOTH, { extra }), KIT_ID, undefined),
    undefined,
  );
  const npm = { type: 'npm', package: PACKAGE, version: VERSION };
  const other = packageProject(packageKitJson({ source: npm }));
  assert.equal(await compileVueKit(vueDeps(other, BOTH), KIT_ID, undefined), undefined);
});

test('a second compile leaves every file as it was and writes no component file', async () => {
  const project = packageProject();
  await compileVueKit(vueDeps(project, BOTH), KIT_ID, undefined);
  const before = filesOf(project);

  const { writer, written, removed } = recording(createFolderKitWriter(projectKitsDir(project)));
  const report = await compileVueKit(
    vueDeps(project, BOTH, { extra: { kitWriter: writer } }),
    KIT_ID,
    undefined,
  );

  assert.deepEqual(filesOf(project), before);
  assert.deepEqual(
    written.filter((path) => path !== 'kit.json'),
    [],
  );
  assert.deepEqual(removed, []);
  assert.deepEqual(report?.removed, []);
});

test('what a person calls is a helper of the kit, a second compile leaves it, and one no longer given leaves', async () => {
  const project = packageProject();
  const facts: VueFacts = {
    ...factsOf(BOTH),
    calls: [
      { from: PACKAGE, exported: 'useToast', kind: 'hook' },
      { from: PACKAGE, exported: 'showNote', kind: 'function' },
      { from: PACKAGE, exported: 'askFirst', kind: 'function' },
      // Its name is a component's.
      { from: PACKAGE, exported: 'chip', kind: 'function' },
    ],
  };
  const words = { showNote: { description: 'Shows a note for a while.', props: {} } };
  const read = {
    helpers: [
      {
        name: 'useToast',
        import: { from: `${KIT_FOLDER}/components/useToast`, name: 'useToast' },
        kind: 'hook' as const,
        description: 'use toast',
      },
    ],
    skipped: [
      { name: 'askFirst', why: 'not a component' },
      { name: 'other', why: 'not a component' },
    ],
  };
  const compiler = vueCompiler(
    BOTH.map((name) => filePiece(name)),
    words,
    read,
  );
  const deps = vueDeps(project, BOTH, { facts, extra: { compiler } });
  const report = await compileVueKit(deps, KIT_ID, undefined);

  const helper = (name: string, kind: string, description: string) => ({
    name,
    import: { from: `components/${name}`, name },
    kind,
    description,
  });
  assert.deepEqual(readKit(project).helpers, [
    helper('useToast', 'hook', 'use toast'),
    helper('showNote', 'function', 'Shows a note for a while.'),
    helper('askFirst', 'function', 'ask first'),
  ]);
  assert.deepEqual(report?.skipped, [
    { name: 'other', why: 'not a component' },
    { name: 'Mixin', why: 'no render' },
  ]);
  assert.match(
    kitText(project, 'generated/kit.ts'),
    /^export \{ showNote \} from "\.\.\/components\/showNote";$/m,
  );
  assert.deepEqual(loadKit(layeredStore(project), KIT_ID).issues, []);

  const before = filesOf(project);
  await compileVueKit(deps, KIT_ID, undefined);
  assert.deepEqual(filesOf(project), before);

  await compileVueKit(vueDeps(project, BOTH), KIT_ID, undefined);
  assert.deepEqual(readKit(project).helpers, []);
  assert.deepEqual(
    ['useToast', 'showNote', 'askFirst'].filter((name) => has(project, `components/${name}.ts`)),
    [],
  );
});

test('a component the package no longer gives leaves with its file, its entry and its original', async () => {
  const project = packageProject();
  await compileVueKit(vueDeps(project, BOTH), KIT_ID, undefined);
  const report = await compileVueKit(vueDeps(project, ['Button']), KIT_ID, undefined);

  assert.deepEqual(report?.removed, ['Chip']);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button'],
  );
  assert.equal(has(project, 'components/Chip.tsx'), false);
  assert.equal(has(project, 'originals/Chip.1.html'), false);
  assert.deepEqual(Object.keys(recordOf(project) as Json), ['Button.1']);
});

test("a person's view stays, in place of the package's or beside it, and Vue is not asked to draw it", async () => {
  const own = 'export const Chip = () => <b>mine</b>;\n';
  const mine = {
    name: 'Mine',
    category: 'display',
    description: 'Written by hand.',
    import: { from: 'components/Mine', name: 'Mine' },
    props: [],
    examples: [{ title: 'Default', code: '<Mine />', imports: ['Mine'] }],
  };
  const project = packageProject(packageKitJson({ components: [mine] }));
  writeKitFile(project, 'components/Chip.tsx', own);
  writeKitFile(project, 'components/Mine.tsx', 'export const Mine = () => <i>mine</i>;\n');
  const reference = vueReference();
  const components = [...BOTH, 'Mine'].map((name) => filePiece(name));
  const report = await compileVueKit(
    vueDeps(project, BOTH, { reference, components }),
    KIT_ID,
    undefined,
  );

  assert.equal(kitText(project, 'components/Chip.tsx'), own);
  assert.ok(has(project, 'components/Mine.tsx'));
  assert.deepEqual(report?.removed, []);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Chip', 'Mine'],
  );
  assert.equal(entryOf(project, 'Mine').description, 'Written by hand.');
  assert.equal(entryOf(project, 'Chip').project, undefined);
  assert.deepEqual(
    reference.requests[0]?.examples.map((one) => one.key),
    ['Button.1'],
  );
});

test('an example the package refuses gets no original and is named in the report', async () => {
  const project = packageProject();
  const reference = vueReference({ 'Chip.1': 'Chip needs a parent.' });
  const report = await compileVueKit(vueDeps(project, BOTH, { reference }), KIT_ID, undefined);

  assert.deepEqual(report?.reference, {
    state: 'ran',
    drawn: 1,
    refused: [{ key: 'Chip.1', why: 'Chip needs a parent.' }],
  });
  const [example] = entryOf(project, 'Chip').examples;
  assert.equal(example?.code, '<Chip>Chip</Chip>');
  assert.equal(example?.original, undefined);
  assert.equal(has(project, 'originals/Chip.1.html'), false);
});

test('with no browser the kit is written from the types, and the originals of an earlier run stay', async () => {
  const project = packageProject();
  const blind = { reference: undefined, extra: { draw: () => Promise.resolve(undefined) } };
  const first = await compileVueKit(vueDeps(project, BOTH, blind), KIT_ID, undefined);
  assert.equal(first?.trial.browser, false);
  assert.deepEqual(first?.reference, { state: 'not-run', why: 'no browser' });
  assert.equal(entryOf(project, 'Button').examples.length, 1);
  assert.equal(has(project, 'reference.json'), false);

  await compileVueKit(vueDeps(project, BOTH), KIT_ID, undefined);
  const before = filesOf(project);
  const later = await compileVueKit(vueDeps(project, BOTH, blind), KIT_ID, undefined);
  assert.deepEqual(later?.reference, { state: 'kept', why: 'no browser', drawn: 2 });
  assert.deepEqual(filesOf(project), before);
});

test('with names only those are drawn, the others keep their originals, and an unknown name is refused', async () => {
  const project = packageProject();
  await compileVueKit(vueDeps(project, BOTH), KIT_ID, undefined);
  const before = filesOf(project);
  const reference = vueReference();
  await compileVueKit(vueDeps(project, BOTH, { reference }), KIT_ID, ['Button']);

  assert.deepEqual(
    reference.requests[0]?.examples.map((one) => one.key),
    ['Button.1'],
  );
  assert.deepEqual(filesOf(project), before);
  await assert.rejects(
    compileVueKit(vueDeps(project, BOTH), KIT_ID, ['Missing']),
    fails('KIT_COMPONENT_NOT_FOUND'),
  );
});

test("a run of some components takes the css the modules import from that run, keeps what the others' code wrote, and numbers its own sheets after it", async () => {
  const project = packageProject();
  const put = (...names: string[]): string =>
    names.map((name) => `${RUN_LINE}\n.${name} {}\n`).join('');
  const sheetsIn = (key: string): unknown =>
    (recordOf(project) as Record<string, { sheets?: unknown }>)[key]?.sheets;
  const sheetAfter = async (
    css: string,
    sheets: Record<string, number[]>,
    names?: string[],
  ): Promise<string> => {
    const reference = vueReference({}, css, sheets);
    await compileVueKit(vueDeps(project, BOTH, { reference }), KIT_ID, names);
    return kitText(project, 'originals/package.css');
  };
  const old = '.button { border: 0; }\n';
  const imported = `${old}.chip { border: 0; }\n`;
  await sheetAfter(`${old}${put('base', 'ran-chip')}`, { 'Button.1': [0], 'Chip.1': [0, 1] });
  assert.deepEqual([sheetsIn('Button.1'), sheetsIn('Chip.1')], [[0], [0, 1]]);

  // Alone, the run numbers its own sheets from 0: the new one ahead of the one the kit has.
  const more = `${imported}${put('ran-button', 'base')}`;
  for (const _again of [1, 2]) {
    assert.equal(
      await sheetAfter(more, { 'Button.1': [0, 1] }, ['Button']),
      `${imported}${put('base', 'ran-chip', 'ran-button')}`,
    );
    assert.deepEqual(
      [sheetsIn('Button.1'), sheetsIn('Chip.1')],
      [
        [2, 0],
        [0, 1],
      ],
    );
  }

  // A run that did not happen changes neither.
  const before = filesOf(project);
  await compileVueKit(vueDeps(project, BOTH, { reference: undefined }), KIT_ID, ['Button']);
  assert.deepEqual(filesOf(project), before);
});

test("the sheets the project's root imports stand for the package's own, a font's package with them", async () => {
  const dependencies = { [PACKAGE]: VERSION, 'plain-font': '2.0.0' };
  const project = tempProject(
    { 'package.json': JSON.stringify({ name: 'app', dependencies }) },
    { [PACKAGE]: { version: VERSION }, 'plain-font': { version: '2.0.0' }, ...REACT },
  );
  const styles = ['plain-font/index.css', VUE_SHEET, `${PACKAGE}/dark.css`];
  const root = () => Promise.resolve({ file: 'src/main.ts', elements: [], styles });
  await newVueKit(newDeps(project, { extra: { root } }), KIT_ID, FROM);

  const { runtime } = readKit(project);
  assert.deepEqual(runtime.styles.imports, styles);
  assert.ok(runtime.packages.some((one) => one.name === 'plain-font' && one.version === '2.0.0'));
});

test('a package with no sheet of its own is on the list of the kit it is run for', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiler = vueCompiler(BOTH.map((name) => filePiece(name)));
  const vue: typeof compiler.vue = (...given) => {
    const found = compiler.vue(...given);
    return found && { ...found, styles: [] };
  };
  const deps = newDeps(project);
  await newVueKit({ ...deps, compiler: { ...compiler, vue } }, KIT_ID, FROM);

  const { runtime } = readKit(project);
  assert.deepEqual(runtime.styles.imports, []);
  assert.deepEqual(
    runtime.packages.filter((one) => one.name === PACKAGE),
    [{ name: PACKAGE, version: VERSION }],
  );
});

test("a root that imports another sheet of the package keeps the package's own", async () => {
  const project = tempProject(
    { 'package.json': JSON.stringify({ name: 'app', dependencies: { [PACKAGE]: VERSION } }) },
    { [PACKAGE]: { version: VERSION }, ...REACT },
  );
  const styles = [`${PACKAGE}/dark.css`];
  const root = () => Promise.resolve({ file: 'src/main.ts', elements: [], styles });
  await newVueKit(newDeps(project, { extra: { root } }), KIT_ID, FROM);

  assert.deepEqual(readKit(project).runtime.styles.imports, [...styles, VUE_SHEET]);
});

test("a prop's plain default comes from the package when the types name none and allow it", async () => {
  const project = packageProject();
  const props: DescribedComponent['props'] = [
    { name: 'size', type: 'enum', values: ['s', 'm'] },
    { name: 'tone', type: 'enum', values: ['calm'] },
    { name: 'wide', type: 'boolean', default: true },
  ];
  const facts = factsOf(['Button'], { size: 'm', tone: 'loud', wide: false });
  const components = [filePiece('Button', { props })];
  await compileVueKit(vueDeps(project, ['Button'], { components, facts }), KIT_ID, undefined);

  assert.deepEqual(
    entryOf(project, 'Button').props.map((one) => one.default),
    ['m', undefined, true],
  );
});

test('what the types leave unsaid of a component and its props is said in the words of its documentation', async () => {
  const project = packageProject();
  const props: DescribedComponent['props'] = [
    { name: 'size', type: 'string' },
    { name: 'tone', type: 'string', description: 'From the types.' },
    { name: 'wide', type: 'boolean' },
  ];
  const words = {
    Button: { description: 'Starts an action.', props: { size: 'How large.', tone: 'Its tone.' } },
  };
  const compiler = vueCompiler([filePiece('Button', { props, open: ['description'] })], words);
  const facts = factsOf(['Button']);
  await compileVueKit(
    vueDeps(project, ['Button'], { facts, extra: { compiler } }),
    KIT_ID,
    undefined,
  );

  const button = entryOf(project, 'Button');
  assert.equal(button.description, 'Starts an action.');
  assert.deepEqual(
    button.props.map((one) => one.description),
    ['How large.', 'From the types.', undefined],
  );
});

test("a prop the types require is written as the package's default, and as its sample with none or an empty one", async () => {
  const project = packageProject();
  const required = (name: string, type: 'string' | 'number') =>
    ({ name, type, required: true }) as const;
  const facts = factsOf(BOTH, { tag: 'section', gap: 8, label: '' });
  const inside = (name: string, attrs: string): Partial<DescribedComponent> => {
    const code = `<${name} ${attrs}>${name}</${name}>`;
    const example = { title: 'Default', code, imports: [name] };
    return { example, alone: example, opening: `<${name} ${attrs}>` };
  };
  const components = [
    filePiece('Button', {
      ...inside('Button', 'tag="tag" gap={0} label="label"'),
      props: [required('tag', 'string'), required('gap', 'number'), required('label', 'string')],
    }),
    filePiece('Chip', { ...inside('Chip', 'tone="tone"'), props: [required('tone', 'string')] }),
  ];
  await compileVueKit(vueDeps(project, BOTH, { components, facts }), KIT_ID, undefined);

  assert.deepEqual(
    BOTH.map((name) => entryOf(project, name).examples[0]?.code),
    [
      '<Button tag="section" gap={8} label="label">Button</Button>',
      '<Chip tone="tone">Chip</Chip>',
    ],
  );
});
