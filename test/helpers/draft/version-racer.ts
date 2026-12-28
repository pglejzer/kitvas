// One of two processes that start the next version of `shop` at the same moment. Each waits in its
// copy until the other is in its copy too, so both have read the same draft.json.

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFsDraftStore } from '../../../src/drafts/adapters/fs-draft-store.ts';
import { addVersion, type DraftStore, startEditSession } from '../../../src/drafts/index.ts';
import { KitvasError, sleepSync } from '../../../src/shared/index.ts';
import { NOW } from './drafts.ts';

/** What a racer sends back: the version it made, or the code of the error it got. */
export type RaceAnswer = { version: number } | { code: string };

const [root = '', marks = '', me = '', other = ''] = process.argv.slice(2);
const store = createFsDraftStore(root);

function meet(): void {
  writeFileSync(join(marks, me), '');
  const end = Date.now() + 20_000;
  while (!existsSync(join(marks, other))) {
    if (Date.now() > end) throw new Error(`${other} never came`);
    sleepSync(5);
  }
}

const racing: DraftStore = {
  ...store,
  copyDir(slug, from, to) {
    store.copyDir(slug, from, to);
    meet();
  },
};

function race(): RaceAnswer {
  try {
    // The editor's first edit against the command.
    if (me === 'studio') return { version: startEditSession(racing, 'shop', NOW) };
    return { version: addVersion(racing, 'shop', NOW).version };
  } catch (error) {
    if (!(error instanceof KitvasError)) throw error;
    return { code: error.code };
  }
}

process.send?.(race());
