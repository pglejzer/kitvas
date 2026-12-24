// The texts of sharing: one JSON block, `#share-texts`, which the mark of every bar and the editor's
// panel read (`client/studio/share/texts.ts`). A key is `studio.share.<name>` in `locales/en.json`;
// the copy button's two words are the pages' own (`studio.page.*`).

import type { Translate } from '../../../shared/index.ts';
import { type Html, html, scriptJson, trusted } from '../html.ts';

/** The names under `studio.share.` the scripts ask for. */
export const SHARE_TEXT_KEYS = [
  'open',
  'on',
  'starting',
  'mark',
  'start',
  'opening',
  'failed',
  'tool.looking',
  'tool.found',
  'tool.about',
  'tool.missing',
  'tool.missingText',
  'tool.missingOther',
  'tool.needed',
  'confirm.needed',
  'tool.check',
  'tool.system',
  'tool.stillMissing',
  'tool.windows',
  'tool.mac',
  'tool.debian',
  'tool.downloads',
  'panel.title',
  'panel.since',
  'panel.waiting',
  'panel.stop',
  'panel.host',
  'panel.hostName',
  'panel.name',
  'panel.add',
  'panel.count',
  'guest.here',
  'guest.away',
  'guest.as',
  'guest.waiting',
  'guest.blocked',
  'guest.end',
  'guest.remove',
  'guest.renew',
  'guest.show',
  'guest.where',
  'guest.nowhere',
  'pass.magic',
  'pass.magic.text',
  'pass.copyMagic',
  'pass.code',
  'pass.code.text',
  'pass.copyLink',
  'ready',
  'ended',
] as const;

export function shareTexts(input: { t: Translate; nonce: string }): Html {
  const { t } = input;
  const texts = Object.fromEntries([
    ...SHARE_TEXT_KEYS.map((key) => [key, t(`studio.share.${key}`)]),
    ['copy', t('studio.page.copy')],
    ['copied', t('studio.page.copied')],
  ]);
  return html`<script type="application/json" id="share-texts" nonce="${input.nonce}">${trusted(scriptJson(texts))}</script>`;
}
