// `kit exports` with the real bundler over the fixture projects: the names come from the package or
// the folder, never from kit.json.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  type ExportsDeps,
  isSourceModule,
  type KitExports,
  kitExports,
  splitExports,
} from '../../src/checks/index.ts';
import { createProjectFiles } from '../../src/kit/adapters/project-files.ts';
import type { Bundler } from '../../src/render/index.ts';
import { catalogDir, KitvasError, projectKitsDir } from '../../src/shared/index.ts';
import { closeRenderTools, renderTools } from '../helpers/draft/render.ts';
import { fixtureProject, removeFixture } from '../helpers/kit/projects.ts';
import {
  type Json,
  layeredStore,
  npmKitJson,
  repoKitJson,
  tempProject,
  webKitJson,
  writeProjectKit,
  writeText,
} from '../kit/helpers/project-kit.ts';

const tools = renderTools();
after(() => closeRenderTools(tools));

const deps = (project: string): ExportsDeps => ({
  kits: layeredStore(project),
  bundler: tools.bundler,
  projectFiles: createProjectFiles,
});

/** The kit.json of a fixture project's kit, changed by `change` and written back. */
function editKit(dir: string, kitId: string, change: (json: Json) => void): void {
  const file = join(projectKitsDir(dir), kitId, 'kit.json');
  const json = JSON.parse(readFileSync(file, 'utf8')) as Json;
  change(json);
  writeFileSync(file, JSON.stringify(json, null, 2));
}

const failsWith = (code: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === code;

test('an npm kit: the names its package exports, the ones it has and the ones open', async () => {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    const found: KitExports = await kitExports(deps(dir), kitId);
    assert.deepEqual(found, {
      id: 'acme',
      source: { type: 'npm', package: '@acme/ui', version: '1.2.0' },
      total: 4,
      covered: ['Badge', 'Button', 'TextField'],
      open: ['AcmeProvider'],
      icons: [],
    });
    // Nothing is written: no catalog folder, no tsconfig of kitvas.
    assert.equal(existsSync(catalogDir(dir, kitId)), false);
  } finally {
    removeFixture(dir);
  }
});

test('a part of a component is covered; a name gaps holds as unsupported is left out', async () => {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    editKit(dir, kitId, (json) => {
      const components = json.components as Json[];
      json.components = components.filter((entry) => entry.name !== 'Badge');
      const button = components.find((entry) => entry.name === 'Button');
      if (button) button.parts = ['Badge'];
      json.gaps = [
        { path: 'AcmeProvider', reason: 'unsupported' },
        { path: 'TextField', reason: 'missing' },
      ];
    });
    const found = await kitExports(deps(dir), kitId);
    assert.deepEqual(found.covered, ['Badge', 'Button', 'TextField']);
    assert.deepEqual(found.open, []);
    assert.equal(found.total, 3);
  } finally {
    removeFixture(dir);
  }
});

test('a kit just made by kit new, with no component yet, is listed: everything is open', async () => {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    editKit(dir, kitId, (json) => {
      json.components = [];
    });
    const found = await kitExports(deps(dir), kitId);
    assert.deepEqual(found.covered, []);
    assert.deepEqual(found.open, ['AcmeProvider', 'Badge', 'Button', 'TextField']);
    assert.equal(found.total, 4);
  } finally {
    removeFixture(dir);
  }
});

test('a repo kit: the exports of the modules of its folder, tests and types left out', async () => {
  const { dir, kitId } = fixtureProject('acme-repo');
  try {
    const ds = join(dir, 'src', 'ds');
    writeText(
      join(ds, 'Badge.tsx'),
      'export const badgeTones = ["info"];\nexport function Badge() {\n  return <span />;\n}\n',
    );
    // A test file would not bundle (its package is missing): it is not read.
    const missing = 'import { render } from "no-such-package";\nrender();\n';
    writeText(join(ds, 'Badge.test.tsx'), missing);
    writeText(join(ds, 'types.d.ts'), 'export declare const Typed: number;\n');
    const found = await kitExports(deps(dir), kitId);
    assert.deepEqual(found.source, { type: 'repo', path: 'src/ds' });
    assert.deepEqual(found.covered, ['Button', 'Card', 'Stack']);
    assert.deepEqual(found.open, ['Badge']);
    assert.equal(found.total, 4);
  } finally {
    removeFixture(dir);
  }
});

test("a repo kit's source is read the way its kit says the project finds its files", async () => {
  const { dir, kitId } = fixtureProject('acme-repo');
  try {
    writeText(join(dir, 'src', 'shared', 'tones.ts'), 'export const TONES = ["info"];\n');
    writeText(
      join(dir, 'src', 'ds', 'Badge.tsx'),
      'import { TONES } from "shared/tones";\nexport function Badge() {\n  return <span>{TONES[0]}</span>;\n}\n',
    );
    // The project's bundler starts imports from `src`; no tsconfig says so.
    await assert.rejects(kitExports(deps(dir), kitId), failsWith('KIT_SOURCE_INVALID'));
    editKit(dir, kitId, (json) => {
      json.resolve = { roots: ['src'] };
    });
    const found = await kitExports(deps(dir), kitId);
    assert.deepEqual(found.open, ['Badge']);
  } finally {
    removeFixture(dir);
  }
});

test('a source that does not bundle is KIT_SOURCE_INVALID with the first build error', async () => {
  const { dir, kitId } = fixtureProject('acme-repo');
  try {
    writeText(join(dir, 'src', 'ds', 'Broken.tsx'), 'export function Broken( {\n');
    await assert.rejects(kitExports(deps(dir), kitId), (error: unknown) => {
      assert.ok(error instanceof KitvasError);
      assert.equal(error.code, 'KIT_SOURCE_INVALID');
      assert.match(String(error.params.detail), /Broken\.tsx/);
      return true;
    });
  } finally {
    removeFixture(dir);
  }
});

test('a package that is not installed is KIT_PACKAGE_MISSING; nothing is bundled', async () => {
  const project = tempProject();
  writeProjectKit(project, npmKitJson());
  await assert.rejects(kitExports(deps(project), 'acme'), failsWith('KIT_PACKAGE_MISSING'));
});

test('a written kit, a built-in kit and a missing folder have nothing to list', async () => {
  const project = tempProject();
  writeProjectKit(project, webKitJson());
  writeProjectKit(project, {
    ...npmKitJson(),
    id: 'gone',
    source: { type: 'repo', path: 'src/gone' },
  });
  await assert.rejects(kitExports(deps(project), 'site'), failsWith('KIT_SOURCE_INVALID'));
  await assert.rejects(kitExports(deps(project), 'tiny'), failsWith('KIT_SOURCE_INVALID'));
  await assert.rejects(kitExports(deps(project), 'gone'), failsWith('KIT_SOURCE_INVALID'));
  await assert.rejects(kitExports(deps(project), 'nope'), failsWith('KIT_NOT_FOUND'));
});

test('a package code kit is a written kit with no folder to list', async () => {
  const project = tempProject();
  writeProjectKit(project, {
    ...webKitJson(),
    id: 'ng',
    source: { type: 'code', package: '@acme/ng', version: '3.1.0' },
  });
  await assert.rejects(kitExports(deps(project), 'ng'), (error: unknown) => {
    assert.ok(error instanceof KitvasError, String(error));
    assert.equal(error.code, 'KIT_SOURCE_INVALID');
    assert.match(String(error.params.detail), /its source is code/);
    return true;
  });
});

test('the bundler reads the exports of a module without running it', async () => {
  const project = tempProject({
    'src/lib/a.ts': 'export const Alpha = 1;\nexport type T = string;\nthrow new Error("ran");\n',
    'src/lib/b.ts': 'export { Alpha as Beta } from "./a";\nexport default function Gamma() {}\n',
  });
  const lib = `${project.split('\\').join('/')}/src/lib`;
  const read = await tools.bundler.exportNames({
    workingDir: project,
    modules: [`${lib}/a.ts`, `${lib}/b.ts`],
    project,
  });
  assert.deepEqual(read, { names: ['Alpha', 'Beta'], errors: [] });
  assert.deepEqual(await tools.bundler.exportNames({ workingDir: project, modules: [] }), {
    names: [],
    errors: [],
  });
});

test('splitExports counts component names only, each once, sorted', () => {
  const kitJson = {
    components: [{ name: 'Card', parts: ['CardBody'] }, { name: 'Button' }, 'junk'],
    helpers: [{ name: 'Palette' }, 'junk'],
    gaps: [
      { path: 'Grid', reason: 'unsupported' },
      { path: 'Alert', reason: 'missing' },
      { path: 'Theme', reason: 'part' },
      { path: 'Menu', reason: 'unverified' },
    ],
  };
  const names = ['useTheme', 'Card', 'Alert', 'THEME_ID', 'CardBody', 'Grid', 'Card', 'Button'];
  names.push('Palette', 'Theme', 'Menu', 'HeartIcon', 'StarIcon', 'Button');
  const icons = ['HeartIcon', 'StarIcon', 'Button', 'Grid'];
  assert.deepEqual(splitExports(names, kitJson, icons), {
    total: 6,
    covered: ['Button', 'Card', 'CardBody', 'Palette'],
    open: ['Alert', 'Menu'],
    icons: ['HeartIcon', 'StarIcon'],
  });
  assert.deepEqual(splitExports(['Zed'], null, []), {
    total: 1,
    covered: [],
    open: ['Zed'],
    icons: [],
  });
});

/** A repo kit over `src/ds`, which re-exports two icons of the package `acme-icons`. */
function iconsProject(importPath: string, covered: string[] = ['Button']): string {
  const project = tempProject(
    {
      'src/ds/Button.tsx': 'export function Button() {\n  return <button />;\n}\n',
      'src/ds/icons.ts': 'export { HeartIcon, StarIcon } from "acme-icons";\n',
      'src/ds/Help.tsx': 'export function Help() {\n  return <i />;\n}\n',
      'node_modules/acme-icons/index.js':
        'export const HeartIcon = () => null;\nexport const StarIcon = () => null;\n',
    },
    { 'acme-icons': { version: '1.0.0' } },
  );
  writeProjectKit(project, {
    ...repoKitJson(),
    components: covered.map((name) => ({ name })),
    helpers: [{ name: 'Help' }],
    icons: {
      source: 'package',
      package: 'acme-icons',
      pattern: 'named-import',
      importPath,
      searchable: true,
    },
  });
  return project;
}

test('the icons of the icons entry are a list of their own, outside covered and open', async () => {
  const project = iconsProject('acme-icons');
  const found = await kitExports(deps(project), 'firma');
  assert.deepEqual(found.covered, ['Button', 'Help']);
  assert.deepEqual(found.open, []);
  assert.deepEqual(found.icons, ['HeartIcon', 'StarIcon']);
  assert.equal(found.total, 2);
});

/** The deps with a bundler that counts its `exportNames` calls. */
function counting(project: string): { deps: ExportsDeps; calls: () => number } {
  let calls = 0;
  const bundler: Bundler = {
    ...tools.bundler,
    exportNames(input) {
      calls += 1;
      return tools.bundler.exportNames(input);
    },
  };
  return { deps: { ...deps(project), bundler }, calls: () => calls };
}

test('the icons module is not read when no name is left open without it', async () => {
  const project = iconsProject('acme-icons', ['Button', 'HeartIcon', 'StarIcon']);
  const counted = counting(project);
  const found = await kitExports(counted.deps, 'firma');
  assert.deepEqual(found.open, []);
  assert.deepEqual(found.icons, []);
  assert.equal(counted.calls(), 1);
});

test('an npm source is not asked for the icons of a package it does not depend on', async () => {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    editKit(dir, kitId, (json) => {
      json.icons = {
        source: 'package',
        package: 'acme-icons',
        pattern: 'named-import',
        importPath: 'acme-icons',
        searchable: true,
      };
    });
    const counted = counting(dir);
    const found = await kitExports(counted.deps, kitId);
    assert.deepEqual(found.open, ['AcmeProvider']);
    assert.equal(counted.calls(), 1);
  } finally {
    removeFixture(dir);
  }
});

test('an icons module that does not bundle gives no icons: they stay open', async () => {
  const project = iconsProject('no-such-icons');
  const found = await kitExports(deps(project), 'firma');
  assert.deepEqual(found.open, ['HeartIcon', 'StarIcon']);
  assert.deepEqual(found.icons, []);
});

test('a repo folder is read through its scripts, not its tests, stories or types', () => {
  const files = ['Button.tsx', 'index.ts', 'menu/Menu.jsx', 'util.mjs', 'Button.test.tsx'];
  files.push('Button.stories.tsx', 'types.d.ts', '__tests__/Button.tsx', 'Button.module.css');
  const scripts = ['Button.tsx', 'index.ts', 'menu/Menu.jsx', 'util.mjs'];
  assert.deepEqual(files.filter(isSourceModule), scripts);
});
