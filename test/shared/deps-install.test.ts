import assert from 'node:assert/strict';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  depsAreFresh,
  ensureDeps,
  installDeps,
  npmInvocation,
  type Runner,
} from '../../src/shared/deps/deps-install.ts';
import { lockHash } from '../../src/shared/env/paths.ts';
import { tempDir } from '../helpers/tmp.ts';

function fakeRoot(): string {
  const root = tempDir();
  writeFileSync(join(root, 'package.json'), '{"name":"x"}');
  writeFileSync(join(root, 'package-lock.json'), '{"lockfileVersion":3}');
  return root;
}

/** The new lockfile an update brings. */
const update = (root: string): void =>
  writeFileSync(join(root, 'package-lock.json'), '{"lockfileVersion":3,"changed":true}');

/** `npm ci` as it works on a folder: the packages there go first, then the new ones are written. */
const npmCi: Runner = (_command, _args, cwd) => {
  rmSync(join(cwd, 'node_modules'), { recursive: true, force: true });
  mkdirSync(join(cwd, 'node_modules', 'pkg'), { recursive: true });
  writeFileSync(join(cwd, 'node_modules', 'pkg', 'index.js'), '');
  return 0;
};

const placeOf = (root: string, data: string): string => join(data, 'deps', lockHash(root));
const hasPackages = (dir: string): boolean =>
  existsSync(join(dir, 'node_modules', 'pkg', 'index.js'));

/** A folder of packages made `days` ago. */
function madeAgo(dir: string, days: number): void {
  npmCi('npm', [], dir);
  const time = new Date(Date.now() - days * 24 * 60 * 60_000);
  utimesSync(dir, time, time);
}

test('fresh when the root has node_modules (development)', () => {
  const root = fakeRoot();
  mkdirSync(join(root, 'node_modules'));
  assert.equal(depsAreFresh(root, tempDir()), true);
});

test('install copies manifests and runs npm ci without scripts, then moves the folder into place', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  const calls: { command: string; args: string[]; cwd: string }[] = [];
  const done = installDeps(root, data, (command, args, cwd) => {
    calls.push({ command, args, cwd });
    return 0;
  });
  assert.equal(done, true);
  assert.equal(calls.length, 1);
  assert.ok(calls[0]?.args.includes('ci'));
  assert.ok(calls[0]?.args.includes('--ignore-scripts'));
  assert.ok(calls[0]?.args.includes('--omit=dev'));
  assert.ok(calls[0]?.cwd.startsWith(`${placeOf(root, data)}.`));
  assert.ok(existsSync(join(placeOf(root, data), 'package-lock.json')));
  assert.equal(depsAreFresh(root, data), true);
});

// Failed: both worked in the data folder, and the second said the packages are fresh while the
// first had just cleared them.
test('two installs at once: the second ends while the first still runs, both leave whole packages', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  let second = false;
  const first = installDeps(root, data, (command, args, cwd) => {
    second = installDeps(root, data, npmCi);
    rmSync(join(cwd, 'node_modules'), { recursive: true, force: true });
    assert.equal(depsAreFresh(root, data), true);
    assert.equal(hasPackages(placeOf(root, data)), true);
    return npmCi(command, args, cwd);
  });
  assert.deepEqual([first, second], [true, true]);
  assert.equal(hasPackages(placeOf(root, data)), true);
  assert.deepEqual(readdirSync(join(data, 'deps')), [lockHash(root)]);
});

// Failed: the install ran in the folder a studio of the older version used, stopped half way at a
// file it could not delete, and neither version had its packages.
test('an update installs beside the packages of the older version, which stay whole', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  installDeps(root, data, npmCi);
  const older = placeOf(root, data);
  update(root);
  const held: Runner = (command, args, cwd) => {
    if (!existsSync(join(cwd, 'node_modules'))) return npmCi(command, args, cwd);
    rmSync(join(cwd, 'node_modules', 'pkg', 'index.js'));
    return 1;
  };
  assert.equal(installDeps(root, data, held), true);
  assert.equal(hasPackages(placeOf(root, data)), true);
  assert.equal(hasPackages(older), true);
});

test('what an install that died half way left is not taken for packages', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  const dies: Runner = (command, args, cwd) => {
    npmCi(command, args, cwd);
    throw new Error('ended from outside');
  };
  assert.throws(() => installDeps(root, data, dies), /ended from outside/);
  assert.equal(readdirSync(join(data, 'deps')).length, 1);
  assert.equal(depsAreFresh(root, data), false);
  assert.equal(installDeps(root, data, npmCi), true);
  assert.equal(hasPackages(placeOf(root, data)), true);
});

test('packages go once newer ones have been there for a month, never those a studio may still use', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  const deps = join(data, 'deps');
  // What 1.8.0 left, and something in the data folder that is no package.
  madeAgo(data, 90);
  writeFileSync(join(data, 'package-lock.sha256'), 'x');
  mkdirSync(join(data, 'studio'));
  installDeps(root, data, npmCi);
  assert.equal(hasPackages(data), true);
  madeAgo(join(deps, 'aaaa'), 60);
  madeAgo(join(deps, 'aaaa.dead'), 50);
  madeAgo(join(deps, 'bbbb'), 40);
  madeAgo(join(deps, 'cccc'), 20);
  madeAgo(join(deps, 'dddd.busy'), 0);
  update(root);
  assert.equal(installDeps(root, data, npmCi), true);
  const kept = readdirSync(deps).filter((name) => /^[a-d]{4}/.test(name) && name.length < 10);
  assert.deepEqual(kept.sort(), ['bbbb', 'cccc', 'dddd.busy']);
  assert.deepEqual(readdirSync(data).sort(), ['deps', 'studio']);
});

test('old packages with a file in use go whole or stay whole', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  const old = join(data, 'deps', 'aaaa');
  madeAgo(old, 60);
  madeAgo(join(data, 'deps', 'bbbb'), 40);
  const file = openSync(join(old, 'node_modules', 'pkg', 'index.js'), 'r');
  try {
    assert.equal(installDeps(root, data, npmCi), true);
    assert.equal(existsSync(old), hasPackages(old));
  } finally {
    closeSync(file);
  }
});

test('a failed install leaves nothing, so the next run retries', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  assert.equal(
    installDeps(root, data, () => 1),
    false,
  );
  assert.equal(depsAreFresh(root, data), false);
  assert.deepEqual(readdirSync(join(data, 'deps')), []);
});

test('stale when the lockfile changed', () => {
  const root = fakeRoot();
  const data = join(tempDir(), 'data');
  installDeps(root, data, () => 0);
  update(root);
  assert.equal(depsAreFresh(root, data), false);
});

test('npm is run through node when npm-cli.js sits next to it', () => {
  const [command, args] = npmInvocation('/opt/node/bin/node', (p) => p.includes('lib'));
  assert.equal(command, '/opt/node/bin/node');
  assert.equal(args.length, 1);
  assert.deepEqual(
    npmInvocation('/opt/node/bin/node', () => false),
    ['npm', []],
  );
});

test('ensureDeps installs once, logs, and writes the data-dir pointer', () => {
  const root = fakeRoot();
  const home = tempDir();
  const data = join(tempDir(), 'data');
  const logs: string[] = [];
  let runs = 0;
  const input = {
    root,
    dataDir: data,
    home,
    run: () => {
      runs += 1;
      return 0;
    },
    log: (text: string) => logs.push(text),
    installing: 'installing',
    remember: true,
  };
  assert.equal(ensureDeps(input), true);
  assert.equal(ensureDeps(input), true);
  assert.equal(runs, 1);
  assert.deepEqual(logs, ['installing']);
  assert.equal(readFileSync(join(home, '.kitvas', 'data-dir'), 'utf8').trim(), data);
});

test('only the session hook writes the pointer; a CLI run with another folder leaves it', () => {
  const root = fakeRoot();
  const home = tempDir();
  const hookData = join(tempDir(), 'plugin-data');
  const base = { root, home, run: () => 0, log: () => undefined, installing: 'installing' };
  ensureDeps({ ...base, dataDir: hookData, remember: true });
  // `KITVAS_DATA_DIR=<other> kitvas …` for one command must not move every later run there.
  ensureDeps({ ...base, dataDir: join(tempDir(), 'other'), remember: false });
  assert.equal(readFileSync(join(home, '.kitvas', 'data-dir'), 'utf8').trim(), hookData);
});
