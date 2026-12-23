import assert from 'node:assert/strict';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import {
  hookDataDir,
  linkOnTheWay,
  ownPath,
  PLUGIN_ROOT,
  pathInside,
  resolveDataDir,
  userDir,
  workspaceDir,
} from '../../src/shared/env/paths.ts';
import { KitvasError } from '../../src/shared/errors/errors.ts';
import { tempDir } from '../helpers/tmp.ts';

test('PLUGIN_ROOT is the repo root', () => {
  assert.ok(existsSync(join(PLUGIN_ROOT, 'package.json')));
});

test('user and workspace folders', () => {
  assert.equal(userDir('/h'), join('/h', '.kitvas'));
  assert.equal(workspaceDir('/p'), join('/p', '.kitvas'));
});

test('a path inside a folder is named from it, one outside is undefined', () => {
  const folder = resolve('/work/shop');
  assert.equal(pathInside(folder, join(folder, 'src', 'ui')), 'src/ui');
  assert.equal(pathInside(folder, folder), '');
  // A name that starts with two dots is a name.
  assert.equal(pathInside(folder, join(folder, '..ui')), '..ui');
  assert.equal(pathInside(folder, resolve('/work')), undefined);
  assert.equal(pathInside(folder, resolve('/work/shop-two')), undefined);
});

test('the first link below a folder on the way to a path is named; what is not there is none', () => {
  const folder = tempDir();
  mkdirSync(join(folder, 'v1', 'src'), { recursive: true });
  writeFileSync(join(folder, 'v1', 'src', 'a.txt'), 'a');
  const link = join(folder, 'v1', 'linked');
  // A junction on Windows, which needs no rights; elsewhere the type is ignored.
  symlinkSync(tempDir(), link, 'junction');
  assert.equal(linkOnTheWay(folder, join(folder, 'v1', 'src', 'a.txt')), undefined);
  assert.equal(linkOnTheWay(folder, join(folder, 'v2', 'new', 'a.txt')), undefined);
  assert.equal(linkOnTheWay(folder, join(link, 'new', 'a.txt')), link);
  assert.equal(linkOnTheWay(folder, link), link);
  // The folder itself and what leads to it are not looked at.
  assert.equal(linkOnTheWay(link, join(link, 'a.txt')), undefined);
});

test('ownPath refuses a link inside .kitvas, but not a first folder of the person or a kit', () => {
  const project = tempDir();
  const elsewhere = tempDir();
  // Junctions: a linked file needs a right Windows does not give, so a file's case is one too.
  const link = (...parts: string[]): string => {
    const path = join(project, '.kitvas', ...parts);
    mkdirSync(dirname(path), { recursive: true });
    symlinkSync(elsewhere, path, 'junction');
    return path;
  };
  const refused = (path: string, named: string): void =>
    assert.throws(
      () => ownPath(path),
      (error: unknown) =>
        error instanceof KitvasError &&
        error.code === 'WORKSPACE_LINK' &&
        error.params.path === named,
    );
  const catalog = link('cache', 'catalog');
  const draft = link('drafts', 'shop');
  const decisions = link('decisions.md');

  const outside = join(project, 'src', 'a.txt');
  assert.equal(ownPath(outside), outside);
  const real = join(project, '.kitvas', 'cache', 'types', 'a.json');
  assert.equal(ownPath(real), real);
  refused(join(catalog, 'tiny', 'a.json'), catalog);
  refused(join(draft, 'draft.json'), draft);
  refused(decisions, decisions);

  // The person's own link in place of a first folder, and a kit's code.
  const own = join(link('kits', 'own'), 'kit.json');
  assert.equal(ownPath(own), own);
  const other = tempDir();
  mkdirSync(join(other, '.kitvas'));
  symlinkSync(elsewhere, join(other, '.kitvas', 'cache'), 'junction');
  const kept = join(other, '.kitvas', 'cache', 'types', 'a.json');
  assert.equal(ownPath(kept), kept);
});

test('data dir: flag, then env, then pointer file, then default', () => {
  const home = tempDir();
  assert.equal(resolveDataDir({ flag: 'x', env: 'y', home }), resolve('x'));
  assert.equal(resolveDataDir({ env: 'y', home }), resolve('y'));
  assert.equal(resolveDataDir({ home }), join(home, '.kitvas', 'data'));
  mkdirSync(join(home, '.kitvas'));
  writeFileSync(join(home, '.kitvas', 'data-dir'), '/somewhere/data\n');
  assert.equal(resolveDataDir({ home }), '/somewhere/data');
});

test("hook data dir: CLAUDE_PLUGIN_DATA only beside this plugin's own CLAUDE_PLUGIN_ROOT", () => {
  const data = tempDir();
  assert.equal(
    hookDataDir({ CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT, CLAUDE_PLUGIN_DATA: data }, PLUGIN_ROOT),
    data,
  );
  // The same folder written another way: a trailing separator, and another letter case on Windows.
  const spelled =
    process.platform === 'win32' ? `${PLUGIN_ROOT.toUpperCase()}\\` : `${PLUGIN_ROOT}/`;
  assert.equal(
    hookDataDir({ CLAUDE_PLUGIN_ROOT: spelled, CLAUDE_PLUGIN_DATA: data }, PLUGIN_ROOT),
    data,
  );
  // Another plugin's pair, a data folder alone, a root alone and an empty value are all ignored.
  const other = tempDir();
  assert.equal(
    hookDataDir({ CLAUDE_PLUGIN_ROOT: other, CLAUDE_PLUGIN_DATA: data }, PLUGIN_ROOT),
    undefined,
  );
  assert.equal(hookDataDir({ CLAUDE_PLUGIN_DATA: data }, PLUGIN_ROOT), undefined);
  assert.equal(hookDataDir({ CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT }, PLUGIN_ROOT), undefined);
  assert.equal(
    hookDataDir({ CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT, CLAUDE_PLUGIN_DATA: '' }, PLUGIN_ROOT),
    undefined,
  );
  assert.equal(
    hookDataDir({ CLAUDE_PLUGIN_ROOT: join(other, 'gone'), CLAUDE_PLUGIN_DATA: data }, PLUGIN_ROOT),
    undefined,
  );
});
