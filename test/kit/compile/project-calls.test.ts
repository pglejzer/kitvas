// The project's own calls of a package's provider functions, and what its application is given, read
// from the files of an invented project on disk.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import {
  folderApplication,
  projectAppUses,
  projectProviderCalls,
} from '../../../src/kit/app/project-calls.ts';
import { tempProject } from '../helpers/project-kit.ts';
import { PACKAGE } from './fixtures.ts';

const calls = (files: Record<string, string>) => {
  const project = tempProject(files);
  const src = `${project.replaceAll('\\', '/')}/src`;
  return { src, found: projectProviderCalls(createProjectFiles(project), project, PACKAGE) };
};

const CONFIG = [
  "import { provideRouter } from '@other/router';",
  `import { provideAcme } from '${PACKAGE}/config';`,
  "import Preset from './theme/preset';",
  "import { unused } from './unused';",
  '',
  'const ripple = true;',
  'const options = { ripple, dense: [1, 2].length > 1 };',
  "const title = 'Shop';",
  '',
  'export const config = {',
  '  providers: [provideRouter([]), provideAcme({ theme: { preset: Preset, options } })],',
  '};',
  '',
].join('\n');

test("a call of the package's provider comes with the import of the preset by its absolute path and the constants it uses", () => {
  const { src, found } = calls({ 'src/app/app.config.ts': CONFIG });

  // Failed while nothing read the project's files: no call was found.
  assert.deepEqual(found, [
    {
      name: 'provideAcme',
      imports: [
        `import { provideAcme } from "${PACKAGE}/config";`,
        // A file beside the call is named by where it is, so a script elsewhere finds it.
        `import Preset from "${src}/app/theme/preset";`,
      ],
      // `options` and, through it, `ripple`, in the file's order; `title` is used by neither.
      consts: ['const ripple = true;', 'const options = { ripple, dense: [1, 2].length > 1 };'],
      call: 'provideAcme({ theme: { preset: Preset, options } })',
    },
  ]);
});

test('a call that holds brackets and quotes of its own is read to the bracket that closes it', () => {
  const text = [
    `import { provideAcme as acme } from '${PACKAGE}';`,
    "export const config = acme({ label: 'a ) b', sizes: [fit('(')], on: () => ({}) });",
    "export const after = ')';",
  ].join('\n');
  const { found } = calls({ 'src/main.ts': text });

  assert.deepEqual(found, [
    {
      // Under the name the package exports, called by the name the file gives it.
      name: 'provideAcme',
      imports: [`import { provideAcme as acme } from "${PACKAGE}";`],
      consts: [],
      call: "acme({ label: 'a ) b', sizes: [fit('(')], on: () => ({}) })",
    },
  ]);
});

test("a call of another package's provider, and a function of the package that is no provider, give nothing", () => {
  const { found } = calls({
    'src/other.ts': [
      "import { provideAcme } from '@other/ng';",
      `import { acmeOptions } from '${PACKAGE}';`,
      // A package whose name only starts as this one's is another package.
      `import { provideLike } from '${PACKAGE}-extras';`,
      'export const config = [provideAcme({}), acmeOptions({}), provideLike({})];',
    ].join('\n'),
  });

  assert.deepEqual(found, []);
});

test('a call in a test file, a file of types or a folder of packages gives nothing', () => {
  const text = `import { provideAcme } from '${PACKAGE}';\nexport const config = provideAcme({});\n`;
  const { found } = calls({
    'src/app/app.spec.ts': text,
    'src/app/app.test.ts': text,
    'src/app/types.d.ts': text,
    'src/node_modules/inner/index.ts': text,
    // Outside the folder of the project's own code.
    'tools/setup.ts': text,
  });

  assert.deepEqual(found, []);
});

const uses = (files: Record<string, string>) => {
  const project = tempProject(files);
  const src = `${project.replaceAll('\\', '/')}/src`;
  return { src, found: projectAppUses(createProjectFiles(project), project, PACKAGE) };
};

test('what a chain of `use` gives from the package comes with its imports and constants', () => {
  const text = [
    "import { createApp } from 'vue';",
    `import { createAcme } from '${PACKAGE}';`,
    `import Toasts from '${PACKAGE}/toasts';`,
    "import Router from './router';",
    "import preset from './preset';",
    "import App from './App.vue';",
    '',
    "// Written without semicolons, and a comment with a quote: don't",
    "const tone = 'calm'",
    'const acme = createAcme({',
    '  theme: { preset, name: `the-${tone}`, pick: (one) => one.tone },',
    '})',
    '',
    'createApp(App).use(Router).use(acme).use(Toasts, { life: 3000 }).mount("#app")',
    '// app.use(createAcme())',
    '',
  ].join('\n');
  const { src, found } = uses({ 'src/main.ts': text });

  assert.deepEqual(found, [
    {
      imports: [`import { createAcme } from "${PACKAGE}";`, `import preset from "${src}/preset";`],
      consts: [
        "const tone = 'calm'",
        'const acme = createAcme({\n  theme: { preset, name: `the-${tone}`, pick: (one) => one.tone },\n})',
      ],
      given: 'acme',
    },
    {
      imports: [`import Toasts from "${PACKAGE}/toasts";`],
      consts: [],
      given: 'Toasts, { life: 3000 }',
    },
  ]);
});

test('a use that reads what is neither an import nor a constant of the file is left out', () => {
  const { found } = uses({
    'src/main.ts': [
      `import { createAcme } from '${PACKAGE}';`,
      "import { other } from '@other/kit';",
      'let dark = false;',
      'const options = { dark };',
      'app.use(createAcme(options));',
      // Nothing of the package.
      'app.use(other());',
    ].join('\n'),
  });

  assert.deepEqual(found, []);
});

test('of two files that give the same of the package the first by path gives the use', () => {
  const from = (tone: string): string =>
    `import { createAcme } from '${PACKAGE}';\napp.use(\n  createAcme('${tone}'),\n);\n`;
  const { found } = uses({ 'src/b.ts': from('late'), 'src/a.ts': from('early') });

  assert.deepEqual(
    found.map((one) => one.given),
    ["createAcme('early')"],
  );
});

const given = (files: Record<string, string>) => {
  const project = tempProject(files);
  const src = `${project.replaceAll('\\', '/')}/src`;
  const { uses: found, sheets } = folderApplication(createProjectFiles(project), project, (name) =>
    name.startsWith('@/') ? [`${src}/none/${name.slice(2)}`, `${src}/${name.slice(2)}`] : [],
  );
  return { src, found, sheets };
};

test('an import leads from the way to the project, above the project too', () => {
  const project = tempProject({
    'src/main.ts': [
      "import { createApp } from 'vue';",
      "import { near } from './near';",
      "import { far } from '../../far/far';",
      "import App from './App.vue';",
      'createApp(App).use(near).use(far);',
      '',
    ].join('\n'),
    'src/App.vue': '<style>body { margin: 0 }</style>\n',
  });
  const { uses: found, sheets } = folderApplication(
    createProjectFiles(project),
    '../../../..',
    () => [],
  );
  assert.deepEqual(
    found.flatMap((one) => one.imports),
    [
      'import { near } from "../../../../src/near";',
      'import { far } from "../../../../../far/far";',
    ],
  );
  assert.equal(sheets, '../../../../src/App.vue');
});

test("the root component's file is named when one of its sheets dresses every page", () => {
  const main = "import Root from '../Root.vue';\nconst app = createApp(Root, { wide: true });\n";
  const sheetsOf = (root: string, text = main): string | undefined =>
    given({ 'src/main.ts': text, 'Root.vue': root }).sheets;
  const scoped = '<template><p /></template>\n<style lang="scss" scoped>p { top: 0 }</style>\n';
  const { src, sheets } = given({
    'src/main.ts': main,
    'Root.vue': `${scoped}<style lang="scss">p { left: 0 }</style>\n`,
  });
  assert.equal(
    sheets,
    src.replace(/src$/, () => 'Root.vue'),
  );
  assert.equal(sheetsOf(`${scoped}<style module="own">.p { left: 0 }</style>\n`), undefined);
  const aliased = given({
    'src/main.ts': "import App from '@/App.vue';\ncreateApp(App).mount('#app');\n",
    'src/App.vue': '<style>p { left: 0 }</style>\n',
  });
  assert.equal(aliased.sheets, `${aliased.src}/App.vue`);
  // A root the file makes itself has no file of sheets.
  const made = "import Root from '../Root.vue';\ncreateApp({ render: () => h(Root) });\n";
  assert.equal(sheetsOf('<style>p { left: 0 }</style>\n', made), undefined);
});

test('all the application is given comes in the order of the file, each as what `use` takes', () => {
  const { src, found } = given({
    'src/main.ts': [
      "import { createApp } from 'vue';",
      "import { createStore } from '@acme/store';",
      "import focus from '@acme/focus';",
      "import router from './router';",
      "import Badge from './ui/Badge.vue';",
      "import App from './App.vue';",
      '',
      "const tone = 'calm';",
      'const options = { tone };',
      'const vueApp = createApp(App);',
      'vueApp.use(router).use(createStore(), options);',
      "vueApp.component('Badge', Badge);",
      "vueApp.directive('focus', focus);",
      "vueApp.provide('tone', tone);",
      'vueApp.config.globalProperties.$money = (value) => `${value} ${tone}`;',
      "vueApp.mount('#app');",
      '',
    ].join('\n'),
  });

  const none = { imports: [], consts: [] };
  const tone = "const tone = 'calm';";
  assert.deepEqual(found, [
    { ...none, imports: [`import router from "${src}/router";`], given: 'router' },
    {
      imports: ['import { createStore } from "@acme/store";'],
      consts: [tone, 'const options = { tone };'],
      given: 'createStore(), options',
    },
    {
      ...none,
      imports: [`import Badge from "${src}/ui/Badge.vue";`],
      given: "(app) => app.component('Badge', Badge)",
    },
    {
      ...none,
      imports: ['import focus from "@acme/focus";'],
      given: "(app) => app.directive('focus', focus)",
    },
    { ...none, consts: [tone], given: "(app) => app.provide('tone', tone)" },
    {
      ...none,
      consts: [tone],
      given: '(app) => { app.config.globalProperties.$money = (value) => `${value} ${tone}`; }',
    },
  ]);
});

test('an imported function that takes the application is given, and what a function binds is known', () => {
  const focus = "'focus', { mounted(el) { const target = el; target.focus(); } }";
  const first =
    'function (list) { for (const one of list) { if (one) { return one; } } return this; }';
  const tag = '{ of(one: Item): Label | string { return one.tag; } }';
  const { src, found } = given({
    'src/main.ts': [
      "import { registerPlugins } from './plugins';",
      "import setupStore from './store';",
      'const app = createApp(App);',
      'registerPlugins(app);',
      `app.directive(${focus});`,
      `app.config.globalProperties.$first = ${first};`,
      'setupStore(app);',
      `app.config.globalProperties.$tag = ${tag};`,
      // A function of the file itself, which a kit's file could not import.
      'function local(it) {}',
      'local(app);',
    ].join('\n'),
  });

  const none = { imports: [], consts: [] };
  assert.deepEqual(found, [
    {
      ...none,
      imports: [`import { registerPlugins } from "${src}/plugins";`],
      given: 'registerPlugins',
    },
    { ...none, given: `(app) => app.directive(${focus})` },
    { ...none, given: `(app) => { app.config.globalProperties.$first = ${first}; }` },
    { ...none, imports: [`import setupStore from "${src}/store";`], given: 'setupStore' },
    { ...none, given: `(app) => { app.config.globalProperties.$tag = ${tag}; }` },
  ]);
});

test('a chain on `createApp` with no name for the application is read, in the first such file', () => {
  const chain = (name: string): string =>
    [
      `import ${name} from '@acme/${name}';`,
      `createApp(App).use(${name}).component('Mark', ${name}).mount('#app')`,
    ].join('\n');
  const { found } = given({ 'src/b.ts': chain('late'), 'src/a.ts': chain('early') });

  assert.deepEqual(
    found.map((one) => one.given),
    ['early', "(app) => app.component('Mark', early)"],
  );
});

test('a call that reads a local name, one of another object, and one in a string or a comment are not taken', () => {
  const { found } = given({
    'src/main.js': [
      "import { createApp } from 'vue';",
      "import parts from './parts';",
      'const app = createApp({});',
      'for (const [name, part] of Object.entries(parts)) {',
      '  app.component(name, part);',
      '}',
      '// app.use(parts)',
      "const note = 'app.use(parts)';",
      'menu.use(parts);',
      'menu.component("Mark", parts);',
      'this.app.use(parts);',
      // The application itself is no constant a kit's file could hold.
      'app.use(parts, app);',
    ].join('\n'),
  });

  assert.deepEqual(found, []);
});

test('a project with no call of `createApp` gives nothing', () => {
  const { found } = given({
    'src/main.ts': "import router from './router';\napp.use(router);\n",
  });

  assert.deepEqual(found, []);
});

test('a project of Nuxt is given its plugins that run in a page and its public configuration', () => {
  const project = tempProject({
    '.nuxt/types/plugins.d.ts': [
      'type NuxtAppInjections =',
      '  InjectionType<typeof import("../../node_modules/nuxt/dist/pages/runtime/plugins/router.js")> &',
      '  InjectionType<typeof import("../../node_modules/nuxt/dist/head/runtime/plugins/unhead.client.js")> &',
      '  InjectionType<typeof import("../../app/plugins/audit.server")> &',
      '  InjectionType<typeof import("../../app/plugins/club")>',
    ].join('\n'),
    'nuxt.config.ts':
      "export default defineNuxtConfig({ runtimeConfig: { secret: 'x', public: { club: 'Fern' } } });\n",
    'app/app.vue': '<style>body { margin: 0 }</style>\n',
    // The call of another tool of the project: no application of Nuxt.
    'src/main.ts': "import router from './router';\ncreateApp(App).use(router);\n",
  });
  const way = '../../../..';
  const head = `${way}/node_modules/nuxt/dist/head/runtime/plugins/unhead.client.js`;
  assert.deepEqual(
    folderApplication(createProjectFiles(project), way, () => []),
    {
      uses: [
        {
          imports: [
            "import { nuxt } from 'kitvas-nuxt';",
            `import plugin1 from "${head}";`,
            `import plugin2 from "${way}/app/plugins/club";`,
          ],
          consts: [],
          given: 'nuxt({ config: {"club":"Fern"}, plugins: [plugin1, plugin2] })',
        },
      ],
      sheets: `${way}/app/app.vue`,
    },
  );
});

test('of two files that call the same provider the first by path gives the call', () => {
  const from = (tone: string): string =>
    `import { provideAcme } from '${PACKAGE}';\nexport const config = provideAcme('${tone}');\n`;
  const { found } = calls({ 'src/b/config.ts': from('late'), 'src/a/config.mjs': from('early') });

  assert.deepEqual(
    found.map((one) => one.call),
    ["provideAcme('early')"],
  );
});
