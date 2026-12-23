// The status line of the talk (spec 4d, goal 1): whether an AI tool takes the messages now, by its
// name. With none connected it says how to connect one. At its end, "Clear chat", while there is a
// closed message to clear.
// The bar shows the same state (`client/studio/shell/bar-status.ts`): the tab paints it with each
// state it reads, so the bar and the tab cannot disagree. The keys are in `statusKeys`, pure;
// `createStatus` draws them.

import type {
  Listening,
  RequestView,
} from '../../../../src/studio/api/requests/request-schemas.ts';
import { barStateOf, LISTEN_RECHECK_MS, paintBarStatus } from '../../shell/bar-status.ts';
import { gateChoice } from '../ask/model.ts';
import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import type { Work } from './talk/at-work.ts';

/**
 * The server tells a change of the listening state by an event, but the end of the grace after a
 * take may come with no event the page hears, so while a session is there the tab reads it again
 * this often (the bar's own time).
 */
export { LISTEN_RECHECK_MS };

/** The text keys of the line and of the quiet one under it (`null`: none), under `studio.edit.`. */
export function statusKeys(listening: Listening): { line: string; under: string | null } {
  const line = `ai.status.${listening.state}`;
  if (listening.state === 'off') return { line, under: 'ai.status.connect' };
  return { line, under: listening.tool?.picksModel === false ? 'ai.status.ownModel' : null };
}

/** The tab reads the requests again later: a session that ended says so on no event. */
export const recheckLater = (listening: Listening): boolean => listening.state !== 'off';

/** Whether there is a closed message: one that neither waits nor is at work. */
export const canClear = (requests: readonly Pick<RequestView, 'status'>[]): boolean =>
  requests.some((one) => one.status !== 'waiting' && one.status !== 'taken');

export type Status = {
  element: HTMLElement;
  render(work: Work): void;
};

/** The line, drawn once; `render` changes its words in place. The bar's status is the one read out. */
export function createStatus(onClear: () => void): Status {
  const element = el('div', 'claude-status');
  const dot = el('span', 'k-dot');
  dot.setAttribute('aria-hidden', 'true');
  const words = el('span');
  const line = el('p', 'claude-status-line');
  const clear = el('button', 'k-btn k-btn-sm', text('ai.clear'));
  clear.type = 'button';
  clear.addEventListener('click', onClear);
  line.append(dot, words, clear);
  const under = el('p', 'claude-status-under');
  element.append(line, under);

  // The first render is the store's state before the tab read anything (`ai.ts` draws it at
  // mount): the bar keeps the state it painted itself until the tab's first read comes.
  let read = false;
  return {
    element,
    render(work) {
      const { listening, requests } = work;
      clear.hidden = !canClear(requests);
      gateChoice(clear, work);
      const keys = statusKeys(listening);
      const state = barStateOf(listening);
      if (state === null) dot.removeAttribute('data-state');
      else dot.dataset.state = state;
      words.textContent = text(keys.line);
      under.hidden = keys.under === null;
      under.textContent = keys.under === null ? '' : text(keys.under);
      if (read) paintBarStatus(listening);
      read = true;
    },
  };
}
