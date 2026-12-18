// One way to read a version's JSON file for the use cases that check it.

import { KitvasError } from '../../../shared/index.ts';
import type { DraftStore } from '../../ports/draft-store.ts';

/** The file's parsed text: `undefined` when it is missing, `null` when it is not JSON. */
export function readRaw(store: DraftStore, slug: string, relPath: string): unknown {
  try {
    return store.readJson(slug, relPath);
  } catch (error) {
    if (error instanceof KitvasError) return null;
    throw error;
  }
}
