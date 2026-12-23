import assert from 'node:assert/strict';
import { join, parse } from 'node:path';
import { test } from 'node:test';
import { createProjectFiles } from '../../src/kit/adapters/project-files.ts';
import { sourcePlace } from '../../src/kit/index.ts';
import { KitvasError } from '../../src/shared/index.ts';
import { tempDir } from '../helpers/tmp.ts';
import { writeText } from './helpers/project-kit.ts';

/**
 * A folder with `files` and the working folder `work` in it, and where a source flag's folder lies
 * from there. Nothing above the folder is seen: the machine's own may hold a package.json.
 */
function setup(files: string[]) {
  const base = tempDir('kitvas-place-');
  for (const file of ['work/package.json', ...files]) {
    writeText(join(base, ...file.split('/')), '{}');
  }
  const projectFiles = (dir: string) =>
    dir.startsWith(base)
      ? createProjectFiles(dir)
      : { ...createProjectFiles(dir), exists: () => false };
  const at = (folder: string, home = join(base, 'home')) => {
    const place = sourcePlace(projectFiles, { project: join(base, 'work'), home }, folder);
    return { root: place.root, path: place.path, reads: place.files.exists(place.path) };
  };
  return { base, at };
}

const refused = (detail: RegExp) => (error: unknown) => {
  assert.ok(error instanceof KitvasError, String(error));
  assert.equal(error.code, 'KIT_SOURCE_INVALID');
  assert.match(String(error.params.detail), detail);
  return true;
};

test('a folder of another project is named by that project and its path there', () => {
  const { base, at } = setup([
    'ds/package.json',
    'ds/src/ui/a.tsx',
    'mono/package.json',
    'mono/packages/ui/package.json',
    'mono/packages/ui/src/a.tsx',
  ]);
  const ds = { root: '../ds', path: 'src/ui', reads: true };
  assert.deepEqual(at('../ds/src/ui'), ds);
  assert.deepEqual(at(join(base, 'ds', 'src', 'ui')), ds);
  // Of two package.json the nearest.
  assert.deepEqual(at('../mono/packages/ui/src'), {
    root: '../mono/packages/ui',
    path: 'src',
    reads: true,
  });
});

test('with no package.json the repository is the project, and with neither the folder above', () => {
  const { at } = setup(['repo/.git/HEAD', 'repo/src/ui/a.vue', 'loose/parts/ui/a.vue']);
  assert.deepEqual(at('../repo/src/ui'), { root: '../repo', path: 'src/ui', reads: true });
  assert.deepEqual(at('../loose/parts/ui'), { root: '../loose/parts', path: 'ui', reads: true });
});

test('a path that comes back into the working folder has no root', () => {
  const { at } = setup(['work/src/ui/a.tsx']);
  const inside = { root: undefined, path: 'src/ui', reads: true };
  assert.deepEqual(at('src/ui'), inside);
  assert.deepEqual(at('../work/src/ui'), inside);
});

test('a whole project, a missing folder and a project that is the home folder are refused', () => {
  const { base, at } = setup(['ds/package.json', 'ds/src/a.tsx', 'home/shots/a.png']);
  assert.throws(() => at('../ds'), refused(/"\.\.\/ds" is a whole project.*\.\.\/ds\/src\/comp/));
  assert.throws(() => at('../ds/nope'), refused(/"\.\.\/ds\/nope" does not exist/));
  assert.throws(() => at('../home/shots'), refused(/lies in no project of its own/));
  // A folder above the home folder is no project either.
  const deeper = join(base, 'home', 'someone');
  assert.throws(() => at('../home/shots', deeper), refused(/lies in no project of its own/));
  // Nor is the disk's root, the folder above this one.
  assert.throws(() => at(join(parse(base).root, 'x')), refused(/lies in no project of its own/));
});

test('a path kit.json cannot hold is refused with the reason', () => {
  const { at } = setup(['ds/package.json', 'ds/my parts/a.tsx']);
  assert.throws(() => at('../ds/my parts'), refused(/may hold no space/));
});
