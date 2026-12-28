// The small files the person's work is kept in: a write never goes over one that does not read.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  acceptWaiver,
  addNote,
  appendRenames,
  type DraftStore,
  readLinks,
  readNotes,
  readRenames,
  readView,
  readWaivers,
  saveView,
  setLink,
} from '../../../src/drafts/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { NOW, shopDraft } from '../../helpers/draft/drafts.ts';

const BUTTON = 'sections/Hero:section/Button';
const AT = NOW.toISOString();
const NOTE = {
  id: '0b9b8c6e-4f4a-4c1e-9d55-2f1f7f1c0a01',
  element: BUTTON,
  text: 'Bigger',
  for: 'me' as const,
};
const WAIVER = { rule: 'ds/raw-color', element: BUTTON, reason: 'brand' };

/** Each file: what it holds, a write to it, and how many entries a view shows of it. */
const FILES: Record<
  string,
  { holds: object; write(store: DraftStore): unknown; shown(store: DraftStore): number }
> = {
  'notes.json': {
    holds: { notes: [{ ...NOTE, version: 1, at: AT, done: false, request: null }] },
    write: (store) => addNote(store, 'shop', NOTE, 1, NOW),
    shown: (store) => readNotes(store, 'shop').notes.length,
  },
  'view.json': {
    holds: { locked: [], hidden: [BUTTON], version: 1 },
    write: (store) => saveView(store, 'shop', { latest: 1, locked: [], hidden: [] }),
    shown: (store) => readView(store, 'shop').hidden.length,
  },
  'waivers.json': {
    holds: { waivers: [{ ...WAIVER, version: 1, at: AT }] },
    write: (store) => acceptWaiver(store, 'shop', { ...WAIVER, element: null }, NOW),
    shown: (store) => readWaivers(store, 'shop').length,
  },
  'links.json': {
    holds: { links: [{ element: BUTTON, version: 1, at: AT, to: { draft: 'shop' } }] },
    write: (store) => setLink(store, 'shop', BUTTON, null, NOW),
    shown: (store) => readLinks(store, 'shop').links.length,
  },
  'v1/edit/renames.json': {
    holds: { steps: [{ at: AT, renames: {}, created: [BUTTON] }] },
    write: (store) => appendRenames(store, 'shop', 1, { at: AT, renames: {}, created: [] }),
    shown: (store) => readRenames(store, 'shop', 1).length,
  },
};

for (const [file, { holds, write, shown }] of Object.entries(FILES)) {
  // Failed: the file read as empty, and the write deleted what it held.
  test(`${file} that does not read shows as empty, and a write leaves it as it is`, () => {
    const { store } = shopDraft();
    const good = JSON.stringify({ schemaVersion: 1, ...holds });
    store.writeText('shop', file, good);
    assert.equal(shown(store), 1, 'the file reads before it is broken');
    const conflict = `<<<<<<< ours\n${good}\n=======\n${good}\n>>>>>>> theirs\n`;
    const newer = JSON.stringify({ schemaVersion: 1, ...holds, later: true });
    for (const text of [conflict, newer]) {
      store.writeText('shop', file, text);
      assert.equal(shown(store), 0);
      assert.throws(
        () => write(store),
        (error: unknown) =>
          error instanceof KitvasError &&
          error.code === 'FILE_UNREADABLE' &&
          String(error.params.file).replaceAll('\\', '/').endsWith(`shop/${file}`),
      );
      assert.equal(store.readText('shop', file), text);
    }
  });
}
