// `/kit/<id>`: one kit's catalog, with its tokens, components, icons and problems. The catalog
// shows one part at a time (`?view=<id>`, picked on the left); the problems show above every part.
// It has the library's layout (`library/`): the menu, the search and the parts on the left, the
// head and the cards on the right, then the foot line.

import { type KitStore, loadKit } from '../../../kit/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { readStampFile, readVerifyJson, refFileExists } from '../../frame/catalog-files.ts';
import { NO_PREVIEWS, type PalettePreviews, palettePreviews } from '../../previews/answer.ts';
import { iconsView } from '../../views/kit-icons.ts';
import {
  codeView,
  lookView,
  type OutdatedEntry,
  sourceNoun,
  verifyView,
} from '../../views/kit-status.ts';
import { partitionAdded, scaleRules, splitTokens, typeRules } from '../../views/kit-tokens.ts';
import { groupComponents, shownPart, swatchRules } from '../../views/kit-view.ts';
import { addedNote } from '../added-mark.ts';
import { catalogRefSrc, catalogSrc, type FrameOrigin } from '../draft/frame-src.ts';
import { type Html, html, trusted } from '../html.ts';
import { page } from '../shell.ts';
import type { Skin } from '../skin.ts';
import { startFoot } from '../start/foot.ts';
import { iconsParts } from './kit-icons.ts';
import { entries } from './kit-list.ts';
import { kitSide } from './kit-nav.ts';
import { kitHead, verifyCard } from './kit-provenance.ts';
import { componentParts, problemsSection } from './kit-sections.ts';
import { tokenParts } from './kit-token-view.ts';

export type KitPageDeps = {
  kits: KitStore;
  /** The project folder, where the built examples are; without it no example is built. */
  project?: string | undefined;
  t: Translate;
  skin: Skin;
  frame: FrameOrigin;
  /** The kits' previews, where the studio makes them: the icons are drawn from their sheet. */
  previews?: PalettePreviews | undefined;
  /** The running kitvas version, for the foot line. */
  version: string;
  /** The id of the kit the project uses. */
  projectKit(): string;
  /** The components of a kit whose project files changed since they were copied; none when left out. */
  outdated?: ((kit: string) => OutdatedEntry[]) | undefined;
};
/** The Host names the example frames' address and the studio in the foot line. */
export type KitRequest = { nonce: string; host: string };
/** `view` is the part the address asks for (`?view=`); the first part shows without one. */
export type KitPageRequest = KitRequest & { view?: string | undefined };

const HIDDEN = trusted(' hidden');

/** The foot line and the script, the same on every kit page. */
export function pageEnd(deps: KitPageDeps, request: KitRequest): Html {
  const foot = startFoot({ t: deps.t, version: deps.version, host: request.host });
  return html`${foot}<script type="module" nonce="${request.nonce}" src="/assets/kit.js"></script>`;
}

/**
 * An unknown kit is `KIT_NOT_FOUND`; the studio answers it as a 404. A kit that cannot be read is
 * `KIT_INVALID`: the route shows `kitUnreadablePage` for it.
 */
export function kitPage(deps: KitPageDeps, id: string, request: KitPageRequest): string {
  const { t } = deps;
  const loaded = loadKit(deps.kits, id);
  const { kit } = loaded;
  const { project } = deps;
  const stamp = project === undefined ? undefined : readStampFile(project, kit.id);
  const iconNames = kit.icons?.source === 'component' ? kit.icons.names : [];
  // The sheet is asked for once the examples were built: its job builds the same catalog.
  const previews =
    stamp === undefined || iconNames.length === 0
      ? NO_PREVIEWS
      : palettePreviews(deps.previews, kit.id, request.host);
  const icons = iconsView(iconNames, previews);
  const rules = [
    ...[swatchRules, scaleRules, typeRules].map((rulesOf) => rulesOf(loaded.tokens)),
    icons.rules,
  ]
    .filter((text) => text !== '')
    .join('\n');
  const verified = project === undefined ? undefined : readVerifyJson(project, kit.id);
  const verify = verifyView(verified, loaded.hash);
  const code = codeView({
    source: kit.source,
    verify,
    components: kit.components.map((component) => component.name),
    file: verified,
    outdated: deps.outdated?.(kit.id),
  });
  const catalog = {
    t,
    kit: kit.id,
    stamp,
    originals: code?.originals,
    host: request.host,
    src: (example: string) => catalogSrc(deps.frame, request.host, { kitId: kit.id, example }),
    ...(project === undefined
      ? {}
      : {
          refs: {
            has: (file: string) => refFileExists(project, kit.id, file),
            src: (file: string) => catalogRefSrc(deps.frame, request.host, { kitId: kit.id, file }),
            look: lookView(verified, loaded.hash),
          },
        }),
  };
  const ready = stamp === undefined ? 'missing' : 'ready';

  const split = partitionAdded(loaded.tokens, loaded.addedTokens);
  const tokens = splitTokens(split.own);
  const added = {
    rows: split.added,
    note: addedNote(t, sourceNoun(t, kit.source)),
  };
  const parts = {
    tokens: tokenParts(t, tokens, added),
    components: componentParts(t, groupComponents(kit.components, code), catalog),
    icons: iconsParts(t, icons),
  };
  const all = [...parts.tokens, ...parts.components, ...parts.icons];
  const shown = shownPart(
    all.map((part) => part.id),
    request.view,
  );
  const problems =
    loaded.issues.length === 0
      ? undefined
      : { id: 'kit-problems', label: t('studio.kit.problemsTitle'), count: loaded.issues.length };
  const side = kitSide(t, entries(deps.kits), kit, { ...parts, problems, shown });
  // Every part is in the page, so the search finds in all of them; all but one are hidden.
  const views = all.map(
    (part) =>
      html`<div class="kit-view" data-view="${part.id}"${part.id === shown ? '' : HIDDEN}>${part.body}</div>`,
  );

  const head = kitHead(t, {
    id: kit.id,
    name: kit.name,
    version: kit.version,
    source: kit.source,
    components: kit.components.length,
    tokens: loaded.tokens.length,
    verify,
    counts: code?.counts,
  });

  // While the sheet is being made the page waits for that job, then loads again.
  const making = previews.state === 'making' ? trusted(' data-icons="making"') : '';
  const body = html`<main class="k-page start library kit-page" data-kit="${kit.id}" data-catalog="${ready}"${making}>
${side}
<div class="lib-main">
${head}
<div class="kit-main" data-view-main>
${verifyCard(t, kit.id, verify)}
${problemsSection(t, loaded.issues)}
${views}
<p class="k-quiet" data-search-empty hidden>${t('studio.kit.noMatch')}</p>
</div>
</div>
${pageEnd(deps, request)}
</main>`;
  const ruleBlock = html`<style nonce="${request.nonce}">${trusted(rules)}</style>`;
  return page({
    title: kit.name,
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: 'kit' },
    body: html`${ruleBlock}${body}`,
  });
}
