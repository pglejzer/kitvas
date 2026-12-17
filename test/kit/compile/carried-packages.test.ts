import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import type { Json } from '../helpers/project-kit.ts';
import {
  compileDeps,
  fakeCompiler,
  handCompiled,
  KIT_ID,
  kitText,
  packageKitJson,
  packageProject,
} from './fixtures.ts';

const CARRIED = [
  "import { $absent } from '../../runtime';",
  "import { Subject } from 'acme-stream';",
  "import { map } from 'acme-stream/operators';",
  "import { local as other } from '../other/x.js';",
  '',
].join('\n');

const install = (project: string, name: string, version: string): void => {
  const dir = join(project, 'node_modules', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version }));
};

const packagesOf = (project: string): { name: string; version: string }[] =>
  (JSON.parse(kitText(project, 'kit.json')) as { runtime: { packages: Json[] } }).runtime
    .packages as { name: string; version: string }[];

const withCarried = () => {
  const compiled = handCompiled();
  return {
    ...compiled,
    files: [...compiled.files, { path: 'components/carried/acme-ng/select.js', text: CARRIED }],
  };
};

test('a compile names the installed packages its carried files import, once, with their versions', async () => {
  const project = packageProject();
  install(project, 'acme-stream', '7.8.1');
  await compileKit(compileDeps(project, fakeCompiler(withCarried())), KIT_ID);
  assert.deepEqual(packagesOf(project), [
    { name: 'react', version: '19.3.1' },
    { name: 'react-dom', version: '19.3.1' },
    { name: 'acme-stream', version: '7.8.1' },
  ]);
});

test('an entry the kit already has stays as it is, and a compile again changes nothing', async () => {
  const kept = { name: 'acme-stream', version: '6.0.0' };
  const base = packageKitJson();
  const runtime = base.runtime as { packages: Json[] };
  const project = packageProject({
    ...base,
    runtime: { ...runtime, packages: [...runtime.packages, kept] },
  });
  install(project, 'acme-stream', '7.8.1');
  const compiler = fakeCompiler(withCarried());
  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.deepEqual(packagesOf(project).slice(2), [kept]);
  const before = kitText(project, 'kit.json');
  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.equal(kitText(project, 'kit.json'), before);
});

test('a package the carried files import that is not installed is not named', async () => {
  const project = packageProject();
  await compileKit(compileDeps(project, fakeCompiler(withCarried())), KIT_ID);
  assert.deepEqual(
    packagesOf(project).map((entry) => entry.name),
    ['react', 'react-dom'],
  );
});
