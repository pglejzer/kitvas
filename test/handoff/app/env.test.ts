import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readEnv } from '../../../src/handoff/app/code/env.ts';
import { PROBES, probeOf } from '../../../src/handoff/domain/code/env.ts';
import type { Probes } from '../../../src/handoff/ports/probes.ts';
import { isWsl } from '../../../src/shared/index.ts';

type Program = { path: string; code: number | null; output: string };

function fakeProbes(programs: Record<string, Program>): Probes & { asked: string[][] } {
  const asked: string[][] = [];
  return {
    asked,
    find: (command) => programs[command]?.path,
    async run(path, args) {
      asked.push([path, ...args]);
      const program = Object.values(programs).find((one) => one.path === path);
      return { code: program?.code ?? null, output: program?.output ?? '' };
    },
  };
}

const linux = { platform: 'linux', release: '6.1.0', env: { SHELL: '/bin/bash' } };

test('a known probe found on the PATH answers its version and path', async () => {
  const probes = fakeProbes({ node: { path: '/usr/bin/node', code: 0, output: 'v24.11.0\n' } });
  const facts = await readEnv({ probes, host: linux }, { only: ['node'] });
  assert.deepEqual(facts.runtimes, [
    { id: 'node', known: true, found: true, version: '24.11.0', path: '/usr/bin/node' },
  ]);
  assert.equal(facts.os, 'linux');
  assert.equal(facts.shell, 'bash');
  assert.deepEqual(probes.asked, [['/usr/bin/node', '--version']]);
});

test('a program not on the PATH is not found', async () => {
  const facts = await readEnv({ probes: fakeProbes({}), host: linux }, { only: ['ruby'] });
  assert.deepEqual(facts.runtimes, [
    { id: 'ruby', known: true, found: false, version: null, path: null },
  ]);
});

test('an id not in the list is asked with --version', async () => {
  const probes = fakeProbes({ zola: { path: '/usr/bin/zola', code: 0, output: 'zola 0.19.2' } });
  const facts = await readEnv({ probes, host: linux }, { only: ['zola'] });
  assert.equal(facts.runtimes[0]?.known, false);
  assert.equal(facts.runtimes[0]?.version, '0.19.2');
  assert.deepEqual(probes.asked, [['/usr/bin/zola', '--version']]);
  assert.deepEqual(probeOf('java').args, ['-version']);
  assert.deepEqual(probeOf('go').args, ['version']);
});

test('a program that runs but ends with an error or tells no version is not found and keeps its path', async () => {
  const probes = fakeProbes({
    python: { path: 'C:/WindowsApps/python.exe', code: 9009, output: 'Python was not found' },
    ruby: { path: '/usr/bin/ruby', code: 0, output: 'no number here' },
  });
  const facts = await readEnv({ probes, host: linux }, { only: ['python', 'ruby'] });
  for (const runtime of facts.runtimes) {
    assert.equal(runtime.found, false);
    assert.equal(runtime.version, null);
    assert.notEqual(runtime.path, null);
  }
});

test('without --only every probe is asked, in order', async () => {
  const facts = await readEnv({ probes: fakeProbes({}), host: linux }, { only: null });
  assert.deepEqual(
    facts.runtimes.map((runtime) => runtime.id),
    PROBES.map((probe) => probe.id),
  );
});

test('the system says WSL when the kernel names Microsoft or WSL_DISTRO_NAME is set', async () => {
  const probes = fakeProbes({});
  const kernel = { platform: 'linux', release: '5.15.0-microsoft-standard-WSL2', env: {} };
  const distro = { platform: 'linux', release: '6.1.0', env: { WSL_DISTRO_NAME: 'Ubuntu' } };
  assert.equal((await readEnv({ probes, host: kernel }, { only: [] })).wsl, true);
  assert.equal((await readEnv({ probes, host: distro }, { only: [] })).wsl, true);
  assert.equal((await readEnv({ probes, host: linux }, { only: [] })).wsl, false);
  assert.equal(isWsl(kernel), true);
  assert.equal(isWsl(linux), false);
});

test('the shell is the file name of SHELL, else of ComSpec', async () => {
  const probes = fakeProbes({});
  const win = {
    platform: 'win32',
    release: '10.0.26300',
    env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
  };
  const facts = await readEnv({ probes, host: win }, { only: [] });
  assert.equal(facts.os, 'windows');
  assert.equal(facts.shell, 'cmd.exe');
  const none = await readEnv({ probes, host: { ...linux, env: {} } }, { only: [] });
  assert.equal(none.shell, null);
});
