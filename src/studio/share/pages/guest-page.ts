// The page a guest who joined sees: a bar with who is in, the shown version in the studio's canvas
// (one card, nothing to edit), and the comments' column. `/assets/guest.js` works it. The
// title and the guest's own name are drawn here; every other person's name arrives with the
// messages.

import { OPTION_PARAM, type Translate } from '../../../shared/index.ts';
import type { Shown } from '../../../shared/values/share.ts';
import { logo } from '../../pages/brand/logo.ts';
import { stage } from '../../pages/draft/draft-stage.ts';
import { COMMENT_TEXT_KEYS } from '../../pages/editor/edit-texts-comments.ts';
import { html, scriptJson, trusted } from '../../pages/html.ts';
import { page } from '../../pages/shell.ts';
import type { Skin } from '../../pages/skin.ts';
import { WIDTHS } from '../../views/draft-query.ts';

/** The words of the canvas and the comments the guest's script shows, each under `studio.edit.`. */
const CANVAS_KEYS = [
  'canvas.cardTitle',
  'canvas.minimap',
  'canvas.size.preset',
  'canvas.size.custom',
  'canvas.width.390',
  'canvas.width.768',
  'canvas.width.1280',
  'canvas.width.1920',
  'canvas.views.back',
  'canvas.views.save',
  'canvas.views.name',
  'canvas.views.rename',
  'canvas.views.delete',
  'canvas.views.empty',
  'canvas.together.on',
  'canvas.together.off',
  'zoom.out',
  'zoom.in',
  'zoom.level',
  'zoom.menu',
  'zoom.fit',
  'zoom.selection',
  'board.variant.label',
  ...COMMENT_TEXT_KEYS,
  'changes.ago.now',
  'changes.ago.min',
  'changes.ago.hour',
  'changes.ago.day',
] as const;

/** The guest's own words, each under `studio.guest.`. */
const GUEST_KEYS = [
  'said',
  'left',
  'back',
  'again',
  'lost',
  'over',
  'access',
  'notShared',
  'people',
  'you',
  'name',
  'name.taken',
] as const;

/** The words of a person's row, each under `studio.share.guest.`, shared with the host's panel. */
const ROW_KEYS = ['here', 'away', 'show', 'where', 'nowhere'] as const;

/** The page's block of texts: what its script may ask for by name. */
export function guestTexts(t: Translate): Record<string, string> {
  return Object.fromEntries([
    ...CANVAS_KEYS.map((key) => [key, t(`studio.edit.${key}`)]),
    ...GUEST_KEYS.map((key) => [`guest.${key}`, t(`studio.guest.${key}`)]),
    ...ROW_KEYS.map((key) => [`guest.${key}`, t(`studio.share.guest.${key}`)]),
  ]);
}

/** `host`: the tunnel's name without a port; the frames talk to the page on its TLS port. */
export function guestPage(
  deps: { t: Translate; skin: Skin },
  input: {
    title: string;
    nonce: string;
    host: string;
    key: string;
    shown: Shown;
    name: string;
  },
): string {
  const { t } = deps;
  const { shown, title, nonce } = input;
  const preset = WIDTHS.find((width) => width === shown.width);
  const query = new URLSearchParams({ state: shown.state });
  for (const [id, value] of Object.entries(shown.choice)) query.set(`${OPTION_PARAM}${id}`, value);
  const canvas = stage({
    t,
    host: `${input.host}:443`,
    width: preset ?? 1280,
    view: preset === undefined ? shown.width : null,
    name: title,
    version: shown.version,
    built: true,
    slug: 'draft',
    src: `/f/${input.key}/draft/v${shown.version}/html/index.html?${query.toString()}`,
    compare: null,
    board: [],
  });
  const custom = preset === undefined ? html` data-view="${shown.width}"` : '';
  const script = shown.script === undefined ? '' : html` data-script="${shown.script}"`;
  const attrs = html` data-state="${shown.state}" data-version="${shown.version}" data-width="${preset ?? 1280}"${custom} data-mode="preview" data-build="${shown.build}"${script}`;
  const people = html`<button type="button" class="k-btn share-people" data-guest="people" popovertarget="guest-people"><span class="share-person"><span class="share-name">${input.name}</span></span></button>`;
  const actions = html`<span class="guest-actions"><button type="button" class="k-btn" data-guest="view" aria-pressed="false">${t('studio.guest.view')}</button><button type="button" class="k-btn" data-guest="open-comments" aria-controls="guest-comments" aria-expanded="false">${t('studio.edit.comments.title')}<span class="k-count"></span></button><button type="button" class="k-btn" data-guest="open-people" popovertarget="guest-people">${t('studio.guest.people')}<span class="k-count" data-guest="count"></span></button><button type="button" class="k-btn" data-guest="leave">${t('studio.guest.leave')}</button></span>`;
  const list = html`<div class="k-pop share-panel" id="guest-people" popover data-guest="list" aria-label="${t('studio.guest.people')}"><header class="share-panel-head"><strong>${t('studio.guest.people')}</strong></header><ul class="share-guests" data-guest="rows"></ul><p class="k-meta guest-nowhere" role="status" data-guest="nowhere"></p></div>`;
  const bar = html`<header class="k-bar guest-bar"><div class="k-bar-start">${logo('mark', { label: 'kitvas', className: 'k-logo-brand' })}<h1 class="bar-title k-clip" title="${title}">${title}</h1></div><div class="k-bar-mid"><span class="k-meta guest-said k-clip" data-guest="said"></span><button type="button" class="k-btn" data-guest="follow" aria-pressed="false" title="${t('studio.guest.follow.title')}">${t('studio.guest.follow')}</button></div><div class="k-bar-end">${people}<span class="k-sep" aria-hidden="true"></span>${actions}</div></header>`;
  const zoom = html`<div class="stage-foot"><div class="k-pop k-pill pill-zoom" data-dock="zoom" role="group" aria-label="${t('studio.edit.zoom.label')}"></div></div>`;
  const main = html`<main class="guest-page"${attrs}>${bar}<section class="stage-canvas" data-shell="canvas" aria-label="${t('studio.edit.shell.canvas')}">${canvas}${zoom}</section><p class="k-pop guest-note" data-guest="note" role="status"></p><aside class="guest-comments" id="guest-comments" data-guest="comments" aria-label="${t('studio.edit.comments.title')}" hidden></aside>${list}<script type="application/json" id="edit-texts" nonce="${nonce}">${trusted(scriptJson(guestTexts(t)))}</script><script type="module" src="/assets/guest.js" nonce="${nonce}"></script></main>`;
  return page({ title, nonce, skin: deps.skin, nav: null, chrome: 'screen', body: main });
}
