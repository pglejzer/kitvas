import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KitvasError } from '../../../src/shared/index.ts';
import { etagOf } from '../../../src/studio/http/etag.ts';
import type { BuiltDraft } from '../../../src/studio/live/builder.ts';
import { startLiveLoop } from '../../../src/studio/live/live-loop.ts';
import { QUIET_MS } from '../../../src/studio/live/watcher.ts';
import { fakeClock } from '../../helpers/studio/fake-clock.ts';
import { t } from '../../helpers/translate.ts';

const HERO = 'src/tsx/sections/Hero.tsx';
/** A store with no draft in it. */
const NO_DRAFTS = { readText: () => undefined, readJson: () => undefined, files: () => [] };

/** Lets every promise that can settle now settle. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test("the editor's write becomes its own source event, then a build event", async () => {
  const clock = fakeClock(0);
  const files = new Map([[`shop/v2/${HERO}`, 'hero']]);
  const published: { type: string; data: unknown }[] = [];
  const live = startLiveLoop({
    watch: () => ({ close: () => undefined }),
    build: async () => ({ ok: true, version: 2 }),
    dispose: async () => undefined,
    drafts: { ...NO_DRAFTS, readText: (slug, relPath) => files.get(`${slug}/${relPath}`) },
    etag: etagOf,
    t,
    publish: (type, data) => {
      published.push({ type, data });
    },
    clock,
  });
  live.expect('shop', 2, { [HERO]: etagOf('hero') });
  clock.advance(QUIET_MS);
  await settled();
  assert.deepEqual(published, [
    {
      type: 'source',
      data: { slug: 'shop', version: 2, files: { [HERO]: etagOf('hero') }, by: 'editor' },
    },
    { type: 'build', data: { slug: 'shop', version: 2, state: 'succeeded', ms: 0 } },
  ]);
  await live.close();
});

test('a draft page that opens builds its draft once a process, and a cached build tells nothing', async () => {
  const builds: string[] = [];
  const published: unknown[] = [];
  let cached = true;
  const live = startLiveLoop({
    watch: () => ({ close: () => undefined }),
    build: async (slug) => {
      builds.push(slug);
      return { ok: true, version: 2, cached };
    },
    dispose: async () => undefined,
    drafts: NO_DRAFTS,
    etag: etagOf,
    t,
    publish: (_type, data) => {
      published.push(data);
    },
    clock: fakeClock(0),
  });
  live.opened('shop');
  await settled();
  live.opened('shop');
  await settled();
  assert.deepEqual(builds, ['shop'], 'once a process: the runtime changes only with a new one');
  assert.deepEqual(published, []);
  cached = false;
  live.opened('cart');
  await settled();
  assert.deepEqual(published, [{ slug: 'cart', version: 2, state: 'succeeded', ms: 0 }]);
  await live.close();
});

test('a draft page that opens on a refused build is told why, and the loop keeps the reason', async () => {
  const published: unknown[] = [];
  const refusal = new KitvasError('KIT_VERIFY_FAILED', {
    id: 'acme',
    detail: 'verify.json: types',
  });
  const reason = t('error.KIT_VERIFY_FAILED', refusal.params);
  const live = startLiveLoop({
    watch: () => ({ close: () => undefined }),
    build: async () => {
      throw refusal;
    },
    dispose: async () => undefined,
    drafts: NO_DRAFTS,
    etag: etagOf,
    t,
    publish: (_type, data) => {
      published.push(data);
    },
    clock: fakeClock(0),
  });
  live.opened('shop');
  await settled();
  assert.deepEqual(published, [{ slug: 'shop', version: 1, state: 'failed', ms: 0, reason }]);
  assert.equal(live.refused('shop'), reason);
  await live.close();
});

test('a change without a name is looked for in the newest version of an opened draft', async () => {
  const clock = fakeClock(0);
  const createdAt = '2026-01-01T00:00:00.000Z';
  const draft = {
    schemaVersion: 1,
    slug: 'shop',
    title: 'Shop',
    kind: 'screen',
    kit: { id: 'acme', version: '1.0.0', hash: '0'.repeat(64) },
    createdAt,
    versions: [{ number: 1, createdAt }],
  };
  const files = new Map([[`shop/v1/${HERO}`, 'hero']]);
  const published: { type: string; data: unknown }[] = [];
  let report: (path: string | undefined) => void = () => undefined;
  const live = startLiveLoop({
    watch: (onChange) => {
      report = onChange;
      return { close: () => undefined };
    },
    build: async () => {
      const version = draft.versions.length;
      return { ok: true, version, cached: version === 1 };
    },
    dispose: async () => undefined,
    drafts: {
      readText: (slug, relPath) => files.get(`${slug}/${relPath}`),
      readJson: () => draft,
      files: (slug, relPath) => {
        const folder = `${slug}/${relPath}/`;
        const inside = [...files.keys()].filter((key) => key.startsWith(folder));
        return inside.map((key) => key.slice(folder.length));
      },
    },
    etag: etagOf,
    t,
    publish: (type, data) => {
      published.push({ type, data });
    },
    clock,
  });
  live.opened('shop');
  await settled();
  draft.versions.push({ number: 2, createdAt });
  files.set(`shop/v2/${HERO}`, 'hero 2');
  report(undefined);
  clock.advance(QUIET_MS);
  await settled();
  assert.deepEqual(published, [
    {
      type: 'source',
      data: { slug: 'shop', version: 2, files: { [HERO]: etagOf('hero 2') }, by: 'other' },
    },
    { type: 'build', data: { slug: 'shop', version: 2, state: 'succeeded', ms: 0 } },
  ]);
  await live.close();
});

test('close stops the watch, waits for the build that runs, then stops the tools once', async () => {
  const clock = fakeClock(0);
  const steps: string[] = [];
  let finish: () => void = () => undefined;
  const live = startLiveLoop({
    watch: (onChange) => {
      // A change Claude made just before the studio stops.
      setImmediate(() => onChange('shop\\v1\\src\\tsx\\sections\\Hero.tsx'));
      return { close: () => steps.push('watch closed') };
    },
    build: () =>
      new Promise<BuiltDraft>((resolve) => {
        steps.push('build started');
        finish = () => {
          steps.push('build ended');
          resolve({ ok: true, version: 1 });
        };
      }),
    dispose: async () => {
      steps.push('tools stopped');
    },
    drafts: { ...NO_DRAFTS, readText: () => 'hero' },
    etag: etagOf,
    t,
    publish: () => undefined,
    clock,
  });
  await settled();
  clock.advance(QUIET_MS);
  const closing = Promise.all([live.close(), live.close()]);
  await settled();
  finish();
  await closing;
  assert.deepEqual(steps, ['build started', 'watch closed', 'build ended', 'tools stopped']);
});
