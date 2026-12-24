import assert from 'node:assert/strict';
import { mkdirSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { type BundleInput, RUNTIME_FILES } from '../../../src/render/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME, REFRESH_PROLOGUE } from '../../helpers/draft/render.ts';
import { tempProject } from '../helpers/temp-project.ts';

/** Packages that reach Vue in three ways: by its name, by its renderer's and by `require`. */
const FILES: Record<string, string> = {
  'node_modules/lib-a/package.json': '{ "name": "lib-a", "type": "module", "main": "index.js" }\n',
  'node_modules/lib-a/index.js': [
    "import { getCurrentInstance } from 'vue';",
    "import { onMounted } from '@vue/runtime-core';",
    "import { h } from '@vue/runtime-dom';",
    "import old from 'lib-old';",
    "export const Thing = { setup: () => (onMounted(() => old), () => h('p', getCurrentInstance())) };",
    'export const flag = typeof __VUE_OPTIONS_API__;',
    '',
  ].join('\n'),
  'node_modules/lib-old/package.json': '{ "name": "lib-old", "main": "index.js" }\n',
  'node_modules/lib-old/index.js': "exports.made = require('vue').ref(1);\n",
};

const PAGE = [
  "import { onReact } from 'kitvas-vue';",
  "import { flag, Thing } from 'lib-a';",
  'const Shown = onReact(Thing);',
  'console.log(<Shown />, flag);',
  '',
].join('\n');

const VUE_RUNTIME = 'client/vue/vue.ts';

function input(project: string, source: string): BundleInput {
  const workingDir = join(project, 'work');
  mkdirSync(workingDir, { recursive: true });
  return { workingDir, entry: { name: 'entry.tsx', source }, alias: {}, project };
}

/** How often a bundle holds a file; esbuild writes each module's path above its code. */
const copies = (js: string, file: string): number =>
  js.split('\n').filter((line) => line.trim().startsWith('// ') && line.endsWith(file)).length;

/** Vue's renderer is in the bundle once, and its CommonJS build is not. */
function oneVue(js: string): void {
  assert.equal(copies(js, 'runtime-core.esm-bundler.js'), 1);
  assert.equal(copies(js, 'runtime-core.cjs.js'), 0);
}

test("in a page a package's vue is the one that runs on React, over the project's", async () => {
  const project = tempProject(['vue'], FILES);
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const page = await bundler.bundle(input(project, PAGE));
    assert.deepEqual(page.errors, []);
    assert.equal(copies(page.js, VUE_RUNTIME), 1);
    assert.equal(copies(page.js, 'client/vue/own-jsx.ts'), 0);
    // `client/vue/vue.ts` asks for `vue` too: it gets the project's, never itself.
    oneVue(page.js);
    assert.ok(!page.js.includes('typeof __VUE_OPTIONS_API__'));
  } finally {
    await bundler.dispose();
  }
});

test("in a page Vue draws itself every vue is the project's, and JSX makes its nodes", async () => {
  const project = tempProject(['vue'], FILES);
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const own = await bundler.bundle({ ...input(project, PAGE), vue: 'own' });
    assert.deepEqual(own.errors, []);
    assert.equal(copies(own.js, VUE_RUNTIME), 0);
    assert.ok(copies(own.js, 'client/vue/own-jsx.ts') > 0);
    assert.equal(copies(own.js, 'client/jsx/jsx-dev-runtime.ts'), 0);
    oneVue(own.js);
  } finally {
    await bundler.dispose();
  }
});

test("an application's router keeps its address in memory, never in the page's own", async () => {
  const project = tempProject(['vue'], {
    'node_modules/vue-router/package.json':
      '{ "name": "vue-router", "type": "module", "main": "index.js" }\n',
    'node_modules/vue-router/index.js': [
      "export const createMemoryHistory = () => 'in memory';",
      "export const createWebHistory = () => 'in the address';",
      "export const createWebHashHistory = () => 'after the hash';",
      "export const createRouter = ({ history }) => ['router', history];",
      '',
    ].join('\n'),
  });
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  const source = [
    "import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router';",
    'console.log([createWebHistory(), createWebHashHistory()].map((history) => createRouter({ history })));',
    '',
  ].join('\n');
  try {
    for (const vue of [undefined, 'own'] as const) {
      const page = await bundler.bundle({ ...input(project, source), ...(vue && { vue }) });
      assert.deepEqual(page.errors, []);
      assert.ok(page.js.includes("'in memory'") || page.js.includes('"in memory"'));
      assert.doesNotMatch(page.js, /in the address|after the hash/);
      assert.match(page.js, /"router"/);
    }
  } finally {
    await bundler.dispose();
  }
});

test('a project with no vue gets none of its names and flags', async () => {
  const project = tempProject([]);
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const flag = await bundler.bundle(input(project, 'console.log(typeof __VUE_OPTIONS_API__);\n'));
    assert.ok(flag.js.includes('typeof __VUE_OPTIONS_API__'));
    const named = await bundler.bundle(input(project, "import 'kitvas-vue';\n"));
    assert.match(named.errors[0]?.message ?? '', /Could not resolve "kitvas-vue"/);
  } finally {
    await bundler.dispose();
  }
});

test('what a module of a Vue package exports is read as a page has it', async () => {
  const project = tempProject(['vue'], {
    ...FILES,
    'kit/Shown.ts': [
      "import { onReact } from 'kitvas-vue';",
      "import { Thing } from 'lib-a';",
      'export const Shown = onReact(Thing);',
      '',
    ].join('\n'),
  });
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const modules = [`${project.split('\\').join('/')}/kit/Shown.ts`];
    const names = await bundler.exportNames({ workingDir: project, modules, project });
    assert.deepEqual(names, { names: ['Shown'], errors: [] });
  } finally {
    await bundler.dispose();
  }
});

test("a draft's vue and its kit's lead to one runtime, in the vendor part", async () => {
  const project = tempProject(['vue'], {
    ...FILES,
    'kit/label.ts': "export { Thing } from 'lib-a';\n",
    'work/src/view.ts':
      "import { getCurrentInstance } from 'vue';\nexport const own = getCurrentInstance;\n",
  });
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const entry = [
      "import { Thing } from '../kit/label.ts';",
      "import { own } from './src/view.ts';",
      'console.log(Thing, own);',
      '',
    ].join('\n');
    const part = await bundler.draftPart({
      ...input(project, entry),
      own: join(project, 'work', 'src'),
      icons: null,
    });
    assert.deepEqual(part.errors, []);
    assert.deepEqual(
      part.outside.map((file) => `${basename(dirname(file))}/${basename(file)}`).sort(),
      ['kit/label.ts', 'vue/vue.ts'],
    );
    assert.equal(copies(part.js, VUE_RUNTIME), 0);
    const vendor = await bundler.vendorPart({
      workingDir: join(project, 'work'),
      alias: {},
      project,
      modules: part.outside,
      key: 'k1',
      prologue: REFRESH_PROLOGUE,
    });
    assert.deepEqual(vendor.errors, []);
    assert.equal(copies(vendor.js, VUE_RUNTIME), 1);
    oneVue(vendor.js);
  } finally {
    await bundler.dispose();
  }
});

test('every file that draws a Vue package on React is in the build key', () => {
  const dir = join(PLUGIN_ROOT, 'client', 'vue');
  // The originals' page is no draft and no catalog, and types are in no bundle.
  const outside = ['own.ts', 'own-jsx.ts', 'api.d.ts'].map((name) => join(dir, name));
  const files = readdirSync(dir, { recursive: true })
    .map((name) => join(dir, String(name)))
    .filter((file) => file.endsWith('.ts') && !outside.includes(file));
  const listed = RUNTIME_FILES.filter((file) => file.startsWith(dir));
  assert.deepEqual(listed.sort(), files.sort());
});
