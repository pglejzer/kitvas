import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import type { Drawn } from '../../../src/compile/index.ts';
import { brokenViews, createKitCompiler } from '../../../src/kit/adapters/kit-compiler.ts';
import { TINY, TINY_BASE } from '../../compile/helpers/folder-source.ts';
import { tempDir } from '../../helpers/tmp.ts';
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
  install('vue-tiles', {
    peerDependencies: { vue: '^3.4.0' },
    exports: { '.': './dist/index.mjs', './styles': './dist/index.css' },
  });
  install('react-tiles', { peerDependencies: { react: '^19.0.0' }, main: 'dist/index.mjs' });
  const compiler = createKitCompiler();

  assert.deepEqual(compiler.vue(project, 'vue-tiles'), {
    source: { name: 'vue-tiles', version: '2.1.0' },
    modules: ['vue-tiles'],
    styles: ['vue-tiles/styles'],
    words: {},
  });
  assert.equal(compiler.vue(project, 'react-tiles'), undefined);
  assert.equal(compiler.vue(project, 'not-installed'), undefined);
  const css = 'node_modules/vue-tiles/dist/index.css';
  assert.equal(compiler.sheetFile(project, 'vue-tiles/styles'), css);
  assert.equal(compiler.sheetFile(project, css), css);
  assert.equal(compiler.sheetFile(project, 'src/app.css'), 'src/app.css');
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
