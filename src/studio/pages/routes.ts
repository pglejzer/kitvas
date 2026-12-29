// The studio's pages: the gallery of drafts, one draft, the kits, and the Guide, Shortcuts and
// Doctor pages.

import type { CheckResult } from '../../doctor/index.ts';
import { type DraftStore, listDeleted, loadDraft, sketchesOption } from '../../drafts/index.ts';
import type { KitStore } from '../../kit/index.ts';
import { type FlowsFile, httpStatusOf, KitvasError, type Translate } from '../../shared/index.ts';
import { KitParams, NoParams, SlugParams } from '../api/schemas.ts';
import { type PageRoute, pageRoute } from '../http/router.ts';
import type { PalettePreviews } from '../previews/answer.ts';
import { pickVersion, versionParam } from '../views/draft-query.ts';
import { noFlows } from '../views/flows.ts';
import type { OutdatedEntry } from '../views/kit-status.ts';
import { draftPage } from './draft/draft-page.ts';
import type { FrameOrigin } from './draft/frame-src.ts';
import { galleryPage } from './gallery.ts';
import { doctorPage } from './info/doctor.ts';
import { guidePage } from './info/guide.ts';
import { shortcutsPage } from './info/shortcuts.ts';
import { kitListPage } from './kit/kit-list-page.ts';
import { kitPage } from './kit/kit-page.ts';
import { kitUnreadablePage } from './kit/kit-unreadable.ts';
import { playPage } from './play/play-page.ts';
import { sketchesListPage } from './sketches/sketches-list.ts';
import { sketchesPage } from './sketches/sketches-page.ts';
import type { Skin } from './skin.ts';
import { deletedPage } from './trash/trash-list.ts';

export type PageDeps = {
  drafts: DraftStore;
  /** For the name of the kit a draft was built from. */
  kits: KitStore;
  /** The project folder: where the built examples of the kits are. */
  project?: string | undefined;
  t: Translate;
  /** The studio's style sheet, from `studioSkin`. */
  skin: Skin;
  frame: FrameOrigin;
  /** The kits' previews: a kit's page draws its icons from their sheet. */
  previews?: PalettePreviews | undefined;
  /** The running kitvas version. */
  version: string;
  /** The id of the kit the project uses (`kit use`); `base` when it chose none. */
  projectKit(): string;
  /** The components of a kit whose project files changed since they were copied; none when left out. */
  outdated?: ((kit: string) => OutdatedEntry[]) | undefined;
  /** The doctor's checks and its report with nothing private; left out where the studio has no doctor. */
  doctor?: (() => Promise<{ checks: CheckResult[]; report: string }>) | undefined;
  /** The project's flows (`.kitvas/flows.json`), read on each page; none when left out. */
  flows?: (() => FlowsFile) | undefined;
  /** A draft's page was made: the live loop's `opened`, where the studio builds drafts. */
  opened?: ((slug: string) => void) | undefined;
};

export function pageRoutes(given: PageDeps): PageRoute[] {
  // A studio started without flows shows none.
  const deps = { ...given, flows: given.flows ?? noFlows };
  return [
    pageRoute({
      id: 'home',
      path: '/',
      params: NoParams,
      handle: ({ query, host, nonce }) => galleryPage(deps, { query, host, nonce }),
    }),
    pageRoute({
      id: 'draft',
      path: '/drafts/{slug}',
      params: SlugParams,
      handle: ({ params, query, host, nonce }) => {
        // A draft in the trash gets a page that says so, with Restore (ADR 0064), not a bare error.
        const gone = deps.drafts.exists(params.slug, 'draft.json')
          ? undefined
          : listDeleted(deps.drafts).find((item) => item.slug === params.slug);
        if (gone) {
          const { t, skin } = deps;
          const body = deletedPage({ t, nonce, skin, slug: gone.slug, title: gone.title });
          return { status: 410, body };
        }
        // A quick sketch is only picked from, never previewed or edited: its page is the sketches.
        const version = pickVersion(query, loadDraft(deps.drafts, params.slug));
        if (sketchesOption(deps.drafts, params.slug, version)) {
          const named = versionParam(query, version);
          const location = `/sketches/${params.slug}${named && `?${named}`}`;
          return { status: 303, body: '', headers: { location } };
        }
        const page = draftPage(deps, params.slug, { query, host, nonce });
        deps.opened?.(params.slug);
        return page;
      },
    }),
    pageRoute({
      id: 'play',
      path: '/play/{slug}',
      params: SlugParams,
      handle: ({ params, query, host, nonce }) => {
        const page = playPage(deps, params.slug, { query, host, nonce });
        deps.opened?.(params.slug);
        return page;
      },
    }),
    pageRoute({
      id: 'sketches-list',
      path: '/sketches',
      params: NoParams,
      handle: ({ query, host, nonce }) => sketchesListPage(deps, { query, host, nonce }),
    }),
    pageRoute({
      id: 'sketches',
      path: '/sketches/{slug}',
      params: SlugParams,
      handle: ({ params, query, host, nonce }) => {
        const page = sketchesPage(deps, params.slug, { query, host, nonce });
        deps.opened?.(params.slug);
        return page;
      },
    }),
    pageRoute({
      id: 'kits',
      path: '/kit',
      params: NoParams,
      handle: ({ query, host, nonce }) => kitListPage(deps, { query, host, nonce }),
    }),
    pageRoute({
      id: 'kit',
      path: '/kit/{id}',
      params: KitParams,
      handle: ({ params, query, host, nonce }) => {
        try {
          return kitPage(deps, params.id, { host, nonce, view: query.get('view') ?? undefined });
        } catch (error) {
          // A kit that cannot be read or is not there gets a page that says why, not a bare error.
          if (!(error instanceof KitvasError)) throw error;
          if (error.code !== 'KIT_INVALID' && error.code !== 'KIT_NOT_FOUND') throw error;
          const body = kitUnreadablePage(deps, params.id, { host, nonce }, error);
          return { status: httpStatusOf(error.code), body };
        }
      },
    }),
    pageRoute({
      id: 'guide',
      path: '/guide',
      params: NoParams,
      handle: ({ host, nonce }) => guidePage(deps, { host, nonce }),
    }),
    pageRoute({
      id: 'shortcuts',
      path: '/shortcuts',
      params: NoParams,
      handle: ({ host, nonce }) => shortcutsPage(deps, { host, nonce }),
    }),
    pageRoute({
      id: 'doctor',
      path: '/doctor',
      params: NoParams,
      handle: ({ host, nonce }) => doctorPage(deps, { host, nonce }),
    }),
  ];
}
