// Opening the tunnel, with a stand-in program in Cloudflare's place. Real processes.
import assert from 'node:assert/strict';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { isAlive } from '../../../../src/studio/run/processes.ts';
import { openTunnel } from '../../../../src/studio/share/tunnel/open.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { until } from '../../../helpers/wait.ts';

/** A program that writes what it was started with to `told`, then does `body` and stays. */
function standIn(body: string) {
  const dataDir = tempDir();
  const told = join(dataDir, 'told.json');
  const script = join(dataDir, 'program.mjs');
  writeFileSync(
    script,
    `import { writeFileSync } from 'node:fs';
const names = Object.keys(process.env).filter((key) => /^(TUNNEL_|NO_AUTOUPDATE$)/i.test(key));
writeFileSync(${JSON.stringify(told)}, JSON.stringify({ pid: process.pid, args: process.argv.slice(2), names, cwd: process.cwd() }));
${body}
setInterval(() => {}, 1000);
`,
  );
  const read = () =>
    JSON.parse(readFileSync(told, 'utf8')) as {
      pid: number;
      args: string[];
      names: string[];
      cwd: string;
    };
  return { dataDir, command: [process.execPath, script] as [string, ...string[]], read };
}

test('a tunnel is given once its name and its connection are told, and ends on close', async () => {
  const program =
    standIn(`process.stderr.write('INF |  https://quiet-lake-12.trycloudflare.com  |\\n');
process.stdout.write('INF Registered tunnel connection connIndex=0\\n');`);
  const asked: string[] = [];
  const tunnel = await openTunnel({
    command: program.command,
    port: 4321,
    dataDir: program.dataDir,
    env: { ...process.env, TUNNEL_TOKEN: 'x', NO_AUTOUPDATE: 'x' },
    ready: async (name) => {
      asked.push(name);
    },
    limitMs: 20_000,
  });
  const told = program.read();
  const settings = join(program.dataDir, 'studio', 'cloudflared.yml');
  assert.equal(tunnel.name, 'quiet-lake-12.trycloudflare.com');
  assert.deepEqual(asked, [tunnel.name]);
  assert.deepEqual(told.args, [
    'tunnel',
    '--config',
    settings,
    '--no-autoupdate',
    '--metrics',
    '127.0.0.1:0',
    '--url',
    'http://127.0.0.1:4321',
  ]);
  assert.deepEqual(told.names, []);
  assert.equal(realpathSync.native(told.cwd), realpathSync.native(program.dataDir));
  assert.equal(readFileSync(settings, 'utf8'), '');
  assert.equal(isAlive(told.pid), true);
  await tunnel.close();
  await tunnel.ended;
  await until(() => !isAlive(told.pid));
});

test('no address in time leaves nothing', async () => {
  const program = standIn('');
  await assert.rejects(
    openTunnel({
      command: program.command,
      port: 4321,
      dataDir: program.dataDir,
      env: process.env,
      ready: async () => undefined,
      limitMs: 3_000,
    }),
    { code: 'SHARE_TUNNEL_FAILED', params: { seconds: 3 } },
  );
  await until(() => !isAlive(program.read().pid));
});

test('a program that ends by itself fails the start at once', async () => {
  const program = standIn('process.exit(1);');
  await assert.rejects(
    openTunnel({
      command: program.command,
      port: 4321,
      dataDir: program.dataDir,
      env: process.env,
      ready: async () => undefined,
      limitMs: 60_000,
    }),
    { code: 'SHARE_TUNNEL_FAILED' },
  );
});

test('a holder that cannot be started fails the start, not the studio', async () => {
  const program = standIn('');
  const node = process.execPath;
  // As when the Node of a running studio was replaced or removed; read at the spawn.
  process.execPath = join(program.dataDir, 'gone');
  let opening: Promise<unknown>;
  try {
    opening = openTunnel({
      command: program.command,
      port: 4321,
      dataDir: program.dataDir,
      env: process.env,
      ready: async () => undefined,
      limitMs: 60_000,
    });
  } finally {
    process.execPath = node;
  }
  await assert.rejects(opening, { code: 'SHARE_TUNNEL_FAILED' });
});
