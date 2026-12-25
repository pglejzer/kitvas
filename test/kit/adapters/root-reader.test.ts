import assert from 'node:assert/strict';
import { cpSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createRootReader } from '../../../src/kit/adapters/root-reader.ts';
import type { RootFacts } from '../../../src/kit/ports/project-root.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { writeText } from '../helpers/project-kit.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

const reader = createRootReader({ roots: [PLUGIN_ROOT] });
/** A project that holds the workspace too. */
const read = (project: string) => reader(project, project, 'react');

/** A copy of the fixture app; `layout` lays the root layout over it, `main` keeps its `createRoot` file. */
function app({ layout = false, main = true }: { layout?: boolean; main?: boolean } = {}): string {
  const project = tempDir('kitvas-root-');
  cpSync(join(FIXTURES, 'root-app'), project, { recursive: true });
  if (layout) cpSync(join(FIXTURES, 'root-app-layout'), project, { recursive: true });
  if (!main) rmSync(join(project, 'src', 'main.tsx'));
  return project;
}

const PALETTE = { name: 'palette', value: { from: 'src/theme', name: 'palette' } };
const MODE = { name: 'mode', value: { text: 'dark' } };
const STYLES = ['shapes-ui/styles.css', 'src/index.css'];

test('the createRoot file gives its provider, its props as written and its style imports', async () => {
  const facts: RootFacts | undefined = await read(app());
  assert.deepEqual(facts, {
    file: 'src/main.tsx',
    elements: [{ name: 'PaintProvider', from: 'shapes-ui', props: [PALETTE, MODE] }],
    styles: STYLES,
  });
});

test('a project outside the workspace is read the same, and nothing is written into it', async () => {
  const project = app();
  const before = readdirSync(project);
  const facts = await reader(project, tempDir('kitvas-root-work-'), 'react');
  assert.deepEqual([facts?.file, facts?.styles], ['src/main.tsx', STYLES]);
  assert.deepEqual(readdirSync(project), before);
});

test('a layout whose default export renders <html> is a root too, read the same way', async () => {
  assert.deepEqual(await read(app({ layout: true, main: false })), {
    file: 'src/app/layout.tsx',
    elements: [{ name: 'PaintProvider', from: 'shapes-ui', props: [MODE, PALETTE] }],
    styles: STYLES,
  });
});

test('of two root files, the first by path is read', async () => {
  assert.equal((await read(app({ layout: true })))?.file, 'src/app/layout.tsx');
});

test('a project with no root file has none; a root under node_modules or a dot folder is not read', async () => {
  const project = app({ main: false });
  const call = [
    "import { createRoot } from 'react-dom/client';",
    'createRoot(document.body).render(<main />);',
    '',
  ].join('\n');
  writeText(join(project, 'node_modules', 'other-app', 'main.tsx'), call);
  writeText(join(project, '.cache', 'main.tsx'), call);
  assert.equal(await read(project), undefined);
});

test("a Sass sheet is a style import too, and one by the project's own pattern is its file", async () => {
  const project = tempDir('kitvas-root-');
  const lines = [
    "import { createRoot } from 'react-dom/client';",
    "import '@/look/base.css';",
    "import './app.scss';",
    "import 'made-up.css';",
    'createRoot(document.body).render(<main />);',
    '',
  ];
  writeText(join(project, 'src', 'main.tsx'), lines.join('\n'));
  writeText(join(project, 'src', 'look', 'base.css'), 'p { margin: 0; }\n');
  writeText(join(project, 'src', 'app.scss'), 'p { margin: 0; }\n');
  const paths = { '@/*': ['./other/*', './src/*'] };
  writeText(join(project, 'tsconfig.json'), JSON.stringify({ compilerOptions: { paths } }));
  assert.deepEqual((await read(project))?.styles, [
    'src/look/base.css',
    'src/app.scss',
    'made-up.css',
  ]);
});

test("a Vue application's root is the file that calls createApp of vue, with its sheets", async () => {
  const project = app();
  const main = (from: string): string =>
    [
      `import { createApp } from '${from}';`,
      "import 'shapes-ui/dark.css';",
      "import './index.css';",
      "import App from './App.vue';",
      '',
      "createApp(App).mount('#app');",
      '',
    ].join('\n');
  // The same call of another module makes no root, and this file comes first by path.
  writeText(join(project, 'src', 'boot.ts'), main('./factory'));
  assert.equal(await reader(project, project, 'vue'), undefined);

  writeText(join(project, 'src', 'start.ts'), main('vue'));
  assert.deepEqual(await reader(project, project, 'vue'), {
    file: 'src/start.ts',
    elements: [],
    styles: ['shapes-ui/dark.css', 'src/index.css'],
  });
  // Each framework has its own root in a project that holds both.
  assert.equal((await read(project))?.file, 'src/main.tsx');
});

test("the sheets of a Nuxt project are those its configuration names, by the project's own patterns", async () => {
  const project = tempDir('kitvas-root-');
  const css = "['~/look/main.css', 'shapes-ui/dark.css']";
  writeText(join(project, 'nuxt.config.ts'), `export default defineNuxtConfig({ css: ${css} });\n`);
  writeText(join(project, 'app', 'look', 'main.css'), 'p { margin: 0; }\n');
  const paths = { '~/*': ['./app/*'] };
  writeText(join(project, 'tsconfig.json'), JSON.stringify({ compilerOptions: { paths } }));
  assert.deepEqual(await reader(project, project, 'vue'), {
    file: 'nuxt.config.ts',
    elements: [],
    styles: ['app/look/main.css', 'shapes-ui/dark.css'],
  });
  assert.equal(await read(project), undefined);
});

test('a hydrateRoot call is a root; a prop that is an expression or a local name is open', async () => {
  const project = tempDir('kitvas-root-');
  writeText(
    join(project, 'src', 'entry.tsx'),
    [
      "import { hydrateRoot } from 'react-dom/client';",
      "import { PaintProvider } from 'shapes-ui';",
      '',
      'const dark = true;',
      "const local = { ink: 'slate' };",
      '',
      'hydrateRoot(',
      '  document,',
      "  <PaintProvider mode={dark ? 'dark' : 'light'} palette={local}>",
      '    <main />',
      '  </PaintProvider>,',
      ');',
      '',
    ].join('\n'),
  );
  assert.deepEqual(await read(project), {
    file: 'src/entry.tsx',
    elements: [
      {
        name: 'PaintProvider',
        from: 'shapes-ui',
        props: [
          { name: 'mode', value: { open: true } },
          { name: 'palette', value: { open: true } },
        ],
      },
    ],
    styles: [],
  });
});
