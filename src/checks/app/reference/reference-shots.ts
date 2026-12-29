// Use case: `kitvas draft reference`. Shoots pages made by people into an existing draft's
// `reference/shots/`, one file per address, so a later run adds to the folder.

import { join } from 'node:path';
import { type DraftStore, loadDraft } from '../../../drafts/index.ts';
import { WEB_URL } from '../../../kit/index.ts';
import { KitvasError, pool, type Translate } from '../../../shared/index.ts';
import { REFERENCE_DIR } from '../../domain/rework/before.ts';
import { type ShooterDeps, shotError, withShooter } from './shooter.ts';

export type ReferenceDeps = ShooterDeps & { drafts: DraftStore; t: Translate };

export type ReferenceInput = { slug: string; urls: string[]; allowPrivate: boolean };

export type ReferencePage =
  | { url: string; state: 'shot'; path: string }
  | { url: string; state: 'failed' | 'blocked'; message: string };

export type ReferenceResult = { slug: string; pages: ReferencePage[] };

/** The width a reference page is shot at. */
const REFERENCE_WIDTH = 1280;

/** How many pages are open at once: most of the time goes to waiting for them to load. */
const PAGES_AT_ONCE = 4;

/** The most characters of a file name before its extension. */
const MAX_NAME = 80;

/** A file name from an address: host and path in lower case, every other run one `-`. */
function shotName(url: string): string {
  const { host, pathname } = new URL(url);
  return `${host}${pathname}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_NAME)
    .replace(/-+$/g, '');
}

/** Shoots each page; one that fails or is refused is told and the others go on. */
export async function shootReferences(
  deps: ReferenceDeps,
  input: ReferenceInput,
): Promise<ReferenceResult> {
  const { slug, urls } = input;
  for (const url of urls) {
    if (!WEB_URL.test(url)) {
      throw new KitvasError('USAGE', { detail: deps.t('craft.new.badUrl', { url }) });
    }
  }
  loadDraft(deps.drafts, slug);
  const folder = join(deps.drafts.dir(slug), REFERENCE_DIR, 'shots');
  const pages = await withShooter(deps, input.allowPrivate, (shoot) =>
    pool(urls, PAGES_AT_ONCE, async (url): Promise<ReferencePage> => {
      const path = join(folder, `${shotName(url)}.png`);
      const outcome = await shoot(url, REFERENCE_WIDTH, path);
      if (outcome.state === 'shot') return { url, state: 'shot', path };
      const error = shotError(url, outcome);
      return { url, state: outcome.state, message: deps.t(`error.${error.code}`, error.params) };
    }),
  );
  return { slug, pages };
}
