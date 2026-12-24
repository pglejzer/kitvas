// The notice before a sharing: a picture of it, what a guest can do and what to check first. The
// page draws it closed; `client/studio/share/notice.ts` opens it and adds what the tunnel's program
// says.

import type { Translate } from '../../../shared/index.ts';
import { ALONE_MINUTES, MAX_GUESTS } from '../../../shared/values/share.ts';
import { logo } from '../brand/logo.ts';
import { type Html, html } from '../html.ts';
import { pictureImage } from '../library/picture.ts';
import { pointer, together } from './together.ts';

const STEPS = ['start', 'invite', 'stop'] as const;

/**
 * The closed `<dialog>`; its `data-share-*` parts are the contract with the script. `picture` is
 * the address of the picture its screens show over the title.
 */
export function shareNotice(t: Translate, title: string, picture: string | null): Html {
  const say = (key: string, params?: Record<string, number>): string =>
    t(`studio.share.${key}`, params);
  const steps = STEPS.map(
    (id) =>
      html`<li><strong>${say(`step.${id}`)}</strong><p>${say(`step.${id}.text`, { minutes: ALONE_MINUTES })}</p></li>`,
  );
  const screen = html`<span>${title}</span>${picture === null ? '' : pictureImage(picture)}`;
  const things = html`<div class="share-screen" aria-hidden="true">${screen}</div><div class="share-screen share-screen-wide" aria-hidden="true">${screen}</div><div class="share-screen share-screen-phone" aria-hidden="true">${screen}</div>${pointer(0, t('studio.guest.you'))}${pointer(1, say('sample.first'))}${pointer(2, say('sample.second'))}<p class="share-said" data-tone="1" aria-hidden="true">${say('sample.said')}</p>`;
  return html`<dialog class="k-pop k-dialog share-notice" data-share-notice aria-labelledby="share-notice-title">
<div class="k-dark share-stage"><div class="share-words"><h2 id="share-notice-title">${say('title')}</h2><p>${say('lead', { max: MAX_GUESTS })}</p></div>${together(logo('mark'), things)}</div>
<div class="share-side"><div class="share-in">
<p class="share-guests-can"><strong>${say('guests')}</strong> ${say('guests.not')}</p>
<ol class="share-parts">${steps}</ol>
<div class="share-tool" role="status" data-share-tool></div>
<div class="share-consent"><p><strong>${say('before')}</strong> ${say('before.text')}</p>
<label class="share-confirm"><input type="checkbox" data-share-confirm><span><strong>${say('confirm')}</strong><span>${say('own')}</span></span></label></div>
</div>
<div class="k-actions share-foot"><p class="share-error" role="alert" data-share-error></p><button type="button" class="k-btn" data-share-cancel>${say('cancel')}</button><button type="button" class="k-btn k-btn-primary" data-share-start disabled>${say('start')}</button></div></div>
</dialog>`;
}
