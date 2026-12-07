// The project's own calls of a package's provider functions, read from the files of an invented
// project on disk.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { projectProviderCalls } from '../../../src/kit/app/project-calls.ts';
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

test('of two files that call the same provider the first by path gives the call', () => {
  const from = (tone: string): string =>
    `import { provideAcme } from '${PACKAGE}';\nexport const config = provideAcme('${tone}');\n`;
  const { found } = calls({ 'src/b/config.ts': from('late'), 'src/a/config.mjs': from('early') });

  assert.deepEqual(
    found.map((one) => one.call),
    ["provideAcme('early')"],
  );
});
