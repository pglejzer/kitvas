import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KitvasError } from '../../../src/shared/index.ts';
import { ensureStudio, openLink, stopStudio, studioStatus } from '../../../src/studio/index.ts';
import { fakeLifecycle } from '../../helpers/studio/fake-lifecycle.ts';
import { SAMPLE_STATE } from '../../helpers/studio/studio-state.ts';

const OLD = { ...SAMPLE_STATE, version: '0.0.9' };
const PID = SAMPLE_STATE.pid;

test('nothing runs: a studio is started and its address returned', async () => {
  const fake = fakeLifecycle();
  assert.deepEqual(await ensureStudio(fake.deps), {
    pid: 7001,
    port: 7001,
    version: '1.10.0',
    url: 'http://kitvas.localhost:7001',
    started: true,
  });
  assert.deepEqual(fake.calls, ['spawn 7001']);
});

test('a studio of this version is reused', async () => {
  const fake = fakeLifecycle({ running: SAMPLE_STATE });
  const view = await ensureStudio(fake.deps);
  assert.equal(view.started, false);
  assert.equal(view.pid, PID);
  assert.deepEqual(fake.calls, []);
});

test('a studio of another version is stopped through its route, then a new one starts', async () => {
  const fake = fakeLifecycle({ running: OLD });
  const view = await ensureStudio(fake.deps);
  assert.equal(view.started, true);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`, `remove ${PID}`, 'spawn 7001']);
});

test('a studio that ignores its route is ended by force after the wait', async () => {
  const fake = fakeLifecycle({ running: OLD, stubborn: true });
  await ensureStudio(fake.deps);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`, `kill ${PID}`, `remove ${PID}`, 'spawn 7001']);
});

test('a studio that answered, but not its stop, is ended by force with its browser', async () => {
  const running = { ...SAMPLE_STATE, browserPid: 9001 };
  const fake = fakeLifecycle({ running, alive: [9001] });
  await stopStudio({ ...fake.deps, shutdown: async () => false });
  assert.deepEqual(fake.calls, [`kill ${PID}`, 'kill 9001', `remove ${PID}`]);
});

const notStopped = (error: unknown): boolean =>
  error instanceof KitvasError && error.code === 'STUDIO_NOT_STOPPED' && error.params.pid === PID;

test('a studio too busy to answer is not ended by force: the stop says so, it stays', async () => {
  const fake = fakeLifecycle({ running: SAMPLE_STATE, busy: true });
  await assert.rejects(stopStudio(fake.deps), notStopped);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`]);
  assert.equal(fake.current(), SAMPLE_STATE);
  assert.equal(fake.alive.has(PID), true);
});

test('a busy studio of another version is not joined by a second one', async () => {
  const fake = fakeLifecycle({ running: OLD, busy: true });
  await assert.rejects(ensureStudio(fake.deps), notStopped);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`]);
});

test('a busy studio that ends within the wait is stopped', async () => {
  const fake = fakeLifecycle({ running: SAMPLE_STATE, busy: true });
  const sleep = async (): Promise<void> => {
    fake.alive.delete(PID);
  };
  assert.equal((await stopStudio({ ...fake.deps, sleep }))?.pid, PID);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`, `remove ${PID}`]);
});

test('the file of a studio that does not answer goes; its process is left alone', async () => {
  const fake = fakeLifecycle({ running: SAMPLE_STATE, silent: [PID] });
  const view = await ensureStudio(fake.deps);
  assert.equal(view.started, true);
  assert.deepEqual(fake.calls, [`remove ${PID}`, 'spawn 7001']);
  assert.equal(fake.alive.has(PID), true);
});

test('a studio that never comes up is an error naming its log, and its process is ended', async () => {
  const fake = fakeLifecycle({ neverStarts: true });
  await assert.rejects(
    ensureStudio(fake.deps),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'STUDIO_START_FAILED' &&
      error.params.log === 'studio/state.log',
  );
  assert.deepEqual(fake.calls, ['spawn 7001', 'kill 7001']);
});

// Failed with STUDIO_START_FAILED after the whole wait, though a studio ran.
test('a studio another command started at the same moment is the one both get', async () => {
  const fake = fakeLifecycle();
  // The other command's studio takes the project first, and the one started here ends itself.
  const spawnServer = (): number => fake.deps.spawnServer() + 1;
  const view = await ensureStudio({ ...fake.deps, spawnServer });
  assert.equal(view.pid, 7001);
  assert.equal(view.started, false);
  assert.deepEqual(fake.calls, ['spawn 7001']);
});

test('a studio of another version that takes the project meanwhile is not taken for ours', async () => {
  const fake = fakeLifecycle();
  const spawnServer = (): number => fake.deps.spawnServer() + 1;
  await assert.rejects(
    ensureStudio({ ...fake.deps, version: '2.0.0', spawnServer }),
    (error: unknown) => error instanceof KitvasError && error.code === 'STUDIO_START_FAILED',
  );
  // It was not started here, so it is not ours to end.
  assert.deepEqual(fake.calls, ['spawn 7001']);
});

test('status says where the studio runs; stop ends it once', async () => {
  const fake = fakeLifecycle({ running: SAMPLE_STATE });
  const url = `http://kitvas.localhost:${SAMPLE_STATE.port}`;
  assert.equal((await studioStatus(fake.deps))?.url, url);
  assert.equal((await stopStudio(fake.deps))?.pid, PID);
  assert.equal(fake.current(), undefined);
  assert.equal(await studioStatus(fake.deps), undefined);
  assert.equal(await stopStudio(fake.deps), undefined);
});

test('a browser that outlives its studio is ended too', async () => {
  const fake = fakeLifecycle({ running: { ...SAMPLE_STATE, browserPid: 9001 }, alive: [9001] });
  await stopStudio(fake.deps);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`, 'kill 9001', `remove ${PID}`]);
});

test('a browser that went with its studio is left alone', async () => {
  const fake = fakeLifecycle({ running: { ...SAMPLE_STATE, browserPid: 9001 } });
  await stopStudio(fake.deps);
  assert.deepEqual(fake.calls, [`shutdown ${PID}`, `remove ${PID}`]);
});

test('a link comes from the studio that answers; without one it is an error', async () => {
  const fake = fakeLifecycle({ running: SAMPLE_STATE });
  const target = `:${SAMPLE_STATE.port}/open?code=c0de&to=%2Fdrafts%2Fshop`;
  assert.deepEqual(await openLink(fake.deps, '/drafts/shop'), {
    url: `http://kitvas.localhost${target}`,
    fallbackUrl: `http://localhost${target}`,
  });
  assert.deepEqual(fake.calls, [`link ${PID} /drafts/shop`]);
  await assert.rejects(
    openLink(fakeLifecycle().deps, '/'),
    (error: unknown) => error instanceof KitvasError && error.code === 'STUDIO_START_FAILED',
  );
});
