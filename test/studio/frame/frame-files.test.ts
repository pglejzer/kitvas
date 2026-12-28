import assert from 'node:assert/strict';
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { KitvasError } from '../../../src/shared/index.ts';
import { frameFile, frameFileMap } from '../../../src/studio/frame/frame-files.ts';
import { frameUrl, parseFramePath } from '../../../src/studio/frame/frame-url.ts';
import { tempDir } from '../../helpers/tmp.ts';

function buildDir(): string {
  const dir = join(tempDir('kitvas-frame-'), 'build');
  const files: Record<string, string> = {
    'html/index.html': '<!doctype html>',
    'js/index.js': 'void 0;',
    'css/index.css': 'body{}',
    'img/photos/a.png': 'png',
    'img/notes.txt': 'not served',
    'json/ids.json': '{}',
    'shots/filled-390.png': 'png',
  };
  for (const [rel, text] of Object.entries(files)) {
    const file = join(dir, ...rel.split('/'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return dir;
}

test('the map holds the page, its script, its sheet, images and check shots, nothing else', () => {
  assert.deepEqual([...frameFileMap(buildDir()).keys()].sort(), [
    'css/index.css',
    'html/index.html',
    'img/photos/a.png',
    'js/index.js',
    'shots/filled-390.png',
  ]);
});

test('a file is found by its path below build/, with its content type', () => {
  const dir = buildDir();
  const css = frameFile(dir, 'css/index.css');
  assert.equal(css?.type, 'text/css; charset=utf-8');
  assert.ok(css?.file.endsWith('index.css'));
  assert.equal(frameFile(dir, 'img/photos/a.png')?.type, 'image/png');
  const refused = ['json/ids.json', 'img/notes.txt', 'html/../json/ids.json', 'html/missing.html'];
  for (const rel of refused) assert.equal(frameFile(dir, rel), undefined, rel);
});

// Failed with ENOTDIR: every request listed every served folder.
test('a request reads the file it asks for and no other folder', () => {
  const dir = buildDir();
  rmSync(join(dir, 'shots'), { recursive: true });
  writeFileSync(join(dir, 'shots'), 'a file where the folder was, which cannot be listed');
  assert.ok(frameFile(dir, 'css/index.css'));
});

test('only the path the map lists is served, by no other spelling and through no link', () => {
  const dir = buildDir();
  mkdirSync(join(dir, 'img', 'folder.png'));
  symlinkSync(join(dir, 'img', 'photos'), join(dir, 'img', 'linked'), 'junction');
  const refused = [
    'img/linked/a.png',
    'img/folder.png',
    'img/photos/../photos/a.png',
    'img/./photos/a.png',
    'img//photos/a.png',
    'img/photos\\a.png',
    'img%2Fphotos%2Fa.png',
    'img/photos%2Fa.png',
    'img/Photos/a.png',
    'img/photos/A.png',
    'IMG/photos/a.png',
    'img/photos./a.png',
    'img/photos /a.png',
    'img/photos/a.png.',
    'img/photos/a.png ',
    'img/photos/a.png::$DATA',
    'img/C:/photos/a.png',
    '/img/photos/a.png',
    join(dir, 'img', 'photos', 'a.png'),
    'img/photos/a.png\0.png',
  ];
  for (const rel of refused) assert.equal(frameFile(dir, rel), undefined, rel);
  assert.ok(frameFile(dir, 'img/photos/a.png'));
});

test("a build folder that is a link inside .kitvas serves nothing of the person's folder", () => {
  const outside = tempDir();
  mkdirSync(join(outside, 'img'));
  writeFileSync(join(outside, 'img', 'private.png'), 'png');
  const version = join(tempDir(), 'project', '.kitvas', 'drafts', 'one', 'v1');
  mkdirSync(version, { recursive: true });
  const link = join(version, 'build');
  symlinkSync(outside, link, 'junction');
  assert.throws(
    () => frameFile(link, 'img/private.png'),
    (error: unknown) => error instanceof KitvasError && error.code === 'WORKSPACE_LINK',
  );
});

test('a missing build folder serves nothing', () => {
  assert.equal(frameFile(join(tempDir(), 'none'), 'html/index.html'), undefined);
});

test('frame paths name the key, the draft, the version and the file', () => {
  assert.deepEqual(parseFramePath(['f', 'k3y', 'shop', 'v2', 'css', 'index.css']), {
    key: 'k3y',
    slug: 'shop',
    version: 2,
    relPath: 'css/index.css',
  });
  const refused = [
    ['g', 'k', 'shop', 'v1', 'css', 'a.css'],
    ['f', 'k', 'Shop', 'v1', 'css', 'a.css'],
    ['f', 'k', 'shop', 'v0', 'css', 'a.css'],
    ['f', 'k', 'shop', '1', 'css', 'a.css'],
    ['f', 'k', 'shop', 'v1', 'index.html'],
    ['f', '', 'shop', 'v1', 'css', 'a.css'],
  ];
  for (const segments of refused) {
    assert.equal(parseFramePath(segments), undefined, segments.join('/'));
  }
});

test('the frame address carries the state', () => {
  const target = { hostname: 'localhost', port: 5001, key: 'k', slug: 'shop', version: 3 };
  assert.equal(
    frameUrl({ ...target, state: 'empty' }),
    'http://localhost:5001/f/k/shop/v3/html/index.html?state=empty',
  );
});
