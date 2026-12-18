// Use cases around scenes.json (ADR 0156): reading it in one place and checking it.

import type { Issue } from '../../../shared/index.ts';
import { parseScenes, type Scenes, scenesIssues } from '../../domain/scenes.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { readRaw } from '../json/read-raw.ts';

const scenesPath = (base: string): string => `${base}/src/json/scenes.json`;

/** The scenes of one version folder (`v<N>`); `null` for a missing file and for one that does not read. */
export function readScenes(store: DraftStore, slug: string, base: string): Scenes | null {
  return parseScenes(readRaw(store, slug, scenesPath(base)));
}

/** The problems of the version's scenes file; `sections` are the ids of the layout's sections. */
export function checkScenes(
  store: DraftStore,
  slug: string,
  base: string,
  sections: readonly string[],
): Issue[] {
  return scenesIssues(readRaw(store, slug, scenesPath(base)), sections);
}
