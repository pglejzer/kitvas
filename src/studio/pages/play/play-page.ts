// `/play/<slug>?version=&state=&flow=&opt-<id>=`: the player (flows design, "The player"). One screen of a
// draft in one frame under a slim bar, with the option values asked for; every address it writes
// keeps them, and a screen whose version lacks one shows its default. With no `flow` asked, the
// first flow that holds the draft is played. A press of a linked element, or of a link to an
// address, is caught in the frame and the page goes to the target's address (`client/studio/play/`),
// so the browser's back works. The markup is the contract with that script: `data-play`,
// `data-links` (the elements that lead somewhere, by their ids in the version played (the latest
// unless `version` names another), each to an address or `gone`), `data-routes` (in a flow: each
// address of it, the same way), `data-frame`, `data-channel`, `data-play-back`,
// `data-play-restart`, `data-play-close`, `data-play-note` with its `data-gone` and `data-missing`
// texts. No editor marks, outlines or panels.

import {
  builtIds,
  type DraftStore,
  flowsWith,
  latestVersion,
  linkProblem,
  linksNow,
  loadDraft,
  readOptions,
  targetProblem,
  versionFolder,
  versionInfo,
  walkFlow,
} from '../../../drafts/index.ts';
import {
  type Flow,
  type FlowsFile,
  KitvasError,
  type LinkTarget,
  OPTION_PARAM,
  type Translate,
} from '../../../shared/index.ts';
import { newChannel } from '../../security/token.ts';
import { pickOptions, pickState, pickVersion } from '../../views/draft-query.ts';
import { withChannel } from '../draft/frame-channel.ts';
import { type FrameOrigin, frameSrc } from '../draft/frame-src.ts';
import type { PageRequest } from '../gallery.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { barStatusSlot, homeLink, page } from '../shell.ts';
import type { Skin } from '../skin.ts';

export type PlayPageDeps = {
  drafts: DraftStore;
  t: Translate;
  skin: Skin;
  frame: FrameOrigin;
  flows(): FlowsFile;
};

type PlayLinks = Record<string, { href: string } | { gone: true }>;

/**
 * The player's address for a place; a link with no state leads to the draft's default one. `kept`
 * is the rest of the address every place keeps: the flow and the option values.
 */
function playHref(drafts: DraftStore, to: LinkTarget, kept: string): string {
  const state =
    to.state ??
    versionInfo(drafts, to.draft, latestVersion(loadDraft(drafts, to.draft))).states.default;
  return `/play/${to.draft}?state=${state}${kept}`;
}

/**
 * The links a press can follow, by the id the element has in `version`. A link to another state of
 * this draft keeps `held`, the version asked for; another draft opens at its latest.
 */
function playLinks(
  drafts: DraftStore,
  slug: string,
  version: number,
  kept: string,
  held: string,
): PlayLinks {
  const built = builtIds(drafts, slug, version);
  const links: PlayLinks = {};
  for (const link of linksNow(drafts, slug, version)) {
    if (link.current === null) continue;
    const problem = linkProblem(drafts, link, built);
    // An element the build lacks cannot be pressed.
    if (problem === 'element') continue;
    const stay = link.to.draft === slug ? held : '';
    links[link.current] =
      problem === null ? { href: `${playHref(drafts, link.to, kept)}${stay}` } : { gone: true };
  }
  return links;
}

/** Each address of the flow with the player address it leads to; `held` as in `playLinks`. */
function playRoutes(drafts: DraftStore, flow: Flow, slug: string, kept: string, held: string) {
  return flow.routes.map(({ path, to }) => {
    if (targetProblem(drafts, to) !== null) return { path, gone: true };
    const stay = to.draft === slug ? held : '';
    return { path, href: `${playHref(drafts, to, kept)}${stay}` };
  });
}

/** The address of a screen: the route to this state, else the one to its draft with no state. */
function addressOf(flow: Flow, slug: string, state: string): string | null {
  const own = flow.routes.filter((route) => route.to.draft === slug);
  const route =
    own.find((one) => one.to.state === state) ?? own.find((one) => one.to.state === undefined);
  return route?.path ?? null;
}

function bar(
  t: Translate,
  parts: {
    slug: string;
    close: string;
    title: string;
    state: string;
    flow: Html | '';
    step: string | null;
    address: string | null;
    restart: string | null;
  },
): Html {
  const word = (key: string): Html => html`<span class="k-bar-word">${t(key)}</span>`;
  const back = html`<button type="button" class="k-btn" data-play-back aria-label="${t('studio.play.back')}">${icon('arrow-left')}${word('studio.play.back')}</button>`;
  const step = parts.step === null ? '' : html`<span class="play-step k-meta">${parts.step}</span>`;
  const address =
    parts.address === null
      ? ''
      : html`<span class="play-address k-mono k-clip">${parts.address}</span>`;
  const restart =
    parts.restart === null
      ? ''
      : html`<a class="k-btn" data-play-restart href="${parts.restart}" aria-label="${t('studio.play.restart')}">${icon('refresh')}${word('studio.play.restart')}</a>`;
  const close = html`<a class="k-btn" data-play-close href="${parts.close}" aria-label="${t('studio.play.close')}">${icon('close')}${word('studio.play.close')}</a>`;
  const note = html`<p class="k-pop play-note" role="status" data-play-note data-gone="${t('studio.play.gone')}" data-missing="${t('studio.play.noScreen')}"></p>`;
  return html`<header class="k-bar play-bar"><div class="k-bar-start">${homeLink(t, 'mark')}${back}${parts.flow}</div><div class="k-bar-mid"><span class="play-screen k-clip">${parts.title}<span class="k-meta">${parts.state}</span></span>${step}${address}</div><div class="k-bar-end">${barStatusSlot(t)}${restart}${close}</div>${note}</header>`;
}

export function playPage(deps: PlayPageDeps, slug: string, request: PageRequest): string {
  const { drafts, t } = deps;
  const draft = loadDraft(drafts, slug);
  // A craft draft has no screen to play.
  if (draft.kind === 'craft') throw new KitvasError('DRAFT_NOT_FOUND', { slug });
  const latest = latestVersion(draft);
  const version = pickVersion(request.query, draft);
  const older = version !== latest;
  const info = versionInfo(drafts, slug, version);
  const state = pickState(request.query, info.states);
  const stateLabel = info.states.states.find((one) => one.id === state)?.label ?? state;
  const asked = request.query.get('flow');
  const flows = deps.flows();
  const flow = flows.flows.find((one) => one.id === asked) ?? flowsWith(drafts, flows, slug)[0];
  const flowId = flow?.id ?? null;
  const values = new URLSearchParams(
    [...request.query].filter(([name]) => name.startsWith(OPTION_PARAM)),
  ).toString();
  const kept = `${flowId === null ? '' : `&flow=${flowId}`}${values === '' ? '' : `&${values}`}`;
  const choice = pickOptions(request.query, readOptions(drafts, slug, versionFolder(version)));

  const walk = flow === undefined ? null : walkFlow(drafts, flow);
  const at = walk?.screens.findIndex((stop) => stop.draft === slug && stop.state === state) ?? -1;
  const step =
    walk !== null && at >= 0
      ? t('studio.play.step', { step: at + 1, count: walk.screens.length })
      : null;
  const restart =
    flow !== undefined && walk?.start === null ? playHref(drafts, flow.start, kept) : null;

  const channel = newChannel();
  const src = withChannel(
    frameSrc(deps.frame, request.host, { slug, version, state, choice }),
    channel,
    request.host,
  );
  const stage = info.built
    ? html`<iframe src="${src}" data-frame="play" data-channel="${channel}" name="${channel}" sandbox="allow-scripts" referrerpolicy="no-referrer" title="${t('studio.page.frame', { title: draft.title })}"></iframe>`
    : html`<div class="k-empty play-empty"><p role="status">${t('studio.play.waiting')}</p></div>`;
  const flowName =
    flow === undefined ? '' : html`<span class="play-flow k-clip">${flow.name}</span>`;
  const held = older ? `&version=${version}` : '';
  const links = JSON.stringify(playLinks(drafts, slug, version, kept, held));
  const routes =
    flow === undefined
      ? ''
      : html` data-routes="${JSON.stringify(playRoutes(drafts, flow, slug, kept, held))}"`;
  const address = flow === undefined ? null : addressOf(flow, slug, state);
  const close = older ? `/drafts/${slug}?version=${version}` : `/drafts/${slug}`;
  const body = html`<main class="play" data-play data-links="${links}"${routes}>${bar(t, { slug, close, title: draft.title, state: stateLabel, flow: flowName, step, address, restart })}<div class="play-stage">${stage}</div><script type="module" src="/assets/play.js"></script></main>`;
  return page({
    title: draft.title,
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: null },
    chrome: 'screen',
    body,
  });
}
