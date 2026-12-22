// What the ask bar is, as plain data (redesign spec goal 10; plan 19, task T3): its mode, the chip's
// name and the placeholder; whether anything can be sent at all, for every button that asks; and the
// small rules of what is typed (what is sent, what Enter does). No page is read, so the tests run in
// Node.

import { namesOf } from '../ai/names.ts';
import { MAX_REQUEST_TEXT } from '../ai/requests.ts';
import { messageAtWork, type Work } from '../ai/talk/at-work.ts';
import type { EditorState } from '../store.ts';
import { text } from '../texts.ts';

/**
 * `off`: not in Edit. `viewing`: an older version is shown. `working`: a message is at work.
 * `closed`: nobody listens. `select`: nothing is selected, and "Several agents" is off.
 */
export type AskMode = 'off' | 'viewing' | 'working' | 'closed' | 'select' | 'ready';

export type AskModel = {
  mode: AskMode;
  /**
   * The chip's words ("Button", "3 elements", "Goes on: Button", "The whole page" for several agents
   * with nothing selected); `null` with nothing selected otherwise, and while nobody listens.
   */
  chip: string | null;
  placeholder: string;
};

/** The words of a text key, with `{name}` filled (the editor's `text`, or a test's own). */
export type Say = (key: string, params?: Record<string, string | number>) => string;

type AskState = Work &
  Pick<EditorState, 'on' | 'viewing' | 'selection' | 'tree' | 'structure' | 'team'>;

/** The text key of why nothing can be sent now; `null` while a message can go. */
export function askShut(state: Work): 'ai.atWork' | 'ai.status.connect' | null {
  if (messageAtWork(state) !== null) return 'ai.atWork';
  return state.listening.state === 'off' ? 'ai.status.connect' : null;
}

/**
 * A button that asks: off while nothing can be sent, with the reason in place of its own title,
 * which is set before each call.
 */
export function gateAsk(button: HTMLButtonElement, state: Work): void {
  const shut = askShut(state);
  button.disabled = shut !== null;
  if (shut !== null) button.title = text(shut);
}

/** Keep and Undo of a message: off, like every edit, while a message is at work. */
export function gateChoice(button: HTMLButtonElement, state: Work): void {
  button.disabled = messageAtWork(state) !== null;
  button.title = button.disabled ? text('ai.atWork') : '';
}

/** `goesOn`: the next words go on with a talk about the selection (`following`). */
export function askModel(state: AskState, say: Say = text, goesOn = false): AskModel {
  const mode = modeOf(state);
  const count = state.selection.length;
  const whole = state.team && count === 0;
  const name =
    count === 0
      ? whole
        ? say('ai.team.whole')
        : null
      : count === 1
        ? namesOf(state)(state.selection[0] ?? '')
        : say('ask.chip.many', { n: count });
  const chip = goesOn && name !== null ? say('ask.chip.goesOn', { name }) : name;
  const key = {
    off: 'ask.placeholder.off',
    viewing: 'ask.placeholder.viewing',
    working: 'ask.placeholder.working',
    closed: 'ask.placeholder.closed',
    select: 'ask.placeholder.select',
    ready: goesOn
      ? 'ask.placeholder.fix'
      : whole
        ? 'ask.placeholder.team'
        : 'ask.placeholder.ready',
  }[mode];
  return { mode, chip: mode === 'closed' ? null : chip, placeholder: say(key) };
}

function modeOf(state: AskState): AskMode {
  if (!state.on) return 'off';
  if (state.viewing !== null) return 'viewing';
  const shut = askShut(state);
  if (shut !== null) return shut === 'ai.atWork' ? 'working' : 'closed';
  return state.selection.length === 0 && !state.team ? 'select' : 'ready';
}

/** What goes to Claude from the field's raw text. */
export type Prepared = {
  words: string;
  /** The text was longer than a request takes and was cut. */
  cut: boolean;
};

/**
 * The words to send: trimmed, and cut at `MAX_REQUEST_TEXT`. `null` when only spaces are there, so
 * nothing is sent. The text is data: it is sent, never run.
 */
export function wordsToSend(raw: string): Prepared | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (trimmed.length <= MAX_REQUEST_TEXT) return { words: trimmed, cut: false };
  return { words: trimmed.slice(0, MAX_REQUEST_TEXT).trim(), cut: true };
}

/** The parts of a key event the field reads. */
export type KeyLike = { key: string; isComposing?: boolean; keyCode?: number; shiftKey?: boolean };

/** Enter sends, except while an IME composes a character (Safari reports it as keyCode 229). */
export function isSendKey(event: KeyLike): boolean {
  if (event.key !== 'Enter') return false;
  if (event.isComposing === true || event.keyCode === 229) return false;
  return event.shiftKey !== true;
}
