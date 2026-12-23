// The block of the first run on `/`: the logo, one sentence, the start switch and a line of facts.
// It stands in the inverted scope (`k-inverse`, `theme/`), so the shared controls inside it need no
// colours of their own. The start switch, which "New draft" of the library holds too, is markup
// for `client/studio/start/switch.ts`: change both together. Without the script every command is
// shown, one under another.

import type { Translate } from '../../../shared/index.ts';
import { START_CHOICES } from '../../views/start.ts';
import { logo, logoEntrance } from '../brand/logo.ts';
import { type Html, html, trusted } from '../html.ts';
import { commandBox } from '../states/command.ts';

export type BlockInput = {
  t: Translate;
  nonce: string;
  /** The name of the kit the project uses. */
  kitName: string;
};

export function startSwitch(t: Translate): Html {
  const buttons = START_CHOICES.map(
    (choice, index) =>
      html`<button type="button" data-choice="${choice.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${t(`studio.start.choice.${choice.id}.name`)}</button>`,
  );
  const panels = START_CHOICES.map((choice, index) => {
    const shown = index === 0 ? trusted(' data-on') : '';
    return html`<div class="start-choice" data-panel="${choice.id}"${shown}>${commandBox(t, choice.command, { copy: true })}<p class="start-what">${t(`studio.start.choice.${choice.id}.line`)} ${t('studio.start.copyHint')}</p></div>`;
  });
  return html`<div class="start-go" data-start><div class="k-seg start-seg" role="group" aria-label="${t('studio.start.choice.label')}">${buttons}</div>${panels}</div>`;
}

function facts({ t, kitName }: BlockInput): Html {
  const kit = html`<a class="start-kit" href="/kit" title="${kitName}">${t('studio.start.facts.kit', { name: kitName })}</a>`;
  return html`<p class="start-meta"><span>${kit}</span><span>${t('studio.start.facts.none')}</span></p>`;
}

export function startBlock(input: BlockInput): Html {
  const { t, nonce } = input;
  const lead = html`<p class="start-lead"><strong>${t('studio.start.lead.strong')}</strong>${t('studio.start.lead.rest')}</p>`;
  return html`<section class="start-block k-inverse">${logo('mark', { className: 'start-giant' })}<div class="start-block-in"><div class="start-brand">${logoEntrance(nonce)}<h1 class="start-name">${logo('full', { label: t('studio.start.name'), play: true })}</h1>${lead}${startSwitch(t)}${facts(input)}</div></div></section>`;
}
