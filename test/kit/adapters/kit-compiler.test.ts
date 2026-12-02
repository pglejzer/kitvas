import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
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
test('a view that does not parse is left out with the error itself, not the header', async () => {
  const compiled = replaceFiles(compiledOf([component('Select')]), {
    'components/Select.tsx': 'export function Select( {',
  });
  const broken = await brokenViews(compiled);
  const why = broken.get('Select') ?? '';
  assert.ok(!why.startsWith('Transform failed'), why);
  assert.match(why.split('\n')[0] ?? '', /Expected/);
});
