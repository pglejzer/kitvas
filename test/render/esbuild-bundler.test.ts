import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { refreshRender } from '../../client/frame/refresh/refresh.ts';
import { createEsbuildBundler } from '../../src/render/adapters/esbuild-bundler.ts';
import { createSassPipeline } from '../../src/render/adapters/sass-pipeline.ts';
import { readSites } from '../../src/render/domain/sites.ts';
import type { BundleInput } from '../../src/render/index.ts';
import { PLUGIN_ROOT } from '../../src/shared/index.ts';
import { JSX_RUNTIME, REFRESH_PROLOGUE } from '../helpers/draft/render.ts';
import { tempDir } from '../helpers/tmp.ts';
import { FakeDocument } from './helpers/fake-dom.ts';
import { at } from './helpers/json.ts';
import { tempProject, writeFile } from './helpers/temp-project.ts';

/** A React of the project's own that no real React prints: proof of where the alias points. */
const PROJECT_REACT: Record<string, string> = {
  'node_modules/react/package.json':
    '{ "name": "react", "version": "18.3.1", "type": "module", "main": "index.js" }\n',
  'node_modules/react/index.js': 'export const marker = "project-react-18";\n',
  'node_modules/react-dom/package.json':
    '{ "name": "react-dom", "version": "18.3.1", "type": "module", "main": "index.js" }\n',
  'node_modules/react-dom/index.js': 'export const flushSync = (run) => run();\n',
};

const STYLES: Record<string, string> = {
  'work/Button.module.css': '.primary {\n  color: red;\n}\n',
  'work/Card.module.scss': '$pad: 4px;\n.card {\n  padding: $pad;\n}\n',
  'work/plain.css': '@font-face {\n  font-family: Brand;\n  src: url(./brand.woff2);\n}\n',
  'work/legacy.scss': [
    '@use "sass:math";',
    '@use "theme-pkg/vars" as v;',
    '.legacy {',
    '  width: math.div(16px, 2);',
    '  gap: v.$gap;',
    '}',
    '',
  ].join('\n'),
  'node_modules/theme-pkg/_vars.scss': '$gap: 12px;\n',
  'work/broken.scss': '.a {\n  color: $nope;\n}\n',
};

const ENTRY = [
  "import { marker } from 'react';",
  "import button from './Button.module.css';",
  "import card from './Card.module.scss';",
  "import './plain.css';",
  "import './legacy.scss';",
  'console.log(marker, button.primary, card.card, import.meta.env.DEV, process.env.API_URL);',
  '',
].join('\n');

function tools(withScss = true) {
  const roots = [PLUGIN_ROOT];
  const styles = createSassPipeline({ roots });
  const bundler = createEsbuildBundler({
    roots,
    jsxRuntime: JSX_RUNTIME,
    ...(withScss ? { sass: styles } : {}),
  });
  const close = async (): Promise<void> => {
    await bundler.dispose();
    await styles.dispose();
  };
  return { bundler, close };
}

/** A build in `<project>/work`. The folder must exist: esbuild resolves nothing from a missing one. */
function input(project: string, source: string, withProject = true): BundleInput {
  const workingDir = join(project, 'work');
  mkdirSync(workingDir, { recursive: true });
  return {
    workingDir,
    entry: { name: 'entry.tsx', source },
    alias: {},
    ...(withProject ? { project } : {}),
  };
}

test('one build gives the script and the CSS of every style the modules import', async () => {
  const project = tempProject([], { ...PROJECT_REACT, ...STYLES });
  writeFile(project, 'work/brand.woff2', 'abc');
  const { bundler, close } = tools();
  try {
    const result = await bundler.bundle(input(project, ENTRY));
    assert.deepEqual(result.errors, []);
    // React comes from the project when it has one.
    assert.ok(result.js.includes('project-react-18'));
    // CSS Modules: the scoped name in the script matches the sheet.
    assert.ok(result.js.includes('Button_primary'));
    assert.ok(result.css.includes('.Button_primary'));
    assert.ok(result.css.includes('.Card_module_card'));
    assert.ok(result.css.includes('padding: 4px'));
    // Sass: modules of its own and packages from the project's node_modules.
    assert.ok(result.css.includes('width: 8px'));
    assert.ok(result.css.includes('gap: 12px'));
    // A font a sheet refers to is inlined. esbuild writes short text bytes as they are and binary
    // ones in base64, so only the data URL's start is fixed.
    assert.match(result.css, /url\(data:font\/woff2[,;]/);
    // Code written for Vite reads import.meta.env and process.env without crashing.
    // esbuild keeps a `// <define:import.meta.env>` comment; no read of it is left in the code.
    assert.doesNotMatch(result.js, /import\.meta\.env\./);
    assert.ok(result.js.includes('"development"'));
  } finally {
    await close();
  }
});

test("the project's public variables from its env files are in the bundle, its secrets never", async () => {
  const project = tempProject([], {
    '.env': 'NEXT_PUBLIC_APP_URL=http://localhost:3000\nAPI_SECRET=s3cr3t-value\n',
    '.env.local': 'VITE_API=https://api.example.test\n',
  });
  const { bundler, close } = tools();
  const source = [
    'const { NEXT_PUBLIC_APP_URL: url } = process.env;',
    'console.log(url, process.env.NEXT_PUBLIC_APP_URL, import.meta.env.VITE_API, process.env.API_SECRET);',
    '',
  ].join('\n');
  try {
    const result = await bundler.bundle(input(project, source));
    assert.deepEqual(result.errors, []);
    assert.ok(result.js.includes('http://localhost:3000'));
    assert.ok(result.js.includes('https://api.example.test'));
    assert.ok(!result.js.includes('s3cr3t-value'));
    // Outside a project there are no env files to read.
    const outside = await bundler.bundle(input(project, source, false));
    assert.ok(!outside.js.includes('http://localhost:3000'));
  } finally {
    await close();
  }
});

test('without a project, or in a project without React, React is the copy kitvas ships', async () => {
  const project = tempProject([], PROJECT_REACT);
  const plain = tempProject([]);
  const { bundler, close } = tools();
  const source = "import { marker } from 'react';\nconsole.log(marker);\n";
  try {
    const outside = await bundler.bundle(input(project, source, false));
    assert.deepEqual(outside.errors, []);
    assert.ok(!outside.js.includes('project-react-18'));
    const without = await bundler.bundle(input(plain, source));
    assert.deepEqual(without.errors, []);
    assert.ok(!without.js.includes('project-react-18'));
    assert.equal(without.css, '');
  } finally {
    await close();
  }
});

test('a build in a folder reached through a link names its entry as in any other folder', async () => {
  const project = tempProject([]);
  const linked = join(tempDir(), 'link');
  symlinkSync(project, linked, process.platform === 'win32' ? 'junction' : 'dir');
  const { bundler, close } = tools();
  try {
    const built = await bundler.bundle(input(linked, 'console.log(<p>Hi</p>);\n'));
    assert.deepEqual(built.errors, []);
    // Failed while the entry's name climbed out of the linked folder: `../../…/entry.tsx`.
    assert.match(built.js, /fileName: "entry\.tsx"/);
  } finally {
    await close();
  }
});

test('a package that imports one the project did not install fails only where that one is used', async () => {
  const project = tempProject([], {
    'node_modules/lib-a/package.json':
      '{ "name": "lib-a", "type": "module", "main": "index.js" }\n',
    'node_modules/lib-a/index.js': [
      "import Chart from 'not-there';",
      "export const safe = () => 'ok';",
      'export const needs = () => new Chart();',
      '',
    ].join('\n'),
  });
  const { bundler, close } = tools();
  try {
    const source = [
      "import { safe, needs } from 'lib-a';",
      'let thrown = null;',
      'try { needs(); } catch (error) { thrown = error.message; }',
      'globalThis.out = [safe(), thrown];',
      '',
    ].join('\n');
    // Failed while one import nothing answers stopped the whole bundle.
    const built = await bundler.bundle(input(project, source));
    assert.deepEqual(built.errors, []);
    const context: { out?: unknown } = {};
    runInNewContext(built.js, context);
    assert.equal(
      JSON.stringify(context.out),
      JSON.stringify(['ok', 'not-there is not installed in the project']),
    );
    // The person's own import of it stays an error.
    const own = await bundler.bundle(input(project, "import 'not-there';\n"));
    assert.match(own.errors[0]?.message ?? '', /not-there/);
  } finally {
    await close();
  }
});

test('a package that has the missing one in its own node_modules gets it, the other gets the stand-in', async () => {
  const lib = (name: string): Record<string, string> => ({
    [`node_modules/${name}/package.json`]: `{ "name": "${name}", "type": "module", "main": "index.js" }\n`,
    [`node_modules/${name}/index.js`]: [
      "import dep from 'not-there';",
      `export const read = () => ['${name}', dep];`,
      '',
    ].join('\n'),
  });
  const project = tempProject([], {
    ...lib('lib-a'),
    ...lib('lib-b'),
    'node_modules/lib-b/node_modules/not-there/package.json':
      '{ "name": "not-there", "type": "module", "main": "index.js" }\n',
    'node_modules/lib-b/node_modules/not-there/index.js': "export default 'real';\n",
  });
  const { bundler, close } = tools();
  try {
    const source = [
      "import { read as a } from 'lib-a';",
      "import { read as b } from 'lib-b';",
      'let thrown = null;',
      'try { String(a()[1]); } catch (error) { thrown = error.message; }',
      'globalThis.out = [b(), thrown];',
      '',
    ].join('\n');
    const built = await bundler.bundle(input(project, source));
    assert.deepEqual(built.errors, []);
    const context: { out?: unknown } = {};
    runInNewContext(built.js, context);
    assert.equal(
      JSON.stringify(context.out),
      JSON.stringify([['lib-b', 'real'], 'not-there is not installed in the project']),
    );
  } finally {
    await close();
  }
});

test('a package of type module that imports a CommonJS one gets its whole exports object, as Node gives it', async () => {
  const project = tempProject([], {
    'node_modules/cjs-lib/package.json': '{ "name": "cjs-lib", "main": "index.js" }\n',
    'node_modules/cjs-lib/index.js': "exports.__esModule = true;\nexports.default = 'inner';\n",
    'node_modules/lib-outer/package.json': '{ "name": "lib-outer", "main": "index.js" }\n',
    'node_modules/lib-outer/index.js': "export { read } from 'lib-a';\n",
    'node_modules/lib-a/package.json':
      '{ "name": "lib-a", "type": "module", "main": "index.js" }\n',
    'node_modules/lib-a/index.js': [
      "import whole from 'cjs-lib';",
      "import Chart from 'not-there';",
      'export const read = () => whole.default;',
      'export const needs = () => new Chart();',
      '',
    ].join('\n'),
  });
  const { bundler, close } = tools();
  try {
    const source = ["import { read } from 'lib-outer';", 'globalThis.out = read();', ''].join('\n');
    const built = await bundler.bundle(input(project, source));
    assert.deepEqual(built.errors, []);
    const context: { out?: unknown } = {};
    runInNewContext(built.js, context);
    assert.equal(context.out, 'inner');
  } finally {
    await close();
  }
});

test('React hoisted into a parent workspace is the project copy', async () => {
  const parent = tempProject([], PROJECT_REACT);
  writeFile(parent, 'package.json', '{ "name": "root", "private": true, "workspaces": ["app"] }\n');
  const app = join(parent, 'app');
  writeFile(app, 'package.json', '{ "name": "app", "private": true }\n');
  const { bundler, close } = tools();
  const source = "import { marker } from 'react';\nconsole.log(marker);\n";
  try {
    const result = await bundler.bundle(input(app, source));
    assert.deepEqual(result.errors, []);
    assert.ok(result.js.includes('project-react-18'));
  } finally {
    await close();
  }
});

test('a Sass import is found in a parent workspace node_modules', async () => {
  const parent = tempProject([], {
    'node_modules/theme-pkg/_vars.scss': '$gap: 12px;\n',
    'package.json': '{ "name": "root", "private": true, "workspaces": ["app"] }\n',
  });
  const app = join(parent, 'app');
  writeFile(app, 'package.json', '{ "name": "app", "private": true }\n');
  writeFile(app, 'work/legacy.scss', '@use "theme-pkg/vars" as v;\n.a { gap: v.$gap; }\n');
  const { bundler, close } = tools();
  try {
    const result = await bundler.bundle(input(app, "import './legacy.scss';\n"));
    assert.deepEqual(result.errors, []);
    assert.ok(result.css.includes('gap: 12px'));
  } finally {
    await close();
  }
});

test('a project tsconfig with classic JSX still gives dev JSX and keeps its paths', async () => {
  const project = tempProject([], {
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        jsx: 'react',
        jsxFactory: 'h',
        paths: { '@/*': ['./src/*'] },
      },
    }),
    'src/lib/utils.ts': 'export const aliasMarker = "alias-resolved";\n',
    'work/Page.tsx': [
      "import { aliasMarker } from '@/lib/utils';",
      'export const page = <div title={aliasMarker}>Hi</div>;',
      '',
    ].join('\n'),
  });
  const { bundler, close } = tools();
  try {
    const result = await bundler.bundle(
      input(project, "import { page } from './Page';\nconsole.log(page);\n"),
    );
    assert.deepEqual(result.errors, []);
    assert.ok(result.js.includes('jsxDEV'));
    assert.ok(!result.js.includes('h("div"'));
    assert.ok(result.js.includes('alias-resolved'));
    const written = readFileSync(
      join(project, 'work', 'build', 'json', 'tsconfig.esbuild.json'),
      'utf8',
    );
    assert.ok(written.includes('"react-jsxdev"'));
    assert.ok(written.includes('"kitvas-jsx"'));
    assert.ok(!written.includes('\\'));
  } finally {
    await close();
  }
});

test('a Sass error is a styles error at its place in the file', async () => {
  const project = tempProject([], STYLES);
  const { bundler, close } = tools();
  try {
    const result = await bundler.bundle(input(project, "import './broken.scss';\n"));
    assert.equal(result.js, '');
    assert.equal(result.css, '');
    assert.equal(result.errors.length, 1);
    const [error] = result.errors;
    assert.deepEqual(
      { source: error?.source, file: error?.file, line: error?.line, column: error?.column },
      { source: 'styles', file: 'broken.scss', line: 2, column: 10 },
    );
    assert.match(error?.message ?? '', /Undefined variable/);
  } finally {
    await close();
  }
});

test('without a Sass compiler an imported .scss file is a bundle error', async () => {
  const project = tempProject([], STYLES);
  const { bundler, close } = tools(false);
  try {
    const result = await bundler.bundle(input(project, "import './legacy.scss';\n"));
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]?.source, 'bundle');
  } finally {
    await close();
  }
});

const LOOKUP_FILES: Record<string, string> = {
  ...PROJECT_REACT,
  'node_modules/theme-pkg/_vars.scss': '$gap: 12px;\n',
  'src/shared/marker.ts': 'export const baseMarker = "base-folder";\n',
  'src/style/_space.scss': '$pad: 24px;\n',
  'design/tokens/names.ts': 'export const aliasMarker = "declared-alias";\n',
  'design/tokens/_ink.scss': '$ink: #123456;\n',
  'work/page.ts': "export { baseMarker as Page } from 'shared/marker';\n",
  'work/card.scss': [
    '@use "style/space" as space;',
    '@use "~tokens/ink" as ink;',
    '@use "theme-pkg/vars" as v;',
    '.card {',
    '  padding: space.$pad;',
    '  color: ink.$ink;',
    '  gap: v.$gap;',
    '}',
    '',
  ].join('\n'),
};

const LOOKUP_ENTRY = [
  "import { marker } from 'react';",
  "import { baseMarker } from 'shared/marker';",
  "import { aliasMarker } from '~tokens/names';",
  "import './card.scss';",
  'console.log(marker, baseMarker, aliasMarker);',
  '',
].join('\n');

const TOKENS_ALIAS = { roots: [], alias: { '~tokens': 'design/tokens' }, types: [] };

test("scripts and Sass find a project's files as its tsconfig and its kit say", async () => {
  const project = tempProject([], {
    ...LOOKUP_FILES,
    'tsconfig.json': JSON.stringify({ compilerOptions: { baseUrl: 'src' } }),
  });
  const { bundler, close } = tools();
  try {
    const result = await bundler.bundle({
      ...input(project, LOOKUP_ENTRY),
      resolve: TOKENS_ALIAS,
    });
    assert.deepEqual(result.errors, []);
    // The base folder of the tsconfig and the name the kit declares, in scripts and in Sass.
    assert.ok(result.js.includes('base-folder'));
    assert.ok(result.js.includes('declared-alias'));
    assert.ok(result.css.includes('padding: 24px'));
    assert.ok(result.css.includes('color: #123456'));
    // Packages are still found in node_modules, React still by kitvas's alias.
    assert.ok(result.css.includes('gap: 12px'));
    assert.ok(result.js.includes('project-react-18'));
  } finally {
    await close();
  }
});

test('a project with no tsconfig is described by its kit alone', async () => {
  const project = tempProject([], LOOKUP_FILES);
  const written = join(project, 'work', 'build', 'json', 'tsconfig.esbuild.json');
  const { bundler, close } = tools();
  try {
    // Nothing says where `shared/marker` is: no tsconfig of kitvas is written, the build stops.
    const bare = await bundler.bundle(input(project, LOOKUP_ENTRY));
    assert.match(bare.errors[0]?.message ?? '', /Could not resolve "shared\/marker"/);
    assert.ok(!existsSync(written));

    const resolve = { ...TOKENS_ALIAS, roots: ['src'] };
    const result = await bundler.bundle({ ...input(project, LOOKUP_ENTRY), resolve });
    assert.deepEqual(result.errors, []);
    assert.ok(result.js.includes('base-folder'));
    assert.ok(result.css.includes('padding: 24px'));
    const config = readFileSync(written, 'utf8');
    assert.ok(!config.includes('"extends"'));
    assert.ok(config.includes('/src/*'));
    assert.ok(!config.includes('\\'));

    // `kit exports` reads the same record, and writes nothing into the project.
    const home = project.split('\\').join('/');
    const names = await bundler.exportNames({
      workingDir: project,
      modules: [`${home}/design/tokens/names.ts`, `${home}/work/page.ts`],
      project,
      resolve,
    });
    assert.deepEqual(names, { names: ['Page', 'aliasMarker'], errors: [] });
    assert.deepEqual(readdirSync(join(project, 'work')).sort(), ['build', 'card.scss', 'page.ts']);
  } finally {
    await close();
  }
});

/** React is CommonJS (kitvas's copy, as the project has none); the others are ES modules. */
const PARTS_FILES: Record<string, string> = {
  'node_modules/esm-kit/package.json': '{ "name": "esm-kit", "version": "1.0.0" }\n',
  'node_modules/esm-kit/index.js':
    'export default (text) => "<" + text + ">";\nexport const size = 3;\n',
  'kit/label.ts': [
    "import { version } from 'react';",
    "export default 'kit-label';",
    'export const tone = typeof version;',
    '',
  ].join('\n'),
  'work/src/view.ts': "export const own = 'own-module';\n",
};

const PARTS_ENTRY = [
  "import React, { useState } from 'react';",
  "import badge, { size } from 'esm-kit';",
  "import label, { tone } from '../kit/label.ts';",
  "import { own } from './src/view.ts';",
  'console.log(typeof React.createElement, typeof useState, badge(label), size, tone, own);',
  '',
].join('\n');

test('a draft part takes what it imports from outside its folder from the vendor part', async () => {
  const project = tempProject([], PARTS_FILES);
  const { bundler, close } = tools();
  try {
    const own = join(project, 'work', 'src');
    const part = await bundler.draftPart({ ...input(project, PARTS_ENTRY), own, icons: null });
    assert.deepEqual(part.errors, []);
    const named = part.outside.map((file) => `${basename(dirname(file))}/${basename(file)}`);
    assert.deepEqual(named.sort(), ['esm-kit/index.js', 'kit/label.ts', 'react/index.js']);
    assert.ok(part.js.includes('own-module'));
    for (const outside of ['kit-label', 'size = 3', 'react.development.js']) {
      assert.ok(!part.js.includes(outside), outside);
    }

    const vendor = await bundler.vendorPart({
      workingDir: join(project, 'work'),
      alias: {},
      project,
      modules: part.outside,
      key: 'k1',
      prologue: REFRESH_PROLOGUE,
    });
    assert.deepEqual(vendor.errors, []);
    // One React: the kit file's import and the draft's lead to the same module.
    assert.ok(vendor.js.includes('require_react_development'));
    assert.ok(!vendor.js.includes('require_react_development2'));

    // The two scripts of a page, in their order: the CommonJS default and names, the ES default.
    const logged: unknown[][] = [];
    const page = { console: { log: (...values: unknown[]) => logged.push(values) } };
    runInNewContext(vendor.js, page);
    assert.equal(at(Reflect.get(page, '__KITVAS_VENDOR__'), 'key'), 'k1');
    runInNewContext(part.js, page);
    assert.deepEqual(logged, [['function', 'function', '<kit-label>', 3, 'string', 'own-module']]);
  } finally {
    await close();
  }
});

const ICON_FILES: Record<string, string> = {
  'node_modules/icon-kit/package.json':
    '{ "name": "icon-kit", "version": "1.0.0", "type": "module", "sideEffects": false, "main": "index.js" }\n',
  'node_modules/icon-kit/index.js': [
    "export { Add } from './add.js';",
    "export { Close } from './close.js';",
    "export { Edit } from './edit.js';",
    '',
  ].join('\n'),
  'node_modules/icon-kit/add.js': "export const Add = () => 'glyph-add';\n",
  'node_modules/icon-kit/close.js': "export const Close = () => 'glyph-close';\n",
  'node_modules/icon-kit/edit.js': "export const Edit = () => 'glyph-edit';\n",
  'work/src/one.ts': "import { Add } from 'icon-kit';\nexport const one = Add();\n",
  'work/src/two.ts': [
    "import { Close as Shut, Gone } from 'icon-kit';",
    'export const two = Shut();',
    'export const gone = typeof Gone;',
    '',
  ].join('\n'),
  'work/src/all.ts':
    "import * as all from 'icon-kit';\nexport const count = Object.keys(all).length;\n",
};

test('the vendor part holds the icons a draft names, and all of them for a namespace', async () => {
  const project = tempProject([], ICON_FILES);
  const { bundler, close } = tools();
  /** Both parts of a page whose entry is `lines`, run in their order. */
  const page = async (...lines: string[]) => {
    const own = join(project, 'work', 'src');
    const source = `${lines.join('\n')}\n`;
    const part = await bundler.draftPart({ ...input(project, source), own, icons: 'icon-kit' });
    assert.deepEqual(part.errors, []);
    const vendor = await bundler.vendorPart({
      workingDir: join(project, 'work'),
      alias: {},
      project,
      modules: part.outside,
      key: 'k1',
      prologue: REFRESH_PROLOGUE,
      ...(part.icons === undefined ? {} : { icons: part.icons }),
    });
    assert.deepEqual(vendor.errors, []);
    const logged: unknown[][] = [];
    const window = { console: { log: (...values: unknown[]) => logged.push(values) } };
    runInNewContext(vendor.js, window);
    runInNewContext(part.js, window);
    return { part, vendor: vendor.js, logged };
  };
  try {
    const used = await page(
      "import { one } from './src/one.ts';",
      "import { gone, two } from './src/two.ts';",
      'console.log(one, two, gone);',
    );
    assert.deepEqual(used.part.icons, {
      file: used.part.outside[0],
      names: ['Add', 'Close', 'Gone'],
    });
    assert.ok(used.vendor.includes('glyph-add'));
    assert.ok(used.vendor.includes('glyph-close'));
    assert.ok(!used.vendor.includes('glyph-edit'));
    assert.deepEqual(used.logged, [['glyph-add', 'glyph-close', 'undefined']]);

    const whole = await page(
      "import { one } from './src/one.ts';",
      "import { count } from './src/all.ts';",
      'console.log(one, count);',
    );
    assert.equal(whole.part.icons, undefined);
    assert.ok(whole.vendor.includes('glyph-edit'));
    assert.deepEqual(whole.logged, [['glyph-add', 3]]);
  } finally {
    await close();
  }
});

test('keeps the ids of a file with an element on line 1000', async () => {
  const { bundler, close } = tools();
  try {
    const source = `${'\n'.repeat(998)}export const Lines = () => (\n  <div>\n    <p>late</p>\n  </div>\n);\n`;
    const code = await bundler.transform(source, 'Lines.tsx');
    const sites = readSites(code ?? '');
    assert.ok(sites, 'the elements of the file can be read');
    assert.ok(sites.some((site) => site.line === 1000));
  } finally {
    await close();
  }
});

test('builds a key written after a spread', async () => {
  const row = (name: string): string =>
    [
      `export const ${name} = ({ ids, rest }: { ids: string[]; rest: object }) => (`,
      '  <ul>{ids.map((id) => <li {...rest} key={id}>{id}</li>)}</ul>',
      ');',
      '',
    ].join('\n');
  const project = tempProject([], {
    'work/kit/Row.tsx': row('Row'),
    'work/sections/Hero.tsx': row('Hero'),
  });
  const { bundler, close } = tools();
  try {
    const entry = [
      "import { Row } from './kit/Row.tsx';",
      "import { Hero } from './sections/Hero.tsx';",
      'console.log(Row, Hero);',
      '',
    ].join('\n');
    const result = await bundler.bundle(input(project, entry));
    assert.deepEqual(result.errors, []);
    assert.ok(result.js.includes('createElement'));
  } finally {
    await close();
  }
});

/** A counter in the draft's own folder, with `extra` as one more line of its body. */
const countTsx = (label: string, extra?: string): string =>
  [
    "import { useState } from 'react';",
    '',
    'export function Count() {',
    '  const [count, setCount] = useState(0);',
    ...(extra === undefined ? [] : [extra]),
    '  (globalThis as { bump?: () => void }).bump = () => setCount((value) => value + 1);',
    `  return <p>${label} {count}</p>;`,
    '}',
    '',
  ].join('\n');

/** Mounts the counter on the container the test hands over; `flush` commits an update at once. */
const COUNT_ENTRY = [
  "import { flushSync } from 'react-dom';",
  "import { createRoot } from 'react-dom/client';",
  "import { Count } from './src/Count.tsx';",
  '',
  'const page = globalThis as {',
  '  mount?: (container: Element) => void;',
  '  flush?: (run: () => void) => void;',
  '};',
  'page.flush = (run) => flushSync(run);',
  'page.mount = (container) => {',
  '  const root = createRoot(container);',
  '  flushSync(() => root.render(<Count />));',
  '};',
  '',
].join('\n');

test('a draft part run again is refreshed in place: state stays until the hooks change', async () => {
  const project = tempProject([], { 'work/src/Count.tsx': countTsx('Count') });
  const { bundler, close } = tools();
  try {
    const own = join(project, 'work', 'src');
    /** The draft part of the counter as the disk has it now. */
    const draftPart = async () => {
      const part = await bundler.draftPart({ ...input(project, COUNT_ENTRY), own, icons: null });
      assert.deepEqual(part.errors, []);
      return part;
    };
    const first = await draftPart();
    const vendor = await bundler.vendorPart({
      workingDir: join(project, 'work'),
      alias: {},
      project,
      modules: first.outside,
      key: 'k1',
      prologue: REFRESH_PROLOGUE,
    });
    assert.deepEqual(vendor.errors, []);

    // A page with no DOM of its own: React reaches the test's document through the container.
    const said: string[] = [];
    const note = (...values: unknown[]): void => {
      said.push(values.map(String).join(' '));
    };
    const page = {
      console: { error: note, warn: note, info: note, log: note },
      setTimeout,
      clearTimeout,
      queueMicrotask,
      window: { event: undefined },
    };
    const doc = new FakeDocument();
    const container = doc.body.appendChild(doc.createElement('div'));
    /** Calls what the draft part left on the page under `name`. */
    const call = (name: string, ...values: unknown[]): void => {
      const fn: unknown = Reflect.get(page, name);
      assert.equal(typeof fn, 'function', name);
      (fn as (...args: unknown[]) => unknown)(...values);
    };
    const shows = (text: string): void => {
      assert.equal(container.textContent, text, said.join('\n'));
    };

    runInNewContext(vendor.js, page);
    runInNewContext(first.js, page);
    call('mount', container);
    shows('Count 0');
    call('flush', () => call('bump'));
    shows('Count 1');

    // A text edit: the counter calls the same hooks, so it keeps its count.
    writeFile(project, 'work/src/Count.tsx', countTsx('Clicks'));
    runInNewContext((await draftPart()).js, page);
    refreshRender(container, undefined, page);
    shows('Clicks 1');

    // One hook more: React starts the counter again.
    writeFile(project, 'work/src/Count.tsx', countTsx('Taps', '  useState(false);'));
    runInNewContext((await draftPart()).js, page);
    refreshRender(container, undefined, page);
    shows('Taps 0');
  } finally {
    await close();
  }
});

test('a module a page loads with import() says that it is one, as in a browser', async () => {
  const project = tempProject([], { 'work/part.ts': "export default 'the part';\n" });
  const { bundler, close } = tools();
  try {
    const built = await bundler.bundle(
      input(project, "globalThis.part = import('./part.ts');\n", false),
    );
    assert.deepEqual(built.errors, []);
    const page: { part?: Promise<object> } = {};
    runInNewContext(built.js, page);
    // A library that loads a component this way takes its `default` by this mark.
    assert.equal(String(await page.part), '[object Module]');
  } finally {
    await close();
  }
});
