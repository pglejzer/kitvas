import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import type { Drawn } from '../../../src/compile/index.ts';
import { brokenViews, createKitCompiler } from '../../../src/kit/adapters/kit-compiler.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { TINY, TINY_BASE } from '../../compile/helpers/folder-source.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { tempProject, writeFile } from '../../render/helpers/temp-project.ts';
import { compiledOf, component, replaceFiles } from '../compile/fixtures.ts';

const warnings: string[] = [];
process.on('warning', (warning) => warnings.push(warning.name));

/** `modules` holds copies of the two fixture packages, named as their package.json says. */
function installFixtures(modules: string): string {
  const tiny = join(modules, 'ng-tiny');
  cpSync(TINY, tiny, { recursive: true });
  cpSync(TINY_BASE, join(modules, 'ng-tiny-base'), { recursive: true });
  return tiny;
}

test('a compile gives the components, the package folder and no experimental warning', async () => {
  const project = tempDir('kitvas-compiler-');
  const tiny = installFixtures(join(project, 'node_modules'));

  const compiled = await createKitCompiler().compile(project, 'ng-tiny', () => undefined);
  // Warnings are emitted on a later tick.
  await new Promise((done) => setImmediate(done));

  assert.ok(compiled !== undefined);
  assert.ok(compiled.components.length > 0);
  assert.deepEqual(compiled.failed, []);
  assert.equal(compiled.dir, tiny);
  assert.ok(!warnings.includes('ExperimentalWarning'), warnings.join(', '));
});

test('a package installed above the project is found and its folder carried out', async () => {
  const root = tempDir('kitvas-compiler-');
  // A package.json with workspaces ends the search upward: the packages sit in the root's folder.
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'root', workspaces: ['apps/*'] }),
  );
  const project = join(root, 'apps', 'web');
  mkdirSync(project, { recursive: true });
  const tiny = installFixtures(join(root, 'node_modules'));

  const compiled = await createKitCompiler().compile(project, 'ng-tiny', () => undefined);

  assert.ok(compiled !== undefined);
  assert.ok(compiled.components.length > 0);
  assert.equal(compiled.dir, tiny);
});

test('a Vue package answers its modules and sheets, each sheet as the file its import reaches', () => {
  const project = tempDir('kitvas-compiler-');
  const install = (name: string, manifest: Record<string, unknown>): void => {
    const dir = join(project, 'node_modules', name);
    mkdirSync(join(dir, 'dist'), { recursive: true });
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name, version: '2.1.0', ...manifest }),
    );
    writeFileSync(join(dir, 'dist', 'index.css'), '.v { color: red; }\n');
    writeFileSync(join(dir, 'dist', 'index.mjs'), "import { h } from 'vue';\nexport { h };\n");
  };
  install('plain-css', { style: 'dist/index.css' });
  install('vue-tiles', {
    peerDependencies: { vue: '^3.4.0', 'plain-css': '^2.0.0' },
    exports: { '.': './dist/index.mjs', './styles': './dist/index.css' },
  });
  // Only a module's import reaches this sheet, and a server is given another file than a page.
  const forPage = { import: { node: './dist/index.mjs', default: './dist/index.css' } };
  install('vue-frames', {
    peerDependencies: { vue: '^3.4.0' },
    exports: { '.': './dist/index.mjs', './css': forPage },
  });
  // Both forms name the sheet of a weight, with its ending and without.
  install('plain-font', { exports: { './*': './*.css', './*.css': './*.css' } });
  install('react-tiles', { peerDependencies: { react: '^19.0.0' }, main: 'dist/index.mjs' });
  const compiler = createKitCompiler();

  assert.deepEqual(compiler.vue(project, 'vue-tiles'), {
    source: { name: 'vue-tiles', version: '2.1.0' },
    modules: ['vue-tiles'],
    styles: ['plain-css/dist/index.css', 'vue-tiles/styles'],
    words: {},
  });
  assert.equal(compiler.vue(project, 'react-tiles'), undefined);
  assert.equal(compiler.vue(project, 'not-installed'), undefined);
  const css = 'node_modules/vue-tiles/dist/index.css';
  assert.equal(compiler.sheetFile(project, 'vue-tiles/styles'), css);
  assert.equal(compiler.sheetFile(project, css), css);
  assert.equal(
    compiler.sheetFile(project, 'vue-frames/css'),
    'node_modules/vue-frames/dist/index.css',
  );
  const weight = 'node_modules/plain-font/400.css';
  assert.equal(compiler.sheetFile(project, 'plain-font/400.css'), weight);
  assert.equal(compiler.sheetFile(project, 'plain-font/400'), weight);
  assert.equal(compiler.sheetFile(project, 'src/app.css'), 'src/app.css');
});

test("a folder's `.vue` files are read without tests and stories, and TypeScript reads their props", async () => {
  const field = `<script setup lang="ts" generic="T extends string">
withDefaults(defineProps<{ label: string; size?: 'sm' | 'lg'; value?: T }>(), { size: 'sm' });
defineEmits<{ clear: []; pick: [at: number] }>();
defineModel<string>('note');
defineSlots<{ default(): unknown }>();
</script>
<template><p><slot /></p></template>
`;
  const project = tempProject(['vue'], {
    'src/ui/Field.vue': field,
    'src/ui/Field.stories.vue': field,
    'src/ui/Field.spec.vue': field,
    'src/ui/.old/Field.vue': field,
    'src/plain/index.ts': 'export {};\n',
    'components.d.ts':
      "export interface GlobalComponents {\n  LabelTag: typeof import('./src/ui/Tag.vue')['default']\n}\n",
    'src/ui/Tag.vue': `<script setup>
const TONES = ['neutral', 'info'];
defineProps({
  tone: { type: String, default: 'info', validator: (value) => TONES.includes(value) },
  seed: { type: Object, required: true },
});
</script>
<template><b>{{ seed.maker.name }}</b></template>
`,
    'kit/components/Tag.tsx': [
      "import type Types from '../generated/vue/src/ui/Tag.vue';",
      "import { onReact } from 'kitvas-vue';",
      '',
      'declare const Own: never;',
      'export const Tag = onReact<typeof Types>(Own);',
      '',
    ].join('\n'),
    'kit/components/Field.tsx': [
      "import type Types from '../generated/vue/src/ui/Field.vue';",
      "import { onReact } from 'kitvas-vue';",
      '',
      'declare const Own: never;',
      "export const Field = onReact<typeof Types, 'default', 'clear' | 'pick'>(Own);",
      '',
    ].join('\n'),
  });
  const compiler = createKitCompiler();
  assert.equal(await compiler.vueFolder(project, 'src/plain', 'kit'), undefined);

  const folder = await compiler.vueFolder(project, 'src/ui', 'kit');
  assert.deepEqual(
    folder?.components.map(({ path, name }) => [path, name]),
    [
      ['src/ui/Field.vue', 'Field'],
      // The name the project's build gives it.
      ['src/ui/Tag.vue', 'LabelTag'],
    ],
  );
  for (const { path, text } of folder?.types ?? []) writeFile(project, `kit/${path}`, text);

  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const modules = ['kit/components/Field.tsx', 'kit/components/Tag.tsx'];
  const { exports } = await read({ kind: 'repo', modules });
  const propsOf = (name: string) =>
    exports.find((one) => one.name === name)?.signatures.at(-1) ?? [];
  // A runtime prop takes the values its validator asks a list for.
  const tone = propsOf('Tag').find((prop) => prop.name === 'tone');
  assert.deepEqual([...(tone?.type.literals ?? [])].sort(), ['info', 'neutral']);
  // One that says only `Object` takes the shape the template reads off it.
  const seed = propsOf('Tag').find((prop) => prop.name === 'seed');
  assert.equal(seed?.takes, '{ maker: { name: unknown; }; }');
  const props = propsOf('Field');
  const optional = (name: string) => props.find((prop) => prop.name === name)?.optional;
  assert.deepEqual(
    ['label', 'size', 'value', 'note', 'onUpdateNote', 'onClear', 'children'].map(optional),
    [false, true, true, true, true, true, true],
  );
  const size = props.find((prop) => prop.name === 'size');
  assert.deepEqual([...(size?.type.literals ?? [])].sort(), ['lg', 'sm']);
  assert.equal(props.find((prop) => prop.name === 'onPick')?.takes, '(at: number) => void');
});

test('a folder of .vue files asks for Vue, and one of a Vue 2 project is left to an agent', async () => {
  const files = { 'src/ui/Tag.vue': '<template><b>Tag</b></template>\n' };
  const compiler = createKitCompiler();
  await assert.rejects(compiler.vueFolder(tempProject([], files), 'src/ui', 'kit'), {
    code: 'KIT_PACKAGE_MISSING',
    params: { name: 'vue' },
  });
  const old = tempProject([], {
    ...files,
    'node_modules/vue/package.json': '{ "name": "vue", "version": "2.7.16" }',
  });
  assert.equal(await compiler.vueFolder(old, 'src/ui', 'kit'), undefined);
});

test("the package's drawing reaches the back end through the compiler", async () => {
  const project = tempDir('kitvas-compiler-');
  installFixtures(join(project, 'node_modules'));
  const compiler = createKitCompiler();
  const first = await compiler.compile(project, 'ng-tiny', () => undefined);
  assert.ok(first !== undefined);
  // A component the compiler drew whole: the package draws each example with one attribute more.
  const whole = first.components.find(
    (one) => one.examples.length > 0 && one.examples.every((each) => each.original !== null),
  );
  assert.ok(whole !== undefined, 'the fixture has a component the compiler drew whole');
  const mark = `${SCOPE_MARK}="${whole.name}"`;
  const drawn = (name: string, index: number): Drawn | undefined => {
    const original = name === whole.name ? whole.examples[index]?.original : null;
    return typeof original === 'string'
      ? { html: original.replace(mark, `${mark} aria-roledescription="tiny"`), values: {} }
      : undefined;
  };

  const second = await compiler.compile(project, 'ng-tiny', () => undefined, drawn);
  const view = second?.files.find((file) => file.path === `components/${whole.name}.tsx`);
  assert.match(view?.text ?? '', /aria-roledescription/);
});

test('a view that does not parse is left out with the error itself, not the header', async () => {
  const compiled = replaceFiles(compiledOf([component('Select')]), {
    'components/Select.tsx': 'export function Select( {',
  });
  const broken = await brokenViews(compiled);
  const why = broken.get('Select') ?? '';
  assert.ok(!why.startsWith('Transform failed'), why);
  assert.match(why.split('\n')[0] ?? '', /Expected/);
});

test('a view whose carried class leads to carried code that does not parse is left out, with that file named', async () => {
  const compiled = compiledOf([component('Select'), component('Chip')]);
  const carried = [
    {
      path: 'components/Select.carried.js',
      text: "import { Select as Made } from './carried/tiny/select.js';\n\nexport default { type: Made };\n",
    },
    { path: 'components/carried/tiny/select.js', text: 'class Select {\n' },
  ];
  const broken = await brokenViews({ ...compiled, files: [...compiled.files, ...carried] });
  assert.match(broken.get('Select') ?? '', /^components\/carried\/tiny\/select\.js: /);
  assert.equal(broken.has('Chip'), false);
});
