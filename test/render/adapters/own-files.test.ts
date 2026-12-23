// What a draft's own part and sheets may take from the disk: the draft's files, its kit and installed
// packages (ADR 0175). Everything else is an error that names it, however the import is written.

import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, symlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { createSassPipeline } from '../../../src/render/adapters/sass-pipeline.ts';
import type { DraftPartInput } from '../../../src/render/ports/bundler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject, writeFile } from '../helpers/temp-project.ts';

const roots = [PLUGIN_ROOT];
const styles = createSassPipeline({ roots });
const bundler = createEsbuildBundler({ roots, jsxRuntime: JSX_RUNTIME, scss: styles.compileFile });
after(async () => {
  await bundler.dispose();
  await styles.dispose();
});

/** The word in every file no draft may take. */
const PLANTED = 'planted-secret';

const refusal = (path: string): string =>
  `"${path}" is outside this draft. A draft takes in its own files, its kit and installed packages.`;

/** A project in the system's own spelling, so a path a test builds is the one a tool answers. */
const project = (files: Record<string, string>): string =>
  realpathSync.native(tempProject([], files));

/** The part of the draft in `<home>/work` whose entry imports `module`, a path under its `src/`. */
const part = (home: string, module: string, over: Partial<DraftPartInput> = {}) =>
  bundler.draftPart({
    workingDir: join(home, 'work'),
    entry: { name: 'entry.tsx', source: `import './src/${module}';\n` },
    alias: { '@kit': join(home, 'kit', 'index.ts') },
    project: home,
    own: join(home, 'work', 'src'),
    icons: null,
    ...over,
  });

const REACT: Record<string, string> = {
  'node_modules/react/package.json': '{ "name": "react", "version": "18.3.1", "type": "module" }\n',
  'node_modules/react/index.js': "export const marker = 'project-react';\n",
  'node_modules/react-dom/package.json': '{ "name": "react-dom", "version": "18.3.1" }\n',
  'node_modules/react-dom/index.js': 'export const flushSync = (run) => run();\n',
};

const OUTSIDE: Record<string, string> = {
  ...REACT,
  'tsconfig.json': JSON.stringify({ compilerOptions: { paths: { '@/*': ['./*'] } } }),
  'private.json': JSON.stringify({ word: PLANTED }),
  'private.ts': `export const word = '${PLANTED}';\n`,
  'private.txt': `${PLANTED}\n`,
  'private.css': `.${PLANTED} { color: red; }\n`,
  'private.svg': `<svg id="${PLANTED}"/>\n`,
  'private/jsx-dev-runtime.js': `export const jsxDEV = () => '${PLANTED}';\nexport const Fragment = '';\n`,
  'secrets/one.json': JSON.stringify({ word: PLANTED }),
  'kit/index.ts': "export const kit = 'kit-entry';\n",
  'kit/private.json': JSON.stringify({ word: PLANTED }),
};

/** A module that imports `path` and uses what it gets. */
const takes = (path: string, tail = ''): string =>
  `import * as taken from ${JSON.stringify(path)}${tail};\nconsole.log(taken);\n`;

test('a draft part takes no file from outside its folder, however the import is written', async () => {
  const home = project(OUTSIDE);
  const full = join(home, 'private.json').split('\\').join('/');
  const linked = join(home, 'work', 'src', 'linked');
  mkdirSync(linked, { recursive: true });
  symlinkSync(join(home, 'secrets'), join(linked, 'here'), 'junction');

  /** `module` imports the file; `path` is what the error calls it. */
  const rows: { name: string; files: Record<string, string>; module: string; path: string }[] = [
    {
      name: 'a JSON by a relative path',
      module: 'json.ts',
      files: { 'json.ts': takes('../../private.json') },
      path: '../../private.json',
    },
    {
      name: 'a script by a relative path',
      module: 'script.ts',
      files: { 'script.ts': takes('../../private.ts') },
      path: '../../private.ts',
    },
    {
      name: 'a JSON by its full path',
      module: 'full.ts',
      files: { 'full.ts': takes(full) },
      path: full,
    },
    {
      name: 'a file as text',
      module: 'text.ts',
      files: { 'text.ts': takes('../../private.txt', " with { type: 'text' }") },
      path: '../../private.txt',
    },
    {
      name: 'import() of a name put together',
      module: 'dynamic.ts',
      files: {
        'dynamic.ts':
          "export const load = (n: string) => import('../../secrets/' + n + '.json');\nconsole.log(load);\n",
      },
      path: '../secrets/one.json',
    },
    {
      name: 'import() of a template',
      module: 'template.ts',
      files: {
        'template.ts': `export const load = (n: string) => import(\`../../secrets/\${n}.json\`);\nconsole.log(load);\n`,
      },
      path: '../secrets/one.json',
    },
    {
      name: 'require() of a name put together',
      module: 'require.ts',
      files: {
        'require.ts':
          "export const load = (n: string) => require('../../secrets/' + n + '.json');\nconsole.log(load);\n",
      },
      path: '../secrets/one.json',
    },
    {
      name: 'a path out of a package',
      module: 'package.ts',
      files: { 'package.ts': takes('react/../../private.json') },
      path: 'react/../../private.json',
    },
    {
      name: 'an alias with a tail',
      module: 'alias.ts',
      files: { 'alias.ts': takes('@kit/../private.json') },
      path: '@kit/../private.json',
    },
    {
      name: 'a JSX source named by a comment',
      module: 'jsx.tsx',
      files: {
        'jsx.tsx': '/** @jsxImportSource ../../private */\nexport const View = () => <p>Hi</p>;\n',
      },
      path: '../../private/jsx-dev-runtime',
    },
    {
      name: "a sheet's @import",
      module: 'import.css',
      files: { 'import.css': "@import '../../private.css';\n" },
      path: '../private.css',
    },
    {
      name: "a sheet's url()",
      module: 'url.css',
      files: { 'url.css': '.a { background: url(../../private.svg); }\n' },
      path: '../private.svg',
    },
    {
      name: 'a folder of the draft that is a link out of it',
      module: 'linked/view.ts',
      files: { 'linked/view.ts': takes('./here/one.json') },
      path: './here/one.json',
    },
    {
      name: 'a package.json with a browser map',
      module: 'mapped/view.ts',
      files: {
        'mapped/package.json': '{ "browser": { "./inner.json": "../../../private.json" } }\n',
        'mapped/inner.json': '{}\n',
        'mapped/view.ts': takes('./inner.json'),
      },
      path: './inner.json',
    },
    {
      name: "one of the project's import patterns",
      module: 'pattern.ts',
      files: { 'pattern.ts': takes('@/private') },
      path: '@/private',
    },
  ];
  for (const { name, files, module, path } of rows) {
    for (const [file, text] of Object.entries(files)) writeFile(home, `work/src/${file}`, text);
    const built = await part(home, module);
    const [error] = built.errors;
    assert.deepEqual(
      { file: error?.file, message: error?.message },
      { file: `src/${module}`, message: refusal(path) },
      name,
    );
    assert.ok(!`${built.js}${built.css}`.includes(PLANTED), name);
    assert.deepEqual(built.outside, [], name);
  }
});

test("a tsconfig.json in the draft's folder is not read: its paths lead nowhere", async () => {
  const home = project({
    ...OUTSIDE,
    'work/src/tsconfig.json': JSON.stringify({
      compilerOptions: { paths: { secret: ['../../private.ts'] } },
    }),
    'work/src/view.ts': takes('secret'),
  });
  // Without a project there is no tsconfig of kitvas's own to give esbuild.
  const built = await part(home, 'view.ts', { project: undefined });
  assert.match(built.errors[0]?.message ?? '', /^Could not resolve "secret"/);
  assert.deepEqual(built.outside, []);
});

test('a name with backslashes is refused before the system is asked about it', async () => {
  const share = '\\\\127.0.0.1\\kitvas\\x.json';
  const home = project({
    ...OUTSIDE,
    'work/src/view.ts': takes(share),
    // A CSS string escapes a backslash as JSON does.
    'work/src/sheet.css': `.a { background: url(${JSON.stringify(share)}); }\n`,
  });
  for (const module of ['view.ts', 'sheet.css']) {
    const built = await part(home, module);
    // Failed with esbuild's own "Cannot read directory" beside it: the share had been opened.
    assert.deepEqual(
      built.errors.map(({ file, message }) => ({ file, message })),
      [{ file: `src/${module}`, message: refusal(share) }],
    );
  }
});

test('a draft still takes its own files, its kit, its icons and installed packages', async () => {
  const home = project({
    ...REACT,
    'tsconfig.json': JSON.stringify({
      compilerOptions: { paths: { '@icons/*': ['./design/icons/*'] } },
    }),
    'design/icons/all.ts': "export const Check = 'icon-check';\n",
    'kit/index.ts': "export const kit = 'kit-entry';\n",
    'node_modules/esm-lib/package.json': '{ "name": "esm-lib", "version": "1.0.0" }\n',
    'node_modules/esm-lib/index.js': 'export const size = 3;\n',
    'node_modules/esm-lib/look.css': '.from-package { margin: 0; }\n',
    'node_modules/esm-lib/base.css': '.base-of-package { margin: 0; }\n',
    'work/src/part.ts': "export const own = 'own-module';\n",
    'work/src/data.json': '{ "says": "own-data" }\n',
    'work/src/dot.png': 'dot',
    'work/src/sheet.css':
      "@import 'esm-lib/base.css';\n.own-sheet { background: url(./dot.png); }\n",
    'work/src/view.ts': [
      "import { marker } from 'react';",
      "import { size } from 'esm-lib';",
      "import 'esm-lib/look.css';",
      "import { kit } from '@kit';",
      "import { Check } from '@icons/all';",
      "import { own } from './part.ts';",
      "import data from './data.json';",
      "import './sheet.css';",
      'console.log(marker, size, kit, Check, own, data.says);',
      '',
    ].join('\n'),
  });
  const built = await part(home, 'view.ts', { icons: '@icons/all' });
  assert.deepEqual(built.errors, []);
  for (const text of ['own-module', 'own-data']) assert.ok(built.js.includes(text), text);
  for (const text of ['.own-sheet', 'url(data:image/png', '.base-of-package']) {
    assert.ok(built.css.includes(text), text);
  }
  assert.deepEqual(
    built.outside.map((file) => `${basename(dirname(file))}/${basename(file)}`).sort(),
    ['esm-lib/index.js', 'esm-lib/look.css', 'icons/all.ts', 'kit/index.ts', 'react/index.js'],
  );
});

test("a draft's sheet loads its own sheets and nothing outside the draft", async () => {
  // A space and a letter that a `file:` address writes encoded, above the draft and inside it.
  const folder = 'moje łatki';
  const own = `${folder}/work/src`;
  const home = project({
    'private.scss': `.${PLANTED} { color: red; }\n`,
    [`${own}/view.ts`]: "import './index.scss';\n",
    [`${own}/${folder}/_part.scss`]: '$ink: #123456;\n.part { margin: 0; }\n',
    [`${own}/group/_index.scss`]: '.group { margin: 0; }\n',
    [`${own}/plain.css`]: '.plain { margin: 0; }\n',
    [`${own}/old.sass`]: '.old\n  margin: 0\n',
  });
  const work = join(home, folder, 'work');
  /** `text` as the draft's sheet, compiled both ways: alone, and imported by a module. */
  const bothWays = async (text: string) => {
    const file = writeFile(home, `${own}/index.scss`, text);
    return [
      await styles.compile([file], work, join(work, 'src')),
      await part(join(home, folder), 'view.ts', { project: undefined }),
    ];
  };

  const good = [
    `@use '${folder}/part' as part;`,
    "@use 'group';",
    "@use 'plain';",
    "@use 'old';",
    '.own { color: part.$ink; }',
    '',
  ].join('\n');
  for (const { css, errors } of await bothWays(good)) {
    assert.deepEqual(errors, []);
    for (const text of ['.part', '.group', '.plain', '.old', '#123456']) {
      assert.ok(css.includes(text), text);
    }
  }

  const computed = [
    "@use 'sass:meta';",
    "$up: '../../../';",
    ".a { @include meta.load-css($up + 'private'); }",
    '',
  ].join('\n');
  const refused: [string, number][] = [
    ["@use '../../../private';\n", 1],
    ["@use '//127.0.0.1/kitvas/x';\n", 1],
    [computed, 3],
  ];
  for (const [text, line] of refused) {
    for (const { css, errors } of await bothWays(text)) {
      assert.deepEqual(
        errors.map((error) => [error.source, error.file, error.line, error.message]),
        [['styles', 'src/index.scss', line, "Can't find stylesheet to import."]],
        text,
      );
      assert.ok(!css.includes(PLANTED), text);
    }
  }
});
