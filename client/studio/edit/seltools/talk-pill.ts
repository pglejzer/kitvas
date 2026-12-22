// The pill at an element the AI has an open talk about, in the action bar's place: the words, then
// at work Stop, waiting Take back, after a change Keep, Undo and "What to fix". `talkAt` of
// `ai/marks.ts` is the rule for which talk shows, `talkSince` for when it goes before variants,
// both pure; `createTalkPill` draws it with `textContent`.

import type { RequestView } from '../../../../src/studio/api/requests/request-schemas.ts';
import type { TreeNode } from '../../../channel/edit-protocol.ts';
import { talkAt, talkWords } from '../ai/marks.ts';
import type { Work } from '../ai/talk/at-work.ts';
import { type Talk, talksOf } from '../ai/talk/talk.ts';
import { gateAsk, gateChoice } from '../ask/model.ts';
import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import { roveButtons } from './action-bar.ts';

/**
 * The newest request about the element wins: whether an open talk newer than `request` is at the
 * selection. `requests`: newest first.
 */
export function talkSince(
  requests: readonly RequestView[],
  request: string,
  selection: readonly string[],
  tree: readonly TreeNode[],
): boolean {
  const newer = requests.slice(
    0,
    requests.findIndex((one) => one.id === request),
  );
  return talkAt(talksOf(newer), selection, tree) !== null;
}

export type TalkPillPorts = {
  stop(id: string): unknown;
  keep(id: string): unknown;
  undo(id: string): unknown;
  fix(id: string): unknown;
};

export type TalkPill = {
  element: HTMLElement;
  render(talk: Talk, work: Work): void;
};

export function createTalkPill(ports: TalkPillPorts): TalkPill {
  const element = el('div', 'k-pop k-pill talk-pill');
  element.setAttribute('role', 'toolbar');
  const words = el('span', 'k-clip talk-words');
  words.setAttribute('aria-live', 'polite');
  let shown: Talk | null = null;

  function button(className: string, call: (id: string) => unknown): HTMLButtonElement {
    const made = el('button', className);
    made.type = 'button';
    made.addEventListener('click', () => {
      if (shown !== null) call(shown.id);
    });
    return made;
  }

  const stop = button('k-btn', (id) => ports.stop(id));
  const keep = button('k-btn k-btn-primary', (id) => ports.keep(id));
  const undo = button('k-btn', (id) => ports.undo(id));
  const fix = button('k-btn', (id) => ports.fix(id));
  const buttons = [stop, keep, undo, fix];
  element.append(words, ...buttons);
  roveButtons(element, () => buttons);

  return {
    element,
    render(talk, work) {
      shown = talk;
      const choice = talk.state === 'choice';
      element.setAttribute('aria-label', text('seltools.talk'));
      const said = talkWords(talk, text);
      if (words.textContent !== said) words.textContent = said;
      words.title = said;
      stop.textContent = text(talk.state === 'waiting' ? 'seltools.takeBack' : 'seltools.stop');
      keep.textContent = text('seltools.keep');
      undo.textContent = text('seltools.undo');
      fix.textContent = text('seltools.fix');
      for (const one of [keep, undo]) gateChoice(one, work);
      fix.title = '';
      gateAsk(fix, work);
      stop.hidden = choice;
      for (const one of [keep, undo, fix]) one.hidden = !choice;
      const open = buttons.filter((one) => !one.hidden);
      if (open.some((one) => one.tabIndex === 0)) return;
      for (const one of buttons) one.tabIndex = one === open[0] ? 0 : -1;
    },
  };
}
