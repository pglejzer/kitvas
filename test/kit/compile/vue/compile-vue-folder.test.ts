// `newVueKit` and `compileVueKit` of a project's own folder of `.vue` files: the files of the kit, its
// entries and the originals, with the folder's read, its modules, the types and both browsers faked.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { VueFacts, VueFolder } from '../../../../src/compile/index.ts';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { type CompileVueDeps, compileVueKit } from '../../../../src/kit/app/vue/compile-vue.ts';
import { loadKit, newVueKit, type PackageFacts } from '../../../../src/kit/index.ts';
import { KitvasError, projectKitsDir } from '../../../../src/shared/index.ts';
import { type Json, layeredStore, tempProject } from '../../helpers/project-kit.ts';
import { compileDeps, KIT_ID, kitDir, kitText, REACT, writeKitFile } from '../fixtures.ts';
import { drawing } from '../trial/trial-fixtures.ts';
import { filePiece, vueCompiler, vueReference } from './vue-fixtures.ts';

const FOLDER = 'src/ui';
const FROM = { type: 'code', value: FOLDER } as const;

/** The folder's read: a card whose template draws `Button` and a name nobody gives. */
const folderOf = (names: string[]): VueFolder => ({
  components: names.map((name) => ({
    path: `${FOLDER}/${name}.vue`,
    name,
    asks: name === 'Card' ? ['Button', 'Absent'] : [],
    words: { description: `The ${name} of the shop.`, props: {} },
  })),
  types: names.map((name) => ({
    path: `generated/vue/${FOLDER}/${name}.vue.ts`,
    text: `export default {} as { new (): { $props: { of?: '${name}' } } };\n`,
  })),
  skipped: [{ name: `${FOLDER}/Broken.vue`, why: 'does not parse' }],
});

/** What the modules asked for offer: a component each, under the name asked for. */
function moduleFacts(
  skipped: VueFacts['skipped'] = [],
): PackageFacts & { asked: Parameters<PackageFacts['read']>[0][] } {
  const asked: Parameters<PackageFacts['read']>[0][] = [];
  return {
    asked,
    read(request) {
      asked.push(request);
      const components = request.modules
        .filter((from) => !skipped.some((one) => one.name === from))
        .map((from) => ({
          name: request.names?.[from] ?? 'Unnamed',
          from,
          exported: 'default',
          props: [],
          inherited: [],
          defaults: {},
          slots: [],
          events: ['press'],
        }));
      return Promise.resolve({
        state: 'read',
        facts: { components, plugins: [], calls: [], skipped },
      });
    },
  };
}

type Given = { packageFacts?: PackageFacts; reference?: ReturnType<typeof vueReference> };

/** The deps over a folder that reads as `folder`; undefined: it holds no `.vue` file. */
const depsOf = (
  project: string,
  folder: VueFolder | undefined,
  { packageFacts = moduleFacts(), reference = vueReference() }: Given = {},
): CompileVueDeps => ({
  ...compileDeps(
    project,
    {
      ...vueCompiler((folder?.components ?? []).map(({ name }) => filePiece(name))),
      vueFolder: () => Promise.resolve(folder),
    },
    undefined,
    reference,
  ),
  projectFiles: createProjectFiles,
  packageFacts,
  draw: drawing().draw,
  root: () => Promise.resolve(undefined),
});

const makeKit = (project: string, folder: VueFolder | undefined, given: Given = {}) =>
  newVueKit(
    {
      ...depsOf(project, folder, given),
      files: createProjectFiles(project),
      kitsDir: projectKitsDir(project),
      project,
    },
    KIT_ID,
    FROM,
  );

const shop = (more: Record<string, string> = {}): string =>
  tempProject(
    {
      'src/ui/Button.vue': '<template><button><slot /></button></template>\n',
      'src/ui/Card.vue': '<template><Button /><Absent /></template>\n',
      'src/main.ts': [
        "import { createApp } from 'vue';",
        "import { createNotes } from './notes';",
        "import App from './App.vue';",
        "createApp(App).use(createNotes()).mount('#app');",
        '',
      ].join('\n'),
      ...more,
    },
    REACT,
  );

type Written = { source: Json; components: (Json & { name: string })[] };
const readKit = (project: string): Written => JSON.parse(kitText(project, 'kit.json')) as Written;

const slashed = (path: string): string => path.replaceAll('\\', '/');

const refusal = (text: string) => (error: unknown) =>
  error instanceof KitvasError &&
  error.code === 'KIT_SOURCE_INVALID' &&
  JSON.stringify(error.params).includes(text);

test('a folder becomes a kit at once: a file, its types and an entry for each component', async () => {
  const project = shop();
  const packageFacts = moduleFacts();
  const reference = vueReference();
  const made = await makeKit(project, folderOf(['Button', 'Card']), { packageFacts, reference });

  const root = `${slashed(project)}/${FOLDER}`;
  assert.deepEqual(packageFacts.asked[0]?.modules, [`${root}/Button.vue`, `${root}/Card.vue`]);
  assert.deepEqual(packageFacts.asked[0]?.names, {
    [`${root}/Button.vue`]: 'Button',
    [`${root}/Card.vue`]: 'Card',
  });
  assert.equal(
    kitText(project, 'components/Button.tsx'),
    [
      '// Compiled from `Button` of src/ui/Button.vue.',
      "import Own from '../../../../src/ui/Button.vue';",
      "import type Types from '../generated/vue/src/ui/Button.vue';",
      "import { onReact } from 'kitvas-vue';",
      "import './vue-app';",
      '',
      "export const Button = onReact<typeof Types, never, 'press'>(Own as never);",
      '',
    ].join('\n'),
  );
  assert.match(kitText(project, 'generated/vue/src/ui/Card.vue.ts'), /'Card'/);

  const kit = readKit(project);
  assert.deepEqual(kit.source, { type: 'code', path: FOLDER, runs: 'vue', styles: [], urls: [] });
  assert.deepEqual(
    kit.components.map((one) => [one.name, one.project]),
    ['Button', 'Card'].map((name) => [
      name,
      { files: [`${FOLDER}/${name}.vue`], name, styles: [], scoped: false },
    ]),
  );
  assert.deepEqual(made?.described.source, { type: 'repo', path: FOLDER });
  assert.deepEqual(made?.described.skipped, [
    { name: `${FOLDER}/Broken.vue`, why: 'does not parse' },
  ]);
  assert.deepEqual(
    reference.requests[0]?.examples.map((one) => one.key),
    ['Button.1', 'Card.1'],
  );
  assert.deepEqual(loadKit(layeredStore(project), KIT_ID).issues, []);
});

test('the application file has what the project gives its application, and each component a template asks for', async () => {
  const project = shop();
  await makeKit(project, folderOf(['Button', 'Card']));
  const text = kitText(project, 'components/vue-app.ts');
  assert.match(text, /^app\.use\(createNotes\(\)\);$/m);
  // From where the file stands: a kit holds no path of this computer.
  assert.match(text, /^import { createNotes } from "\.\.\/\.\.\/\.\.\/\.\.\/src\/notes";$/m);
  assert.match(text, /^import component1 from '\.\.\/\.\.\/\.\.\/\.\.\/src\/ui\/Button\.vue';$/m);
  assert.match(text, /^app\.use\(\(app\) => app\.component\('Button', component1 as never\)\);$/m);
  // The card is asked for by nobody, and nobody gives the other name.
  assert.equal(text.match(/app\.component\(/g)?.length, 1);
});

test("the application file has the components the project's build names and the sheets of its root", async () => {
  const appOf = async (absent: string): Promise<string> => {
    const project = shop({
      'components.d.ts': ['export interface GlobalComponents {', `  Absent: ${absent}`, '}'].join(
        '\n',
      ),
      'src/main.ts': "import App from '@/App.vue';\ncreateApp(App).mount('#app');\n",
      'tsconfig.json': '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }\n',
      'src/App.vue': '<template><p /></template>\n<style>body { margin: 0 }</style>\n',
    });
    await makeKit(project, folderOf(['Button', 'Card']));
    // Nothing of it stands in kit.json.
    assert.doesNotMatch(kitText(project, 'kit.json'), /App\.vue/);
    return kitText(project, 'components/vue-app.ts');
  };
  const inFolder = await appOf("typeof import('./src/ui/Button.vue')['default']");
  assert.match(inFolder, /^\/\/ .*\nimport '\.\.\/\.\.\/\.\.\/\.\.\/src\/App\.vue\?style';\n/);
  assert.match(
    inFolder,
    /^import component2 from '\.\.\/\.\.\/\.\.\/\.\.\/src\/ui\/Button\.vue';$/m,
  );
  assert.match(inFolder, /app\.component\('Absent', component2 as never\)/);

  const ofPackage = await appOf("typeof import('@acme/parts')['Mark']");
  assert.match(ofPackage, /^import { Mark as component2 } from '@acme\/parts';$/m);

  // A file of the folder the kit leaves out is not asked for: it would break every page.
  const leftOut = await appOf("typeof import('./src/ui/Broken.vue')['default']");
  assert.doesNotMatch(leftOut, /Absent/);
});

test('a file that left takes its component, its types and its entry, and a person’s file stays', async () => {
  const project = shop();
  await makeKit(project, folderOf(['Button', 'Card']));
  writeKitFile(project, 'components/Mine.tsx', 'export const Mine = () => null;\n');

  const report = await compileVueKit(depsOf(project, folderOf(['Button'])), KIT_ID, undefined);

  assert.deepEqual(report?.removed, ['Card']);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button'],
  );
  const has = (path: string): boolean => existsSync(join(kitDir(project), ...path.split('/')));
  assert.deepEqual(
    [
      'components/Card.tsx',
      'generated/vue/src/ui/Card.vue.ts',
      'generated/vue/src/ui/Button.vue.ts',
      'components/Mine.tsx',
    ].map(has),
    [false, false, true, true],
  );
  assert.equal(readKit(project).source.runs, 'vue');
});

test('a folder with no .vue file is not read, and a kit whose folder lost them all is refused', async () => {
  const project = shop();
  assert.equal(await makeKit(project, undefined), undefined);
  assert.equal(existsSync(kitDir(project)), false);

  await makeKit(project, folderOf(['Button']));
  await assert.rejects(
    compileVueKit(depsOf(project, undefined), KIT_ID, undefined),
    refusal('holds no .vue file'),
  );
});

test('a Nuxt project that was never prepared is refused with what to run, and one that was is read', async () => {
  const config = { 'nuxt.config.ts': 'export default defineNuxtConfig({});\n' };
  const project = shop(config);
  await assert.rejects(makeKit(project, folderOf(['Button'])), refusal('npx nuxt prepare'));
  assert.equal(existsSync(kitDir(project)), false);
  const prepared = shop({ ...config, '.nuxt/tsconfig.json': '{}\n' });
  assert.ok(await makeKit(prepared, folderOf(['Button'])));
});

test('a file that does not run is left out with why, by its path in the project', async () => {
  const project = shop();
  const why = 'Could not resolve "absent"';
  const packageFacts = moduleFacts([{ name: `${slashed(project)}/${FOLDER}/Card.vue`, why }]);
  const made = await makeKit(project, folderOf(['Button', 'Card']), { packageFacts });

  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button'],
  );
  assert.deepEqual(made?.described.skipped.at(-1), { name: `${FOLDER}/Card.vue`, why });
});

test('a file whose path a kit cannot hold is left out, and a folder of which none runs is refused', async () => {
  const project = shop();
  const folder = folderOf(['Button']);
  const copy = { path: `${FOLDER}/Button - Copy.vue`, name: 'ButtonCopy', asks: [] };
  const words = { description: '', props: {} };
  const components = [...folder.components, { ...copy, words }];
  const made = await makeKit(project, { ...folder, components });
  assert.equal(made?.described.skipped.at(-1)?.name, copy.path);

  const other = shop();
  const packageFacts = moduleFacts([
    { name: `${slashed(other)}/${FOLDER}/Button.vue`, why: 'no such file' },
  ]);
  await assert.rejects(
    makeKit(other, folderOf(['Button']), { packageFacts }),
    refusal('gives a component'),
  );
  assert.equal(existsSync(kitDir(other)), false);
});
