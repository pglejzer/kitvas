// The notice before a sharing. It opens on the two ways, each with a picture of it: live through the
// tunnel, or a page on claude.ai, which only Claude can make, so that way is a command to copy. A
// way's own view says what a guest can do and what to check first. The page draws it closed;
// `client/studio/share/notice.ts` opens it, changes the view and adds what the tunnel's program says.

import type { Translate } from '../../../shared/index.ts';
import { ALONE_MINUTES, MAX_GUESTS } from '../../../shared/values/share.ts';
import { logo } from '../brand/logo.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { pictureImage } from '../library/picture.ts';
import { commandBox } from '../states/command.ts';
import { pointer, together } from './together.ts';

const STEPS = ['step.start', 'step.invite', 'step.stop'] as const;
const CLAUDE_STEPS = ['claude.step.ask', 'claude.step.invite', 'claude.step.apply'] as const;

type Way = 'live' | 'claude';

/**
 * The closed `<dialog>`; its `data-share-*` parts are the contract with the script. `picture` is
 * the address of the picture its screens show over the title.
 */
export function shareNotice(
  t: Translate,
  slug: string,
  title: string,
  picture: string | null,
): Html {
  const say = (key: string, params?: Record<string, number>): string =>
    t(`studio.share.${key}`, params);
  const screen = html`<span>${title}</span>${picture === null ? '' : pictureImage(picture)}`;
  const note = (tone: 1 | 2, who: 'first' | 'second', words: Html): Html => {
    const name = say(`sample.${who}`);
    return html`<div class="share-note" data-tone="${tone}"><p><span class="share-disc">${name.slice(0, 1)}</span><b>${name}</b> ${say(`sample.${who}.when`)}</p>${words}</div>`;
  };
  const scenes: Record<Way, Html> = {
    live: together(
      logo('mark'),
      html`<div class="share-screen">${screen}</div><div class="share-screen share-screen-wide">${screen}</div><div class="share-screen share-screen-phone">${screen}</div>${pointer(0, t('studio.guest.you'))}${pointer(1, say('sample.first'))}${pointer(2, say('sample.second'))}<p class="share-said" data-tone="1">${say('sample.said')}</p>`,
    ),
    claude: html`<div class="share-scene"><div class="share-web"><p>claude.ai</p><div>${screen}</div></div>${note(1, 'first', html`<p>${say('sample.said')}</p><p class="share-answer"><b>Claude</b> ${say('sample.done')}</p>`)}${note(2, 'second', html`<p>${say('sample.liked')}</p>`)}</div>`,
  };
  const card = (way: Way): Html =>
    html`<article class="share-way"><div class="k-dark share-way-scene" aria-hidden="true">${scenes[way]}</div>
<h3><button type="button" data-share-pick="${way}">${say(`way.${way}`)}${icon('chevron-right')}</button></h3><p>${say(`way.${way}.text`)}</p>
<dl>${(['need', 'works'] as const).map(
      (fact) =>
        html`<dt>${say(fact)}</dt><dd>${say(`way.${way}.${fact}`, { max: MAX_GUESTS })}</dd>`,
    )}</dl></article>`;
  const view = (way: Way, steps: readonly string[], rest: Html, start: Html | string): Html =>
    html`<div class="share-view" data-share-view="${way}" hidden>
<div class="k-dark share-stage"><div class="share-words"><h2 tabindex="-1">${say(`${way}.title`)}</h2><p>${say(`${way}.lead`, { max: MAX_GUESTS })}</p></div><div aria-hidden="true">${scenes[way]}</div></div>
<div class="share-side"><div class="share-in">
<p class="share-guests-can"><strong>${say(way === 'live' ? 'guests' : 'claude.guests')}</strong> ${say(way === 'live' ? 'guests.not' : 'claude.guests.more')}</p>
<ol class="share-parts">${steps.map(
      (key) =>
        html`<li><strong>${say(key)}</strong><p>${say(`${key}.text`, { minutes: ALONE_MINUTES })}</p></li>`,
    )}</ol>
${rest}
</div>
<div class="k-actions share-foot"><button type="button" class="k-btn share-back" data-share-back="${way}">${icon('arrow-left')}${say('back')}</button>${start}</div></div>
</div>`;
  return html`<dialog class="k-pop k-dialog share-notice" data-share-notice aria-label="${say('open')}">
<div class="share-ways" data-share-view="ways"><h2>${say('ways')}</h2>${card('live')}${card('claude')}</div>
${view(
  'live',
  STEPS,
  html`<div class="share-tool" role="status" data-share-tool></div>
<div class="share-consent"><p><strong>${say('before')}</strong> ${say('before.text')}</p>
<label class="share-confirm"><input type="checkbox" data-share-confirm><span><strong>${say('confirm')}</strong><span>${say('own')}</span></span></label></div>`,
  html`<p class="share-error" role="alert" data-share-error></p><button type="button" class="k-btn k-btn-primary" data-share-start disabled>${say('start')}</button>`,
)}
${view(
  'claude',
  CLAUDE_STEPS,
  html`${commandBox(t, `/kitvas:handoff claude ${slug}`, { copy: true })}
<p class="share-check"><strong>${say('before')}</strong> ${say('claude.before.text')}</p>`,
  '',
)}
<button type="button" class="k-icon-btn share-close" data-share-cancel aria-label="${say('cancel')}" title="${say('cancel')}">${icon('close')}</button>
</dialog>`;
}
