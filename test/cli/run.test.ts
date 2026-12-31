import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { defineCommand, initCommand, runCli, statusCommand } from '../../src/cli/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../src/shared/index.ts';
import { tempDir } from '../helpers/tmp.ts';

function harness() {
  const out: string[] = [];
  const err: string[] = [];
  const io = {
    out: (text: string) => out.push(text),
    err: (text: string) => err.push(text),
    cwd: tempDir(),
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  const run = (...argv: string[]) => runCli(argv, [statusCommand, initCommand], io);
  return { out, err, io, run };
}

test('status --json reports version, node, settings and a missing workspace', async () => {
  const h = harness();
  assert.equal(await h.run('status', '--json'), 0);
  const payload = JSON.parse(h.out[0] ?? '') as {
    ok: boolean;
    data: {
      version: string;
      node: string;
      language: string;
      kit: string;
      workspace: { path: string; exists: boolean };
    };
  };
  assert.equal(payload.ok, true);
  assert.equal(payload.data.version, '1.10.0');
  assert.equal(payload.data.node, process.version);
  assert.equal(payload.data.language, 'en');
  assert.equal(payload.data.kit, 'kitvas-ui');
  assert.deepEqual(payload.data.workspace, { path: join(h.io.cwd, '.kitvas'), exists: false });
});

test('status in words tells the user to run init', async () => {
  const h = harness();
  await h.run('status');
  assert.match(h.out[0] ?? '', /kitvas 1\.10\.0/);
  assert.match(h.out[0] ?? '', /run "kitvas init"/);
});

test('init creates the workspace once', async () => {
  const h = harness();
  assert.equal(await h.run('init', '--json'), 0);
  assert.equal((JSON.parse(h.out[0] ?? '') as { data: { created: boolean } }).data.created, true);
  assert.ok(existsSync(join(h.io.cwd, '.kitvas', 'decisions.md')));
  await h.run('init');
  assert.match(h.out[1] ?? '', /already exists/);
});

test('an unknown command is a usage error with exit code 2', async () => {
  const h = harness();
  assert.equal(await h.run('nope', '--json'), 2);
  const payload = JSON.parse(h.err[0] ?? '') as { ok: boolean; error: { code: string } };
  assert.deepEqual(payload.ok, false);
  assert.equal(payload.error.code, 'USAGE');
});

test('an unknown flag is a usage error', async () => {
  const h = harness();
  assert.equal(await h.run('status', '--bogus'), 2);
  assert.match(h.err[0] ?? '', /Usage error/);
});

test('no command prints usage and exits 2; --help exits 0', async () => {
  const h = harness();
  assert.equal(await h.run(), 2);
  assert.match(h.out[0] ?? '', /Usage: kitvas/);
  assert.match(h.out[0] ?? '', /status/);
  assert.equal(await h.run('--help'), 0);
});

/** A stranger's title: a clipboard write, a one-byte escape, a turned text, a tab and two lines. */
const PLANTED = 'Shop\u001b]52;c;aGk=\u0007\u009b2J\u202e\tone\ntwo';

const say = defineCommand({
  name: 'say',
  summary: 'cli.usage',
  run: ({ positionals, err }) => {
    if (positionals[0] === 'fail') throw new KitvasError('USAGE', { detail: PLANTED });
    err(PLANTED);
    return { title: PLANTED };
  },
  render: (data) => data.title,
});

test('no line holds a mark a terminal obeys, and the JSON lines read back as they were', async () => {
  const h = harness();
  const run = (...argv: string[]) => runCli(argv, [say], h.io);
  assert.equal(await run('say'), 0);
  assert.equal(await run('say', 'fail'), 2);
  const clean = 'Shop]52;c;aGk=2J\tone\ntwo';
  assert.deepEqual(h.out, [clean]);
  assert.deepEqual(h.err, [clean, `Usage error: ${clean}`]);
  await run('say', '--json');
  await run('say', 'fail', '--json');
  const [answer, failure] = [h.out[1] ?? '', h.err[2] ?? ''];
  for (const line of [answer, failure]) assert.doesNotMatch(line, /[\u009b\u202e]/);
  assert.deepEqual((JSON.parse(answer) as { data: unknown }).data, { title: PLANTED });
  assert.equal(
    (JSON.parse(failure) as { error: { message: string } }).error.message,
    `Usage error: ${PLANTED}`,
  );
});

test('broken settings give CONFIG_INVALID and exit code 3', async () => {
  const h = harness();
  mkdirSync(join(h.io.home, '.kitvas'), { recursive: true });
  writeFileSync(join(h.io.home, '.kitvas', 'config.json'), '{"schemaVersion":1,"extra":true}');
  assert.equal(await h.run('status', '--json'), 3);
  assert.equal(
    (JSON.parse(h.err[0] ?? '') as { error: { code: string } }).error.code,
    'CONFIG_INVALID',
  );
});
