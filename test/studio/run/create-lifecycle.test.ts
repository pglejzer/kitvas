import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { closeServer, listenLoopback } from '../../../src/studio/http/listen.ts';
import { createLifecycle, startStudio, writeState } from '../../../src/studio/index.ts';
import { shopDraft } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { fakeAssets } from '../../helpers/studio/studio.ts';
import { SAMPLE_STATE } from '../../helpers/studio/studio-state.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { t } from '../../helpers/translate.ts';
import { until } from '../../helpers/wait.ts';

test('the real lifecycle reads the state file and talks to the studio it names', async () => {
  const project = 'C:/projects/shop';
  const lifecycle = createLifecycle({
    dataDir: tempDir(),
    project,
    version: '1.8.0',
    bin: 'unused',
    env: {},
  });
  assert.equal(lifecycle.readState(), undefined);
  let stopped = false;
  const studio = await startStudio({
    drafts: shopDraft().store,
    commentsDir: lifecycle.files.comments,
    kits: builtinKits(),
    t,
    assets: fakeAssets,
    version: '1.8.0',
    shutdown: () => {
      stopped = true;
    },
  });
  try {
    const state = {
      ...SAMPLE_STATE,
      pid: process.pid,
      port: studio.port,
      framePort: studio.framePort,
      token: studio.token,
      project,
    };
    writeState(lifecycle.files.state, state);
    assert.deepEqual(lifecycle.readState(), state);
    assert.deepEqual(await lifecycle.probe(state), { version: '1.8.0' });
    assert.equal(await lifecycle.probe({ ...state, token: 'x'.repeat(43) }), undefined);
    const links = await lifecycle.link(state, '/drafts/shop');
    const link = new URL(links.url);
    assert.equal(link.origin, `http://kitvas.localhost:${studio.port}`);
    assert.equal(link.pathname, '/open');
    assert.equal(link.searchParams.get('to'), '/drafts/shop');
    assert.equal(links.fallbackUrl, `http://localhost:${studio.port}/open${link.search}`);
    await assert.rejects(lifecycle.link(state, '/nowhere'));
    assert.equal(await lifecycle.shutdown(state), true);
    await until(() => stopped);
    assert.equal(lifecycle.isAlive(process.pid), true);
    lifecycle.removeState(state.pid);
    assert.equal(lifecycle.readState(), undefined);
  } finally {
    await studio.close();
  }
  // Refused at once, so a process that lives under the pid does not make it a studio.
  assert.equal(await lifecycle.probe({ ...SAMPLE_STATE, pid: process.pid, port: 1 }), undefined);
  assert.equal(await lifecycle.shutdown({ ...SAMPLE_STATE, port: 1 }), false);
});

test('a studio that says nothing in time still runs, as long as its process lives', async () => {
  const lifecycle = createLifecycle({
    dataDir: tempDir(),
    project: 'C:/projects/shop',
    version: '1.8.0',
    bin: 'unused',
    env: {},
  });
  const busy = createServer(() => undefined);
  const port = await listenLoopback(busy, 0);
  try {
    const state = { ...SAMPLE_STATE, pid: process.pid, port };
    // Both at once: the test waits for the answer's time only one time.
    const [alive, gone] = await Promise.all([
      lifecycle.probe(state),
      lifecycle.probe({ ...state, pid: 2_000_000_000 }),
    ]);
    assert.deepEqual(alive, { version: state.version });
    assert.equal(gone, undefined);
  } finally {
    await closeServer(busy);
  }
});
