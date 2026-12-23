// The kit page's head (the name and one line of facts) and the card of a verification that has not
// passed: what it says, the command that checks the kit and the problems it found.

import type { KitSource } from '../../../kit/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { type CompareLevel, sourceLine, type VerifyView } from '../../views/kit-status.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { BY_HAND } from '../info/layout.ts';
import { commandBox } from '../states/command.ts';

export type Head = {
  id: string;
  name: string;
  version: string;
  source: KitSource;
  /** How many the kit has. */
  components: number;
  tokens: number;
  verify: VerifyView;
  /** A `code` kit verified as it is now: its components at each level (`CodeView.counts`). */
  counts?: Record<CompareLevel, number> | undefined;
};

/** The sentence for a state. The command that mends it is a box of its own, not in the sentence. */
function verifyNote(t: Translate, view: VerifyView): string {
  const params = { date: view.date, count: view.count };
  return view.state === 'passed'
    ? t('studio.kit.verify.passed', params)
    : t(`studio.kit.verifyNote.${view.state}`, params);
}

export function kitHead(t: Translate, kit: Head): Html {
  const { id, name, verify, counts } = kit;
  const line = sourceLine(kit.source);
  const components = kit.components === 1 ? 'one' : 'many';
  const tokens = kit.tokens === 1 ? 'one' : 'many';
  const facts = [
    html`<span data-kit-source>${t(line.key, line.params)}</span>`,
    // A package's source line already names its version.
    line.params.version
      ? ''
      : html`<span>${t('studio.kit.fact.version', { version: kit.version })}</span>`,
    html`<span>${t(`studio.kit.fact.components.${components}`, { count: kit.components })}</span>`,
    html`<span>${t(`studio.kit.fact.tokens.${tokens}`, { count: kit.tokens })}</span>`,
    id === name ? '' : html`<span><code>${id}</code></span>`,
    verify.state === 'passed'
      ? html`<span data-verify="passed">${verifyNote(t, verify)}</span>`
      : '',
  ];
  const compared =
    counts === undefined
      ? ''
      : html`<p class="k-quiet" data-compared-counts>${t('studio.kit.comparedCounts', counts)}</p>`;
  return html`<header class="lib-head kit-head"><a class="info-back" href="/kit">${icon('arrow-left')}<span>${t('studio.kit.back')}</span></a><h1>${name}</h1><p class="kit-lib-meta k-meta">${facts}</p>${compared}</header>`;
}

/** The card of a verification that failed, is stale or was never made; nothing once it passed. */
export function verifyCard(t: Translate, id: string, view: VerifyView): Html | '' {
  if (view.state === 'passed') return '';
  const cls = view.state === 'failed' ? 'k-fix' : 'k-quiet';
  const items = view.issues.map(
    (issue) =>
      html`<li data-verify-step="${issue.step}">${t(issue.key, issue.params)} <code>${issue.path}</code></li>`,
  );
  const list = items.length === 0 ? '' : html`<ul class="kit-list">${items}</ul>`;
  const command = commandBox(t, `${BY_HAND} kit verify ${id}`, { copy: true });
  return html`<section class="kit-part kit-card kit-provenance" data-kit-provenance aria-labelledby="kit-verify"><h2 id="kit-verify">${t('studio.kit.verifyTitle')}</h2><p class="${cls}" data-verify="${view.state}">${verifyNote(t, view)}</p><div class="kit-cmd">${command}</div>${list}</section>`;
}
