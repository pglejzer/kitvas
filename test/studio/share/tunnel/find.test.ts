// The search for the tunnel's program, and what the Share panel is told about it.
import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { findProgram } from '../../../../src/studio/share/tunnel/find.ts';
import { lookForTool } from '../../../../src/studio/share/tunnel/look.ts';
import { tempDir } from '../../../helpers/tmp.ts';

/** Puts a file of the program's Windows name in `dir`; the platform is given, so it runs anywhere. */
function withProgram(dir: string): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'cloudflared.exe');
  writeFileSync(file, '');
  return realpathSync.native(file);
}

const search = (path: string, project: string) =>
  findProgram({ env: { PATH: path }, platform: 'win32', project });

test('a program inside the project is never run', () => {
  const project = tempDir();
  const inside = dirname(withProgram(join(project, 'bin')));
  assert.equal(search(inside, project), undefined);
  const dotted = dirname(withProgram(join(project, '..tools')));
  assert.equal(search(dotted, project), undefined);
  const file = withProgram(tempDir());
  assert.equal(search(dirname(file), project), file);
});

test('a relative PATH entry is skipped', () => {
  const base = tempDir();
  const file = withProgram(join(base, 'bin'));
  const before = process.cwd();
  process.chdir(base);
  try {
    assert.equal(search('bin', tempDir()), undefined);
    assert.equal(search(dirname(file), tempDir()), file);
  } finally {
    process.chdir(before);
  }
});

test('the program files folders are searched after PATH', () => {
  const programs = tempDir();
  const file = withProgram(join(programs, 'cloudflared'));
  const env = { 'ProgramFiles(x86)': programs };
  assert.equal(findProgram({ env, platform: 'win32', project: tempDir() }), file);
});

test('the found path and version are told', async () => {
  const file = withProgram(tempDir());
  const asked: string[] = [];
  const view = await lookForTool({
    env: { PATH: dirname(file) },
    platform: 'win32',
    project: tempDir(),
    debian: false,
    versionOf: async (program) => {
      asked.push(program);
      return 'cloudflared version 2026.12.2 (built 2026-12-01-1200 UTC)\n';
    },
  });
  assert.deepEqual(view.found, { path: file, version: '2026.12.2' });
  assert.deepEqual(asked, [file]);
});

test('a program that does not tell its version is not found', async () => {
  const file = withProgram(tempDir());
  const look = (versionOf: () => Promise<string>) =>
    lookForTool({
      env: { PATH: dirname(file) },
      platform: 'win32',
      project: tempDir(),
      debian: false,
      versionOf,
    });
  assert.equal((await look(async () => 'something else')).found, null);
  assert.equal((await look(() => Promise.reject(new Error('cannot run')))).found, null);
});

test('per system the first command', async () => {
  const told = async (platform: NodeJS.Platform, debian: boolean) => {
    const view = await lookForTool({
      env: {},
      platform,
      project: tempDir(),
      debian,
      versionOf: async () => '',
    });
    return { system: view.system, order: view.commands.map((one) => one.system), view };
  };
  const windows = await told('win32', false);
  assert.equal(windows.system, 'windows');
  assert.equal(windows.view.commands[0]?.command, 'winget install --id Cloudflare.cloudflared -e');
  const mac = await told('darwin', false);
  assert.equal(mac.system, 'mac');
  assert.equal(mac.view.commands[0]?.command, 'brew install cloudflared');
  const debian = await told('linux', true);
  assert.equal(debian.system, 'debian');
  assert.match(
    debian.view.commands[0]?.command ?? '',
    /^sudo mkdir -p --mode=0755 \/usr\/share\/keyrings && curl .* && sudo apt-get update && sudo apt-get install -y cloudflared$/,
  );
  const other = await told('linux', false);
  assert.equal(other.system, 'linux');
  assert.deepEqual(other.order, ['windows', 'mac', 'debian']);
  assert.deepEqual(debian.order, ['debian', 'windows', 'mac']);
  assert.equal(
    other.view.downloads,
    'https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/',
  );
});
