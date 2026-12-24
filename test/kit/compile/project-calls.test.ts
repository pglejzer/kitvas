// The project's own calls of a package's provider functions, read from the files of an invented
// project on disk.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { projectAppUses, projectProviderCalls } from '../../../src/kit/app/project-calls.ts';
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

test('of two files that call the same provider the first by path gives the call', () => {
  const from = (tone: string): string =>
    `import { provideAcme } from '${PACKAGE}';\nexport const config = provideAcme('${tone}');\n`;
  const { found } = calls({ 'src/b/config.ts': from('late'), 'src/a/config.mjs': from('early') });

  assert.deepEqual(
    found.map((one) => one.call),
    ["provideAcme('early')"],
  );
});
