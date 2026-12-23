import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createShareCommand, runCli } from '../../../src/cli/index.ts';
import { initWorkspace, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import type { LifecycleDeps, StudioCaller } from '../../../src/studio/index.ts';
import { fakeLifecycle } from '../../helpers/studio/fake-lifecycle.ts';
import { SAMPLE_STATE } from '../../helpers/studio/studio-state.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { t } from '../../helpers/translate.ts';

const SHARED = {
  on: true,
  slug: 'shop',
  title: 'Shop',
  since: '2026-12-23T10:00:00.000Z',
  ready: true,
  host: 'Host',
  guests: [
    { id: 'a', name: 'Nina', tone: 1, state: 'here' },
    { id: 'b', name: 'Omar', tone: 2, state: 'blocked' },
  ],
};

/** A studio that answers every call with `body`. */
function fakeStudio(body: Record<string, unknown>) {
  const calls: string[] = [];
  const call: StudioCaller = async (_state, made) => {
    calls.push(`${made.method} ${made.path}`);
    return { status: 200, body };
  };
  return { call, calls };
}

function harness(lifecycle: LifecycleDeps, call: StudioCaller) {
  const out: string[] = [];
  const io = {
    out: (text: string) => out.push(text),
    err: () => undefined,
    cwd: tempDir(),
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  initWorkspace(io.cwd);
  writeFileSync(join(io.cwd, '.kitvas', 'decisions.md'), '---\nkit: tiny\n---\n');
  const commands = [createShareCommand({ lifecycle: () => lifecycle, call })];
  const run = (...argv: string[]) => runCli(argv, commands, io);
  const data = (): unknown => (JSON.parse(out.at(-1) ?? '') as { data: unknown }).data;
  return { out, run, data };
}

const running = () => fakeLifecycle({ running: SAMPLE_STATE }).deps;

test('kitvas share says who is in', async () => {
  const studio = fakeStudio(SHARED);
  const h = harness(running(), studio.call);
  assert.equal(await h.run('share'), 0);
  assert.equal(
    h.out.at(-1),
    [
      '"Shop" is shared since 2026-12-23T10:00:00.000Z.',
      'Nina: Here now',
      'Omar: Link closed after 5 wrong codes',
    ].join('\n'),
  );
  assert.equal(await h.run('share', '--json'), 0);
  assert.deepEqual(h.data(), SHARED);
  assert.deepEqual(studio.calls, ['GET /api/v1/share', 'GET /api/v1/share']);
});

test('kitvas share says that the address does not work yet', async () => {
  const h = harness(running(), fakeStudio({ ...SHARED, ready: false }).call);
  assert.equal(await h.run('share'), 0);
  assert.equal(h.out.at(-1)?.split('\n')[1], t('studio.cli.share.waiting'));
});

test('kitvas share stop ends the sharing', async () => {
  const studio = fakeStudio({ stopped: true });
  const h = harness(running(), studio.call);
  assert.equal(await h.run('share', 'stop', '--json'), 0);
  assert.deepEqual(h.data(), { stopped: true });
  assert.equal(await h.run('share', 'stop'), 0);
  assert.equal(h.out.at(-1), 'The sharing has ended. Its links and codes no longer work.');
  assert.deepEqual(studio.calls, ['DELETE /api/v1/share', 'DELETE /api/v1/share']);
});

test('with no studio nothing is shared and nothing is stopped', async () => {
  const studio = fakeStudio({});
  const h = harness(fakeLifecycle().deps, studio.call);
  assert.equal(await h.run('share', '--json'), 0);
  assert.deepEqual(h.data(), { on: false });
  assert.equal(await h.run('share'), 0);
  assert.equal(h.out.at(-1), 'No draft is shared.');
  assert.equal(await h.run('share', 'stop', '--json'), 0);
  assert.deepEqual(h.data(), { stopped: false });
  assert.deepEqual(studio.calls, []);
});

test('the CLI cannot start sharing', async () => {
  const studio = fakeStudio(SHARED);
  const h = harness(running(), studio.call);
  for (const words of [['start'], ['shop'], ['stop', 'shop']]) {
    assert.equal(await h.run('share', ...words, '--json'), 2);
  }
  assert.deepEqual(studio.calls, []);
});
