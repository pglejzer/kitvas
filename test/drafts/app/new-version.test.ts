// A new version is whole or not there, also when two processes start one or one of them dies.

import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { readdirSync, readFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import {
  addVersion,
  createDraft,
  type DraftStore,
  endEditSession,
  handOver,
  loadDraft,
  markWriting,
  pickSketch,
  reopenEditSession,
  startEditSession,
} from '../../../src/drafts/index.ts';
import { isHeldError, KitvasError } from '../../../src/shared/index.ts';
import { NOW, shopDraft, TINY } from '../../helpers/draft/drafts.ts';
import type { RaceAnswer } from '../../helpers/draft/version-racer.ts';
import { tempDir } from '../../helpers/tmp.ts';

const RACER = fileURLToPath(new URL('../../helpers/draft/version-racer.ts', import.meta.url));

const taken = (error: unknown): boolean =>
  error instanceof KitvasError && error.code === 'VERSION_TAKEN';

const numbers = (store: DraftStore): number[] =>
  loadDraft(store, 'shop').versions.map((version) => version.number);

// Failed: both processes answered version 2, over one folder.
test('of two processes that start the same version, one gets it', { timeout: 60_000 }, async () => {
  const { store, root } = shopDraft();
  const marks = tempDir();
  const race = async (me: string, other: string): Promise<RaceAnswer> => {
    const child = fork(RACER, [root, marks, me, other], { stdio: 'inherit', execArgv: [] });
    const ended = once(child, 'disconnect').then(() => {
      throw new Error(`${me} ended without an answer`);
    });
    const [answer] = (await Promise.race([once(child, 'message'), ended])) as [RaceAnswer];
    return answer;
  };
  let running = true;
  const both = Promise.all([race('command', 'studio'), race('studio', 'command')]).finally(() => {
    running = false;
  });
  while (running) {
    try {
      JSON.parse(readFileSync(join(root, 'shop', 'draft.json'), 'utf8'));
    } catch (error) {
      // Windows may refuse a read during the move; a text that does not parse is the defect.
      if (!isHeldError(error)) throw error;
    }
    await sleep(1);
  }
  const answers = (await both).map((one) => ('version' in one ? String(one.version) : one.code));
  assert.deepEqual(answers.sort(), ['2', 'VERSION_TAKEN']);
  assert.deepEqual(numbers(store), [1, 2]);
  assert.deepEqual(store.files('shop', 'v2'), store.files('shop', 'v1'));
  assert.deepEqual(readdirSync(join(root, 'shop')).sort(), ['draft.json', 'v1', 'v2']);
});

// Failed: draft.json was written in place, so another process could read half of it.
test('draft.json is only ever moved into place', () => {
  const { store: real } = shopDraft();
  const store: DraftStore = {
    ...real,
    writeText(slug, relPath, text) {
      assert.notEqual(relPath, 'draft.json');
      real.writeText(slug, relPath, text);
    },
  };
  markWriting(store, 'shop', 1);
  handOver(store, 'shop');
  addVersion(store, 'shop', NOW);
  const version = startEditSession(store, 'shop', NOW);
  endEditSession(store, 'shop');
  reopenEditSession(store, 'shop', { version, startedAt: NOW.toISOString() });
  assert.deepEqual(numbers(store), [1, 2, 3]);
  const craft = { subject: 'icon', name: 'Basket', description: 'A shopping basket' } as const;
  createDraft(store, { slug: 'basket', title: 'B', kit: TINY, now: NOW, kind: 'craft', craft });
  assert.equal(pickSketch(store, 'basket', 'A', NOW).version, 2);
});

// Failed: the copy went into the folder that was there, whoever was making it.
test('a version folder draft.json does not name is another process, or after a minute a leftover', () => {
  const { store, root } = shopDraft();
  const dir = join(root, 'shop');
  const before = store.readText('shop', 'draft.json');
  store.writeText('shop', 'v2/md/mine.md', 'kept');
  assert.throws(() => addVersion(store, 'shop', NOW), taken);
  assert.equal(store.readText('shop', 'draft.json'), before);

  const old = new Date(Date.now() - 120_000);
  utimesSync(join(dir, 'v2'), old, old);
  assert.equal(addVersion(store, 'shop', NOW).version, 2);
  assert.deepEqual(store.files('shop', 'v2'), store.files('shop', 'v1'));
  const aside = readdirSync(dir).find((name) => /^v2\.\d+\.kitvas-tmp$/.test(name));
  assert.equal(store.readText('shop', `${aside}/md/mine.md`), 'kept');
});

test('a copy that a dead process left halfway gets into no version', () => {
  const { store } = shopDraft();
  store.writeText('shop', `v2.${process.pid}.kitvas-tmp/md/half.md`, 'half');
  assert.equal(addVersion(store, 'shop', NOW).version, 2);
  assert.deepEqual(store.files('shop', 'v2'), store.files('shop', 'v1'));
});
