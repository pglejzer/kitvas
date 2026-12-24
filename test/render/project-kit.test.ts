import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeBuildFs } from '../../src/render/adapters/node-build-fs.ts';
import {
  componentSources,
  importPath,
  joinSheets,
  mountProviders,
  projectInputs,
  sameFiles,
} from '../../src/render/app/project-kit.ts';
import { acmeLoaded } from '../checks/verify/support.ts';
import { tempProject } from './helpers/temp-project.ts';

const fs = createNodeBuildFs();

test('a project path that names a module becomes its absolute path with forward slashes', () => {
  const project = tempProject([], {
    'src/theme.ts': 'export const theme = {};\n',
    'src/ui/index.tsx': 'export {};\n',
    'lib/tokens.css': ':root {}\n',
  });
  const absolute = (relPath: string): string => `${project.split('\\').join('/')}/${relPath}`;
  assert.equal(importPath(fs, project, 'src/theme'), absolute('src/theme'));
  assert.equal(importPath(fs, project, 'src/ui'), absolute('src/ui'));
  assert.equal(importPath(fs, project, 'lib/tokens.css'), absolute('lib/tokens.css'));
});

test('kit aliases, packages and paths that are no module of the project stay as they are', () => {
  const project = tempProject([], { 'src/theme.ts': 'export const theme = {};\n' });
  for (const from of ['@kit', '@acme/ui', '@acme/ui/theme', 'src/missing', '../src/theme']) {
    assert.equal(importPath(fs, project, from), from, from);
  }
  // A built-in kit has no project: nothing is read as a project path.
  assert.equal(importPath(fs, undefined, 'src/theme'), 'src/theme');
});

test('a provider’s props per theme reach the entry with their module paths', () => {
  const loaded = acmeLoaded((json) => {
    const runtime = json.runtime as Record<string, unknown>;
    runtime.providers = [
      {
        import: { from: 'antd', name: 'ConfigProvider' },
        themes: {
          dark: {
            props: { componentSize: 'small' },
            bindings: { theme: { from: 'antd/es/theme', name: 'dark' } },
          },
        },
      },
    ];
  });
  assert.deepEqual(mountProviders(createNodeBuildFs(), loaded), [
    {
      from: 'antd',
      name: 'ConfigProvider',
      isDefault: false,
      props: {},
      bindings: [],
      themes: [
        {
          theme: 'dark',
          props: { componentSize: 'small' },
          bindings: [{ prop: 'theme', from: 'antd/es/theme', name: 'dark' }],
        },
      ],
    },
  ]);
});

const slashed = (path: string): string => path.split('\\').join('/');

/** An npm kit (`acme`) of a temp project whose providers and styles name files of the project. */
function kitNamingProjectFiles() {
  const project = tempProject([], {
    'src/theme.ts': 'export const theme = {};\n',
    'src/provider.tsx': 'export const Wrap = () => null;\n',
    'src/fonts/fonts.css': '@font-face {}\n',
  });
  const loaded = acmeLoaded((json) => {
    const runtime = json.runtime as Record<string, unknown>;
    runtime.providers = [
      {
        import: { from: 'src/provider', name: 'Wrap' },
        bindings: { theme: { from: 'src/theme', name: 'theme' } },
      },
      {
        import: { from: '@acme/ui', name: 'AcmeProvider' },
        bindings: { mode: { from: '@acme/ui/modes', name: 'dark' } },
      },
    ];
    runtime.styles = {
      files: [],
      generated: 'none',
      imports: ['@acme/ui/styles.css', 'src/fonts/fonts.css'],
    };
  });
  return { project, loaded: { ...loaded, project } };
}

test('a project file kit.json names counts for the build: bindings, providers and style files', () => {
  const { project, loaded } = kitNamingProjectFiles();
  const files = projectInputs(fs, loaded).files.map(slashed);
  for (const relPath of ['src/theme.ts', 'src/provider.tsx', 'src/fonts/fonts.css']) {
    assert.ok(files.includes(slashed(join(project, ...relPath.split('/')))), relPath);
  }
});

test('twin: a package a binding or a style import names is no project file; an untouched kit lists the same files twice', () => {
  const { project, loaded } = kitNamingProjectFiles();
  const files = projectInputs(fs, loaded).files.map(slashed);
  assert.ok(!files.some((file) => file.includes('modes') || file.endsWith('styles.css')));
  assert.ok(files.includes(slashed(join(project, 'node_modules', '@acme', 'ui', 'package.json'))));
  assert.deepEqual(projectInputs(fs, loaded), projectInputs(fs, loaded));
});

const OWN_THEME = 'node_modules/@acme/ui/prebuilt/indigo.css';
const OTHER_THEME = 'node_modules/@acme/other/theme.css';

/**
 * A kit compiled from the installed `@acme/ui` (or one of this `source`) whose copies import a
 * style file of that package and one of another, in a temp project that has both files.
 */
function kitImportingPackageStyles(
  source: Record<string, unknown> = { type: 'code', package: '@acme/ui', version: '1.2.0' },
) {
  const project = tempProject([], { [OWN_THEME]: ':root {}\n', [OTHER_THEME]: ':root {}\n' });
  const loaded = acmeLoaded((json) => {
    json.source = source;
    const runtime = json.runtime as Record<string, unknown>;
    runtime.providers = [];
    runtime.styles = { files: [], generated: 'none', imports: [OWN_THEME, OTHER_THEME] };
  });
  return { project, loaded: { ...loaded, project } };
}

test("a compiled kit's style file of its own package counts for the build; another package's does not", () => {
  const { project, loaded } = kitImportingPackageStyles();
  const files = projectInputs(fs, loaded).files.map(slashed);
  const inProject = (relPath: string): string => slashed(join(project, ...relPath.split('/')));
  assert.ok(files.includes(inProject(OWN_THEME)), files.join('\n'));
  assert.ok(!files.includes(inProject(OTHER_THEME)));
  // A code kit written from a folder has no package: nothing of node_modules counts for it.
  const folder = kitImportingPackageStyles({ type: 'code', path: 'src/app/ui' });
  const named = projectInputs(fs, folder.loaded).files.map(slashed);
  assert.ok(!named.some((file) => file.includes('/node_modules/')), named.join('\n'));
});

test('a kit that runs the files of a folder counts the folder, and reads class names in them', () => {
  const kitOf = (more: Record<string, unknown>) => {
    const { project, loaded } = kitImportingPackageStyles({
      type: 'code',
      path: 'src/ui',
      ...more,
    });
    mkdirSync(join(project, 'src', 'ui'), { recursive: true });
    writeFileSync(join(project, 'src', 'ui', 'Tile.vue'), '<template><b /></template>\n');
    return { dir: join(project, 'src', 'ui'), loaded };
  };
  const running = kitOf({ runs: 'vue' });
  assert.ok(projectInputs(fs, running.loaded).dirs.includes(running.dir));
  assert.ok(componentSources(fs, running.loaded).includes(join(running.dir, 'Tile.vue')));
  // The components of this one were written by an agent: the kit's own folder holds them.
  const written = kitOf({});
  assert.ok(!projectInputs(fs, written.loaded).dirs.includes(written.dir));
  assert.ok(!componentSources(fs, written.loaded).includes(join(written.dir, 'Tile.vue')));
});

test("a compiled kit that runs its package counts the package's package.json for the build", () => {
  const { project, loaded } = kitImportingPackageStyles();
  const manifest = slashed(join(project, 'node_modules', '@acme', 'ui', 'package.json'));
  const running = (packages: { name: string; version: string }[]): string[] =>
    projectInputs(fs, {
      ...loaded,
      kit: { ...loaded.kit, runtime: { ...loaded.kit.runtime, packages } },
    }).files.map(slashed);
  assert.ok(running([{ name: '@acme/ui', version: '1.2.0' }]).includes(manifest));
  // A kit that runs copies kitvas compiled takes nothing of the package's code.
  assert.ok(!running([]).includes(manifest));
});

test('sheets join in order without empty ones; file lists compare in order', () => {
  assert.equal(
    joinSheets([':root {}\n', '', '  \n', '.a {}', '.b {}']),
    ':root {}\n\n.a {}\n.b {}',
  );
  assert.equal(joinSheets([]), '');
  assert.equal(sameFiles(['/a', '/b'], ['/a', '/b']), true);
  assert.equal(sameFiles(['/a', '/b'], ['/b', '/a']), false);
  assert.equal(sameFiles([], ['/a']), false);
});
