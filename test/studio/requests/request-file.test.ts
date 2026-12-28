import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KitvasError } from '../../../src/shared/index.ts';
import {
  MAX_CLOSED_REQUESTS,
  pruneRequests,
  REQUESTS_FILE,
  readRequests,
  type StoredRequest,
  writeRequests,
} from '../../../src/studio/requests/request-file.ts';
import { shopDraft } from '../../helpers/draft/drafts.ts';
import { EMPTY_TALK } from '../../helpers/studio/requests.ts';

const idOf = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function stored(n: number, over: Partial<StoredRequest> = {}): StoredRequest {
  return {
    id: idOf(n),
    kind: 'ask',
    elements: ['sections/Hero:section/Button'],
    stamps: ['b'.repeat(64)],
    context: { width: 768, state: 'hover', option: null },
    text: 'Make it wrap',
    ops: [
      {
        op: 'setText',
        id: 'sections/Hero:section/Button',
        value: 'Go',
        before: 'Start',
      },
    ],
    note: null,
    version: 1,
    at: '2026-11-24T10:00:00.000Z',
    status: 'waiting',
    takenAt: null,
    answer: null,
    answeredAt: null,
    answeredVersion: null,
    ...EMPTY_TALK,
    ...over,
  };
}

test('requests are kept in requests.json beside draft.json and read back as written', () => {
  const { store } = shopDraft();
  assert.deepEqual(readRequests(store, 'shop'), []);
  const requests = [stored(1), stored(2, { status: 'taken', takenAt: '2026-11-24T10:01:00.000Z' })];
  writeRequests(store, 'shop', requests);
  assert.ok(store.exists('shop', REQUESTS_FILE));
  assert.deepEqual(readRequests(store, 'shop'), requests);
  // Written whole: no temporary file is left beside it.
  assert.deepEqual(
    store.files('shop', '.').filter((file) => file.endsWith('.kitvas-tmp')),
    [],
  );
});

// Failed: the file read as empty, and the write put one request in its place.
test('a file that does not read is never written over', () => {
  const { store } = shopDraft();
  for (const text of [
    '<<<<<<< ours\n{ "schemaVersion": 1, "requests": [] }\n',
    JSON.stringify({ schemaVersion: 1, requests: [stored(1)], later: true }),
  ]) {
    store.writeText('shop', REQUESTS_FILE, text);
    assert.throws(
      () => writeRequests(store, 'shop', [stored(2)]),
      (error: unknown) =>
        error instanceof KitvasError &&
        error.code === 'FILE_UNREADABLE' &&
        String(error.params.file).endsWith(REQUESTS_FILE),
    );
    assert.equal(store.readText('shop', REQUESTS_FILE), text);
  }
});

// Failed: a write kept only the entries this version reads.
test('an entry that does not read stays in the file through a write', () => {
  const { store } = shopDraft();
  const newer = { ...stored(1), mood: 'calm' };
  const text = JSON.stringify({ schemaVersion: 1, requests: [newer, stored(2)] });
  store.writeText('shop', REQUESTS_FILE, text);
  writeRequests(store, 'shop', [...readRequests(store, 'shop'), stored(3)]);
  assert.deepEqual(store.readJson('shop', REQUESTS_FILE), {
    schemaVersion: 1,
    requests: [newer, stored(2), stored(3)],
  });
});

test('a broken file holds no requests, and a broken entry costs only itself', () => {
  const { store } = shopDraft();
  store.writeText('shop', REQUESTS_FILE, '{ not json');
  assert.deepEqual(readRequests(store, 'shop'), []);
  store.writeText('shop', REQUESTS_FILE, JSON.stringify({ schemaVersion: 2, requests: [] }));
  assert.deepEqual(readRequests(store, 'shop'), []);
  const good = stored(1);
  store.writeText(
    'shop',
    REQUESTS_FILE,
    JSON.stringify({ schemaVersion: 1, requests: [good, { ...stored(2), status: 'lost' }] }),
  );
  assert.deepEqual(readRequests(store, 'shop'), [good]);
});

test('a request written before options reads its context as one for every option', () => {
  const { store } = shopDraft();
  const older = { width: 768, state: 'hover' };
  const written = { ...stored(1), context: older };
  store.writeText('shop', REQUESTS_FILE, JSON.stringify({ schemaVersion: 1, requests: [written] }));
  assert.deepEqual(readRequests(store, 'shop'), [stored(1)]);
  // A value the patterns of an option do not allow costs the entry, as any broken field does.
  const odd = { ...stored(2), context: { ...older, option: { id: 'Columns', value: '2' } } };
  store.writeText('shop', REQUESTS_FILE, JSON.stringify({ schemaVersion: 1, requests: [odd] }));
  assert.deepEqual(readRequests(store, 'shop'), []);
});

test('a request written before the talk reads with its fields empty', () => {
  const { store } = shopDraft();
  const empty = new Set(Object.keys(EMPTY_TALK));
  const written = Object.fromEntries(Object.entries(stored(1)).filter(([key]) => !empty.has(key)));
  store.writeText('shop', REQUESTS_FILE, JSON.stringify({ schemaVersion: 1, requests: [written] }));
  assert.deepEqual(readRequests(store, 'shop'), [stored(1)]);
});

test('every open request is kept, and only the newest closed ones', () => {
  const closed = Array.from({ length: MAX_CLOSED_REQUESTS + 2 }, (_, n) =>
    stored(n + 10, { status: n % 2 === 0 ? 'answered' : 'dropped' }),
  );
  const open = [stored(1), stored(2, { status: 'taken', takenAt: '2026-11-24T10:01:00.000Z' })];
  const kept = pruneRequests([open[0] ?? stored(1), ...closed, open[1] ?? stored(2)]);
  assert.equal(kept.length, MAX_CLOSED_REQUESTS + 2);
  assert.equal(kept[0]?.id, idOf(1));
  assert.equal(kept.at(-1)?.id, idOf(2));
  // The two oldest closed ones went.
  assert.equal(kept[1]?.id, idOf(12));
  const { store } = shopDraft();
  writeRequests(store, 'shop', [...open, ...closed]);
  assert.equal(readRequests(store, 'shop').length, MAX_CLOSED_REQUESTS + 2);
});
