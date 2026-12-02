import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createFolderKitWriter } from '../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../src/kit/adapters/project-files.ts';
import { loadKit, type NewKitDeps, newCompiledKit, newKit } from '../../src/kit/index.ts';
import type { KitCompiler } from '../../src/kit/ports/kit-compiler.ts';
import { KitvasError, projectKitsDir } from '../../src/shared/index.ts';
import {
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
  // The skeleton has no components yet, so it is not a valid kit until the learner fills it.
  assert.throws(
    () => loadKit(layeredStore(project), 'acme'),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'KIT_INVALID' &&
      String(error.params.detail).startsWith('components'),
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
        'kitvas compiles Angular packages so far. A folder of your project still works: code:<folder>.',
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
