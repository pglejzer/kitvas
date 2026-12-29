// `/sketches/<slug>?version=&show=`: the quick sketches of a draft's first screen, one value each of
// the option `direction`. Without `show` all of them side by side as live miniatures; with it one of
// them large. Both views are plain links. A version that is no sketch redirects to the draft page,
// which redirects a sketch here. The script (`client/studio/sketches/`) sends the choice:
// `data-sketches`, `data-slug`, `data-sketch-choose` with its `data-text-*` and `data-sketch-note`
// are the contract with it.

import {
  type DraftStore,
  latestVersion,
  loadDraft,
  sketchesOption,
  versionInfo,
} from '../../../drafts/index.ts';
import {
  DIRECTION_OPTION,
  type DraftOption,
  KitvasError,
  type Translate,
} from '../../../shared/index.ts';
import type { PageReply } from '../../http/router.ts';
import { newChannel } from '../../security/token.ts';
import { pickVersion, versionParam } from '../../views/draft-query.ts';
import { withChannel } from '../draft/frame-channel.ts';
import { type FrameOrigin, frameSrc } from '../draft/frame-src.ts';
import type { PageRequest } from '../gallery.ts';
import { type Html, html, trusted } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { barStatusSlot, homeLink, page } from '../shell.ts';
import type { Skin } from '../skin.ts';

export type SketchesPageDeps = {
  drafts: DraftStore;
  t: Translate;
  skin: Skin;
  frame: FrameOrigin;
};

type Sketch = DraftOption['values'][number];

/** What a frame and a button of one sketch are made from. */
type Shown = {
  t: Translate;
  version: number;
  /** The frame's address and channel attributes, a new channel on each call. */
  frameAttributes(id: string): Html;
};

function chooseButton(shown: Shown, sketch: Sketch, kind: string, describedBy: string): Html {
  const { t, version } = shown;
  const { id, label } = sketch;
  const note = t('studio.sketches.note', {
    label,
    option: DIRECTION_OPTION,
    value: id,
    version,
  });
  const choose = t('studio.sketches.choose');
  const keep = t('studio.sketches.noteKeep', {
    label,
    option: DIRECTION_OPTION,
    value: id,
    version,
  });
  return html`<button type="button" class="k-btn ${kind}" data-sketch-choose aria-describedby="${describedBy}" data-text-note="${note}" data-text-note-keep="${keep}" data-text-confirm="${t('studio.sketches.confirm.title', { label })}" data-text-choose="${choose}" data-text-chosen="${t('studio.sketches.chosen')}" data-text-sent="${t('studio.sketches.sent', { label })}" data-text-failed="${t('studio.sketches.failed', { label })}">${choose}</button>`;
}

/** The frame's address and channel attributes for one value of a sketched version. */
export function sketchFrame(
  frame: FrameOrigin,
  host: string,
  info: ReturnType<typeof versionInfo>,
  fallback: string,
): (id: string) => Html {
  return (id) => {
    const channel = newChannel();
    // The default value needs no name in the address (`offDefault`).
    const choice = id === fallback ? {} : { [DIRECTION_OPTION]: id };
    const src = withChannel(
      frameSrc(frame, host, {
        slug: info.slug,
        version: info.number,
        state: info.states.default,
        choice,
      }),
      channel,
      host,
    );
    return html`src="${src}" name="${channel}" sandbox="allow-scripts" referrerpolicy="no-referrer"`;
  };
}

/** One sketch as a live miniature nothing can reach: the link over it is the way in. */
export function sketchMiniature(attributes: Html, label: string): Html {
  return html`<div class="sketches-box"><iframe class="sketches-frame" ${attributes} loading="lazy" tabindex="-1" aria-hidden="true" title="${label}"></iframe></div>`;
}

function allView(
  shown: Shown,
  values: readonly Sketch[],
  title: string,
  href: (show: string) => string,
  draftHref: string | null,
): Html {
  const { t } = shown;
  const tiles = values.map((sketch) => {
    const name = `sketch-${sketch.id}`;
    return html`<li class="sketches-tile">${sketchMiniature(shown.frameAttributes(sketch.id), sketch.label)}<a class="sketches-open" id="${name}" href="${href(sketch.id)}">${sketch.label}</a>${chooseButton(shown, sketch, 'k-btn-line', name)}</li>`;
  });
  const toDraft =
    draftHref === null
      ? ''
      : html`<a class="k-btn k-btn-line sketches-draft" href="${draftHref}">${t('studio.sketches.toDraft')}</a>`;
  return html`<h1 class="sketches-title">${t('studio.sketches.title', { title })}</h1><p class="sketches-lead">${t('studio.sketches.lead', { count: values.length })}</p>${toDraft}<ol class="sketches-list">${tiles}</ol>`;
}

function oneView(
  shown: Shown,
  values: readonly Sketch[],
  at: number,
  sketch: Sketch,
  hrefs: { all: string; one: (show: string) => string; draft: string | null },
): Html {
  const { t } = shown;
  const step = (to: Sketch | undefined, key: string, name: 'chevron-left' | 'chevron-right') =>
    to === undefined
      ? ''
      : html`<a class="k-icon-btn" href="${hrefs.one(to.id)}" aria-label="${t(key)}" title="${t(key)}">${icon(name)}</a>`;
  const all = t('studio.sketches.all');
  const back = html`<a class="k-btn" href="${hrefs.all}" aria-label="${all}">${icon('arrow-left')}<span class="k-bar-word">${all}</span></a>`;
  const word = t('studio.sketches.toDraft');
  const toDraft =
    hrefs.draft === null
      ? ''
      : html`<a class="k-btn" href="${hrefs.draft}" aria-label="${word}">${icon('arrow-right')}<span class="k-bar-word">${word}</span></a>`;
  const bar = html`<header class="k-bar sketches-bar"><div class="k-bar-start">${homeLink(t, 'mark')}${back}</div><div class="k-bar-mid"><h1 class="sketches-name k-clip" id="sketch-name">${sketch.label}</h1><span class="k-meta">${t('studio.sketches.step', { step: at + 1, count: values.length })}</span></div><div class="k-bar-end">${step(values[at - 1], 'studio.sketches.previous', 'chevron-left')}${step(values[at + 1], 'studio.sketches.next', 'chevron-right')}${barStatusSlot(t)}${toDraft}${chooseButton(shown, sketch, 'k-btn-primary', 'sketch-name')}</div></header>`;
  return html`${bar}<div class="sketches-stage"><iframe ${shown.frameAttributes(sketch.id)} title="${sketch.label}"></iframe></div>`;
}

export function sketchesPage(
  deps: SketchesPageDeps,
  slug: string,
  request: PageRequest,
): string | PageReply {
  const { drafts, t } = deps;
  const draft = loadDraft(drafts, slug);
  // A craft draft has no screen to sketch.
  if (draft.kind === 'craft') throw new KitvasError('DRAFT_NOT_FOUND', { slug });
  const version = pickVersion(request.query, draft);
  const named = versionParam(request.query, version);
  const option = sketchesOption(drafts, slug, version);
  if (option === undefined) {
    const location = `/drafts/${slug}${named && `?${named}`}`;
    return { status: 303, body: '', headers: { location } };
  }
  const info = versionInfo(drafts, slug, version);
  const draftHref = version === latestVersion(draft) ? null : `/drafts/${slug}`;

  const render = (body: Html, chrome: 'page' | 'screen' = 'page'): string =>
    page({
      title: draft.title,
      nonce: request.nonce,
      skin: deps.skin,
      nav: { t, current: 'sketches' },
      chrome,
      body,
    });
  const script = trusted('<script type="module" src="/assets/sketches.js"></script>');
  // The page loads itself again when a build ends, so the waiting state carries the script.
  const main = (kind: string, content: Html): Html =>
    html`<main class="${kind}" data-sketches data-slug="${slug}" data-text-confirm-body="${t('studio.sketches.confirm.body')}" data-text-keep="${t('studio.sketches.confirm.keep')}" data-text-cancel="${t('studio.trash.cancel')}">${content}<p class="k-pop sketches-note" role="status" data-sketch-note></p>${script}</main>`;

  if (!info.built) {
    const waiting = html`<div class="k-empty"><p role="status">${t('studio.sketches.waiting')}</p></div>`;
    return render(main('k-page', waiting));
  }

  const frameAttributes = sketchFrame(deps.frame, request.host, info, option.default);
  const shown: Shown = { t, version, frameAttributes };
  const address = `/sketches/${slug}`;
  const all = `${address}${named && `?${named}`}`;
  const one = (show: string): string => `${address}?show=${show}${named && `&${named}`}`;
  const at = option.values.findIndex((value) => value.id === request.query.get('show'));
  const sketch = option.values[at];
  if (sketch === undefined) {
    return render(
      main('k-page sketches', allView(shown, option.values, draft.title, one, draftHref)),
    );
  }
  const view = oneView(shown, option.values, at, sketch, { all, one, draft: draftHref });
  return render(main('sketches-one', view), 'screen');
}
