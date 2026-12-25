import assert from 'node:assert/strict';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createFolderKitWriter } from '../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../src/kit/adapters/project-files.ts';
import {
  compileKit,
  loadKit,
  type NewKitDeps,
  newCompiledKit,
  newKit,
  requireKit,
  tokenSheet,
} from '../../src/kit/index.ts';
import type { KitCompiler } from '../../src/kit/ports/kit-compiler.ts';
import { KitvasError, projectKitsDir } from '../../src/shared/index.ts';
import {
  compileDeps,
  drawAll,
  fakeCompiler,
  fakeReference,
  handCompiled,
  PACKAGE,
  VERSION,
  withFacts,
} from './compile/fixtures.ts';
import {
  type FakePackage,
  layeredStore,
  tempProject,
  writeProjectKit,
  writeText,
} from './helpers/project-kit.ts';

const REACT: Record<string, FakePackage> = {
  react: { version: '19.3.1' },
  'react-dom': { version: '19.3.1' },
};

const deps = (project: string): NewKitDeps => ({
  kits: layeredStore(project),
  kitWriter: createFolderKitWriter(projectKitsDir(project)),
  files: createProjectFiles(project),
  kitsDir: projectKitsDir(project),
});

const fails =
  (code: string, params?: Record<string, string | number>) =>
  (error: unknown): boolean => {
    assert.ok(error instanceof KitvasError, String(error));
    assert.equal(error.code, code);
    if (params) assert.deepEqual(error.params, params);
    return true;
  };

const readKitJson = (project: string, id: string): unknown =>
  JSON.parse(readFileSync(join(projectKitsDir(project), id, 'kit.json'), 'utf8'));

test('an npm kit gets the installed versions, an empty token file and its entry', () => {
  const project = tempProject({}, { '@acme/ui': { version: '1.2.0' }, ...REACT });
  const created = newKit(deps(project), 'acme', { type: 'npm', value: '@acme/ui/Button' });
  const dir = join(projectKitsDir(project), 'acme');
  assert.deepEqual(created, {
    id: 'acme',
    path: dir,
    source: { type: 'npm', package: '@acme/ui', version: '1.2.0' },
    skipped: [],
  });
  assert.deepEqual(readKitJson(project, 'acme'), {
    schemaVersion: 1,
    id: 'acme',
    name: 'acme',
    version: '1.2.0',
    source: { type: 'npm', package: '@acme/ui', version: '1.2.0' },
    framework: 'react',
    runtime: {
      packages: [
        { name: '@acme/ui', version: '1.2.0' },
        { name: 'react', version: '19.3.1' },
        { name: 'react-dom', version: '19.3.1' },
      ],
      entry: 'generated/kit.ts',
      styles: { files: [], generated: 'none', imports: [] },
      providers: [],
      clientOnly: false,
    },
    tokens: { file: 'json/tokens.json', format: 'dtcg-2025.10' },
    components: [],
    gaps: [],
    helpers: [],
    styleProps: [],
  });
  assert.equal(readFileSync(join(dir, 'json', 'tokens.json'), 'utf8'), '{}\n');
  assert.equal(
    readFileSync(join(dir, 'generated', 'kit.ts'), 'utf8'),
    '// Written by kitvas from kit.json; do not edit. "kitvas kit verify" writes it again.\n',
  );
  // The skeleton has no components yet: it is read, so its tokens can be checked, and says only
  // that it has none; nothing builds from it until the learner fills it.
  const skeleton = loadKit(layeredStore(project), 'acme');
  assert.deepEqual(
    skeleton.issues.map((issue) => issue.key),
    ['kitIssue.noComponents'],
  );
  assert.throws(
    () => requireKit(layeredStore(project), 'acme'),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'KIT_INVALID' &&
      error.params.detail === 'components',
  );
});

test('a repo kit names its folder and is version 0.0.0', () => {
  const project = tempProject(
    { 'src/ds/Button.tsx': 'export {};' },
    { react: { version: '18.3.1' } },
  );
  const created = newKit(deps(project), 'firma', { type: 'repo', value: 'src/ds' });
  assert.deepEqual(created.source, { type: 'repo', path: 'src/ds' });
  const kit = readKitJson(project, 'firma') as { version: string; runtime: { packages: unknown } };
  assert.equal(kit.version, '0.0.0');
  assert.deepEqual(kit.runtime.packages, [{ name: 'react', version: '18.3.1' }]);
});

test('an id that is taken in either layer is refused', () => {
  const project = tempProject({}, { '@acme/ui': { version: '1.2.0' } });
  const from = { type: 'npm', value: '@acme/ui' } as const;
  assert.throws(
    () => newKit(deps(project), 'tiny', from),
    fails('KIT_EXISTS', { id: 'tiny', where: 'built-in' }),
  );
  newKit(deps(project), 'acme', from);
  const where = join(projectKitsDir(project), 'acme');
  assert.throws(
    () => newKit(deps(project), 'acme', from),
    fails('KIT_EXISTS', { id: 'acme', where }),
  );
  writeProjectKit(project, { id: 'bad' });
  writeText(join(projectKitsDir(project), 'bad', 'kit.json'), '{not json');
  assert.throws(
    () => newKit(deps(project), 'bad', from),
    fails('KIT_EXISTS', { id: 'bad', where: join(projectKitsDir(project), 'bad') }),
  );
});

test('a package that is not installed, or no package name at all, is refused', () => {
  const project = tempProject();
  assert.throws(
    () => newKit(deps(project), 'acme', { type: 'npm', value: '@acme/ui' }),
    fails('KIT_PACKAGE_MISSING', { name: '@acme/ui' }),
  );
  for (const value of ['Not A Package', '@acme/ui/../../x', 'https://cdn.example/ui']) {
    assert.throws(
      () => newKit(deps(project), 'acme', { type: 'npm', value }),
      fails('KIT_SOURCE_INVALID'),
    );
  }
  assert.equal(existsSync(join(projectKitsDir(project), 'acme')), false);
});

test('a folder that does not exist or is not a project path is refused', () => {
  const project = tempProject({ 'src/ds/Button.tsx': '' });
  for (const value of ['src/nope', '../outside', 'C:/Windows', 'node_modules/@acme/ui']) {
    assert.throws(
      () => newKit(deps(project), 'firma', { type: 'repo', value }),
      fails('KIT_SOURCE_INVALID'),
      value,
    );
  }
});

test('a folder that is a link out of its project is refused, for a repo, a code and an images kit', () => {
  const project = tempProject({ 'src/ds/Button.tsx': '' });
  const link = process.platform === 'win32' ? 'junction' : 'dir';
  symlinkSync(tempProject(), join(project, 'src', 'link'), link);
  const detail = '"src/link" leads out of its project; give the path of the real folder';
  for (const type of ['repo', 'code', 'images'] as const) {
    assert.throws(
      () => newKit(deps(project), 'firma', { type, value: 'src/link' }),
      fails('KIT_SOURCE_INVALID', { detail }),
      type,
    );
  }
});

test('a kit of a folder outside keeps its root and the versions of that project', () => {
  const work = tempProject({}, { react: { version: '19.3.1' } });
  const outside = tempProject({ 'src/ds/Button.tsx': '' }, { react: { version: '18.3.1' } }, false);
  const at = { ...deps(work), files: createProjectFiles(outside) };
  const repo = newKit(at, 'firma', { type: 'repo', value: 'src/ds' }, '../ds');
  assert.deepEqual(repo.source, { type: 'repo', root: '../ds', path: 'src/ds' });
  const { runtime } = readKitJson(work, 'firma') as { runtime: { packages: unknown } };
  assert.deepEqual(runtime.packages, [{ name: 'react', version: '18.3.1' }]);
  const code = newKit(at, 'mine', { type: 'code', value: 'src/ds' }, '../ds');
  assert.deepEqual(code.source, {
    type: 'code',
    root: '../ds',
    path: 'src/ds',
    styles: [],
    urls: [],
  });
  assert.equal(existsSync(join(outside, '.kitvas')), false);
});

test('an id that is not a kit id is refused before anything is read', () => {
  assert.throws(
    () => newKit(deps(tempProject()), 'Acme UI', { type: 'npm', value: '@acme/ui' }),
    fails('KIT_INVALID'),
  );
});

test('Tailwind 3 and 4 pass for a repo kit and for a package that uses it', () => {
  for (const version of ['3.4.17', '4.3.5']) {
    const project = tempProject(
      { 'src/ds/Button.tsx': '' },
      {
        tailwindcss: { version },
        '@acme/tw': { version: '2.0.0', peerDependencies: { tailwindcss: '>=3' } },
      },
    );
    assert.equal(newKit(deps(project), 'firma', { type: 'repo', value: 'src/ds' }).id, 'firma');
    assert.equal(newKit(deps(project), 'tw', { type: 'npm', value: '@acme/tw' }).id, 'tw');
  }
});

test('Tailwind 2 is refused for the project folder and for packages that use it', () => {
  const v3 = { tailwindcss: { version: '2.2.19' } };
  const project = tempProject(
    { 'src/ds/Button.tsx': '' },
    {
      ...v3,
      '@acme/ui': { version: '1.2.0' },
      '@acme/tw': { version: '2.0.0', peerDependencies: { tailwindcss: '>=3' } },
    },
  );
  assert.throws(
    () => newKit(deps(project), 'firma', { type: 'repo', value: 'src/ds' }),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'KIT_SOURCE_INVALID' &&
      error.params.detail ===
        'the project has Tailwind CSS 2.2.19; kitvas builds with Tailwind 3 or 4',
  );
  assert.throws(
    () => newKit(deps(project), 'tw', { type: 'npm', value: '@acme/tw' }),
    fails('KIT_SOURCE_INVALID'),
  );
  assert.equal(newKit(deps(project), 'acme', { type: 'npm', value: '@acme/ui' }).id, 'acme');

  const v4 = tempProject({ 'src/ds/Button.tsx': '' }, { tailwindcss: { version: '4.3.5' } });
  assert.equal(newKit(deps(v4), 'firma', { type: 'repo', value: 'src/ds' }).id, 'firma');
});

const compiledDeps = (project: string, compiler: KitCompiler) => ({
  ...deps(project),
  compiler,
  project,
});

const NG = { type: 'code', value: PACKAGE, package: true } as const;

test('a package code kit is compiled at once', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiler = fakeCompiler(handCompiled());
  const created = await newCompiledKit(compiledDeps(project, compiler), 'ng', NG);
  const dir = join(projectKitsDir(project), 'ng');

  const source = { type: 'code', package: PACKAGE, version: VERSION, styles: [], urls: [] };
  assert.equal(created.id, 'ng');
  assert.equal(created.path, dir);
  assert.deepEqual(created.source, source);
  assert.deepEqual(created.skipped, []);
  assert.deepEqual(created.compiled.counts, { done: 1, behaviour: 1, look: 1, notCompiled: 1 });
  assert.ok(compiler.calls.length > 0);
  for (const call of compiler.calls) assert.deepEqual([call.project, call.pkg], [project, PACKAGE]);

  const kit = readKitJson(project, 'ng') as { source: unknown; components: { name: string }[] };
  assert.deepEqual(kit.source, {
    ...source,
    styles: ['.kitvas/kits/ng/styles/compiled/Typography.css'],
  });
  assert.deepEqual(
    kit.components.map((component) => component.name),
    ['Button', 'Checkbox', 'Chip'],
  );
  assert.equal(readFileSync(join(dir, 'json', 'tokens.json'), 'utf8'), '{}\n');
  assert.ok(existsSync(join(dir, 'components', 'Button.tsx')));
  // Compiled whole, the kit loads with no contract issue.
  assert.deepEqual(loadKit(layeredStore(project), 'ng').issues, []);
});

test('code:npm: naming a package no front end reads is refused before any file is written', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  await assert.rejects(
    async () => newCompiledKit(compiledDeps(project, fakeCompiler(undefined)), 'ng', NG),
    fails('KIT_SOURCE_INVALID', {
      detail:
        'kitvas compiles Angular and Vue packages so far. A folder of your project still works: code:<folder>.',
    }),
  );
  assert.equal(existsSync(join(projectKitsDir(project), 'ng')), false);
});

test('a code package that is not installed, or no package name, is refused before the compile', async () => {
  const project = tempProject({}, REACT);
  const compiler = fakeCompiler(handCompiled());
  await assert.rejects(
    async () => newCompiledKit(compiledDeps(project, compiler), 'ng', NG),
    fails('KIT_PACKAGE_MISSING', { name: PACKAGE }),
  );
  await assert.rejects(
    async () =>
      newCompiledKit(compiledDeps(project, compiler), 'ng', { ...NG, value: 'Not A Package' }),
    fails('KIT_SOURCE_INVALID'),
  );
  // An id that is taken is refused as for any other source.
  await assert.rejects(
    async () => newCompiledKit(compiledDeps(project, compiler), 'tiny', NG),
    fails('KIT_EXISTS', { id: 'tiny', where: 'built-in' }),
  );
  assert.deepEqual(compiler.calls, []);
  assert.equal(existsSync(join(projectKitsDir(project), 'ng')), false);
});

test('a new kit of a package asks the reference in its first compile, and its answer holds the report', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiled = handCompiled();
  const reference = fakeReference(drawAll(compiled, { 'Chip.1': 'Chip needs a parent.' }));
  const deps = { ...compiledDeps(project, fakeCompiler(compiled)), reference };
  const created = await newCompiledKit(deps, 'ng', NG);
  assert.deepEqual(
    reference.requests.map((request) => [request.project, request.package]),
    [[project, PACKAGE]],
  );
  assert.deepEqual(created.compiled.reference, {
    state: 'ran',
    drawn: 3,
    refused: [{ key: 'Chip.1', why: 'Chip needs a parent.' }],
  });
  const dir = join(projectKitsDir(project), 'ng');
  assert.ok(existsSync(join(dir, 'reference.json')));
  assert.ok(existsSync(join(dir, 'originals', 'package.css')));
});

test('a new kit of a package takes the facts of its run in its first compile', async () => {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiled = handCompiled();
  const compiler = fakeCompiler({ read: compiled, measured: withFacts(compiled, ['Button']) });
  const deps = { ...compiledDeps(project, compiler), reference: fakeReference(drawAll(compiled)) };
  const created = await newCompiledKit(deps, 'ng', NG);
  // The pass with the package's drawing is the package's compiler too, never the first answer again.
  assert.equal(compiler.calls.filter((call) => call.drawn !== undefined).length, 1);
  assert.equal(created.compiled.measured, 1);
});

const PKG = `node_modules/${PACKAGE}`;
const LIGHT = `html {
  --acme-sys-primary: #0b57d0;
  --acme-sys-on-primary: #ffffff;
  --acme-sys-gap: 8px;
  --acme-sys-body-font: Inter, sans-serif;
}
`;
const DARK = LIGHT.replace('#0b57d0', () => '#a8c7fa');
const PLAIN = '.acme-button { color: #0b57d0; }\n';

/** A package with a plain sheet, two theme sheets, one in its own node_modules and one no import can name. */
const WITH_THEMES = {
  [`${PKG}/base.css`]: PLAIN,
  [`${PKG}/themes/b-dark.css`]: DARK,
  [`${PKG}/themes/a-light.css`]: LIGHT,
  [`${PKG}/themes/0 odd.css`]: LIGHT,
  [`${PKG}/node_modules/dep/themes/a.css`]: DARK,
};

const baseKit = (project: string) =>
  readKitJson(project, 'ng') as {
    source: { styles: string[] };
    runtime: { styles: { files: string[]; imports: string[] } };
    tokens: unknown;
  };

const readKitFile = (project: string, path: string): string =>
  readFileSync(join(projectKitsDir(project), 'ng', ...path.split('/')), 'utf8');

test('kit new writes the base of a package that ships theme sheets: the first one by path, its tokens and a page sheet', async () => {
  const project = tempProject(WITH_THEMES, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiled = handCompiled();
  const reference = fakeReference(drawAll(compiled));
  const created = await newCompiledKit(
    { ...compiledDeps(project, fakeCompiler(compiled)), reference },
    'ng',
    NG,
  );
  const theme = `${PKG}/themes/a-light.css`;
  const page = '.kitvas/kits/ng/styles/page.css';
  assert.deepEqual(created.base, { theme, tokens: 4 });

  const kit = baseKit(project);
  assert.deepEqual(kit.source.styles, [
    theme,
    page,
    '.kitvas/kits/ng/styles/compiled/Typography.css',
  ]);
  assert.deepEqual(kit.runtime.styles.imports, [theme]);
  assert.deepEqual(kit.runtime.styles.files, ['styles/page.css', 'styles/compiled/Typography.css']);
  assert.deepEqual(kit.tokens, {
    file: 'json/tokens.json',
    format: 'dtcg-2025.10',
    cssVars: { prefix: '--acme-sys-', map: 'json/css-var-map.json' },
  });
  assert.deepEqual(JSON.parse(readKitFile(project, 'json/tokens.json')), {
    color: {
      $type: 'color',
      primary: { $value: { colorSpace: 'srgb', components: [0.043137, 0.341176, 0.815686] } },
      'on-primary': { $value: { colorSpace: 'srgb', components: [1, 1, 1] } },
    },
    space: { $type: 'dimension', gap: { $value: { value: 8, unit: 'px' } } },
    font: { $type: 'fontFamily', 'body-font': { $value: ['Inter', 'sans-serif'] } },
  });
  assert.deepEqual(JSON.parse(readKitFile(project, 'json/css-var-map.json')), {
    'color.primary': '--acme-sys-primary',
    'color.on-primary': '--acme-sys-on-primary',
    'space.gap': '--acme-sys-gap',
    'font.body-font': '--acme-sys-body-font',
  });
  assert.equal(
    readKitFile(project, 'styles/page.css'),
    ':where(body) {\n  margin: 0;\n  font-family: var(--acme-sys-body-font);\n}\n',
  );

  // The kit loads whole, its tokens follow the theme, and the package's run draws on the same page.
  const loaded = loadKit(layeredStore(project), 'ng');
  assert.deepEqual(loaded.issues, []);
  assert.equal(loaded.tokens.length, 4);
  assert.match(tokenSheet(loaded), /--kit-color-primary: var\(--acme-sys-primary, #0b57d0\);/);
  assert.deepEqual(reference.requests[0]?.styles, [theme, page]);
});

test('the base loads the theme font from a package the project declares, for the copies and the originals', async () => {
  const face = (subset: string) =>
    `@font-face {\n  font-family: 'Inter';\n  font-style: normal;\n  font-weight: 400;\n  src: url(./files/${subset}.woff2) format('woff2');\n}\n`;
  const files = {
    ...WITH_THEMES,
    'package.json': JSON.stringify({ dependencies: { 'inter-faces': '1.0.0' } }),
    'node_modules/inter-faces/400.css': face('latin') + face('ext'),
    'node_modules/inter-faces/latin-400.css': face('latin'),
    'node_modules/inter-unused/400.css': face('latin') + face('ext'),
  };
  const packages = {
    [PACKAGE]: { version: VERSION },
    'inter-faces': { version: '1.0.0' },
    'inter-unused': { version: '1.0.0' },
    ...REACT,
  };
  const project = tempProject(files, packages);
  const reference = fakeReference(drawAll(handCompiled()));
  await newCompiledKit(
    { ...compiledDeps(project, fakeCompiler(handCompiled())), reference },
    'ng',
    NG,
  );
  const theme = `${PKG}/themes/a-light.css`;
  const page = '.kitvas/kits/ng/styles/page.css';
  const kit = readKitJson(project, 'ng') as {
    source: { styles: string[] };
    runtime: { packages: { name: string }[]; styles: { imports: string[] } };
  };
  assert.deepEqual(kit.runtime.styles.imports, [theme, 'inter-faces/400.css']);
  assert.ok(kit.runtime.packages.some(({ name }) => name === 'inter-faces'));
  assert.deepEqual(kit.source.styles.slice(0, 3), [
    theme,
    'node_modules/inter-faces/400.css',
    page,
  ]);
  assert.deepEqual(reference.requests[0]?.styles, [
    theme,
    'node_modules/inter-faces/400.css',
    page,
  ]);
  assert.deepEqual(loadKit(layeredStore(project), 'ng').issues, []);
});

test('kit new writes no base for a package that ships no theme sheet, and says so', async () => {
  const files = { [`${PKG}/base.css`]: PLAIN, [`${PKG}/themes/x.css`]: 'html { color: red; }' };
  const project = tempProject(files, { [PACKAGE]: { version: VERSION }, ...REACT });
  const created = await newCompiledKit(
    compiledDeps(project, fakeCompiler(handCompiled())),
    'ng',
    NG,
  );
  assert.deepEqual(created.base, { theme: null, tokens: 0 });
  const kit = baseKit(project);
  assert.deepEqual(kit.source.styles, ['.kitvas/kits/ng/styles/compiled/Typography.css']);
  assert.deepEqual(kit.runtime.styles.imports, []);
  assert.deepEqual(kit.runtime.styles.files, ['styles/compiled/Typography.css']);
  assert.deepEqual(kit.tokens, { file: 'json/tokens.json', format: 'dtcg-2025.10' });
  assert.equal(readKitFile(project, 'json/tokens.json'), '{}\n');
  const dir = join(projectKitsDir(project), 'ng');
  assert.equal(existsSync(join(dir, 'json', 'css-var-map.json')), false);
  assert.equal(existsSync(join(dir, 'styles', 'page.css')), false);
});

test('kit new takes the sheet a package names for the whole of itself, before its theme', async () => {
  const project = tempProject(WITH_THEMES, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiled = { ...handCompiled(), styles: [`${PACKAGE}/base.css`] };
  const sheetFile = (_: string, sheet: string): string => `node_modules/${sheet}`;
  const compiler = { ...fakeCompiler(compiled), sheetFile };
  await newCompiledKit(compiledDeps(project, compiler), 'ng', NG);
  const { source, runtime } = baseKit(project);
  const both = [`${PKG}/base.css`, `${PKG}/themes/a-light.css`];
  assert.deepEqual(source.styles.slice(0, 2), both);
  assert.deepEqual(runtime.styles.imports, both);
  assert.deepEqual(loadKit(layeredStore(project), 'ng').issues, []);
});

test('kit compile never writes or changes the base', async () => {
  const project = tempProject(WITH_THEMES, { [PACKAGE]: { version: VERSION }, ...REACT });
  const compiled = handCompiled();
  await newCompiledKit(compiledDeps(project, fakeCompiler(compiled)), 'ng', NG);
  const dir = join(projectKitsDir(project), 'ng');
  // The person's own base: another page sheet, other tokens, no map.
  const mine = { 'styles/page.css': 'body { margin: 8px; }\n', 'json/tokens.json': '{}\n' };
  for (const [path, text] of Object.entries(mine)) writeText(join(dir, ...path.split('/')), text);
  const before = baseKit(project);

  await compileKit(compileDeps(project, fakeCompiler(compiled)), 'ng');
  assert.deepEqual(baseKit(project), before);
  for (const [path, text] of Object.entries(mine)) assert.equal(readKitFile(project, path), text);
});
