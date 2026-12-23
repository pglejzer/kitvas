// The ask bar (redesign spec goal 10; plan 19, task T3; mock v10 lines 169 to 174 and 889 to 894):
// one line at the canvas's bottom centre, in Edit only. The listening dot, the chip with what is
// selected, the field, the model picker, the key hint and Send. Enter sends the words to the AI through
// `aiControl().send`; a `/` first opens the commands. While a message is at work Stop stands in
// Send's place and the field only keeps its words; while nobody listens the bar is off and says how
// to connect. The page draws the empty form hidden (`draft-stage.ts`); this fills and shows it. The
// words are data: sent, never run.

import { barStateOf } from '../../shell/bar-status.ts';
import { isMac, shortcutHint } from '../../shell/shortcuts.ts';
import { iconButton } from '../../ui/icon.ts';
import { aiControl } from '../ai/control.ts';
import { messageAtWork } from '../ai/talk/at-work.ts';
import { createModelPicker } from '../ai/talk/model-picker.ts';
import type { EditorContext } from '../context.ts';
import { el } from '../props/controls/controls.ts';
import type { EditorState } from '../store.ts';
import { runAction } from '../structure/actions.ts';
import { text } from '../texts.ts';
import { createCommandList, isListKey, listKey } from './command-list.ts';
import { type Command, commandsFor, queryOf } from './commands.ts';
import { setAskFocus } from './focus.ts';
import { askModel, isSendKey, wordsToSend } from './model.ts';

export function mountAskBar(ctx: EditorContext): void {
  const host = ctx.main.querySelector('form[data-ask-bar]');
  if (!(host instanceof HTMLFormElement)) return;
  const form = host;
  const { store } = ctx;

  const dot = el('span', 'k-dot ask-dot');
  dot.setAttribute('aria-hidden', 'true');
  const chip = el('span', 'k-chip ask-chip');
  const field = el('input', 'ask-field');
  field.type = 'text';
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.setAttribute('role', 'combobox');
  field.setAttribute('aria-autocomplete', 'list');
  field.setAttribute('aria-expanded', 'false');
  const hint = el(
    'kbd',
    'k-kbd ask-hint',
    shortcutHint('ask', isMac(navigator.platform), text) ?? '',
  );
  hint.hidden = hint.textContent === '';
  const send = iconButton('arrow-up', text('ask.send'));
  send.type = 'submit';
  send.classList.add('ask-send');
  const stop = iconButton('box', text('seltools.stop'));
  stop.classList.add('ask-send');
  const picker = createModelPicker(store);
  // Named for the bar's skin, which drops it first where the bar is narrow.
  picker.classList.add('ask-model');
  form.append(dot, chip, field, picker, hint, send, stop);

  // What sits above the bar: the commands and one line of news.
  const above = el('div', 'ask-above');
  const news = el('p', 'k-meta ask-news');
  news.setAttribute('role', 'status');
  const list = createCommandList((command) => void pick(command));
  above.append(list.element, news);
  form.append(above);
  field.setAttribute('aria-controls', list.listboxId);

  let commands: Command[] = [];
  let active = 0;
  /** Escape closed the list for this text; typing opens it again. */
  let dismissed = false;
  let sending = false;

  const say = (words: string): void => {
    news.textContent = words;
    news.hidden = words === '';
  };

  function closeList(): void {
    list.hide();
    commands = [];
    field.setAttribute('aria-expanded', 'false');
    field.removeAttribute('aria-activedescendant');
  }

  function drawList(state: EditorState): void {
    const query = queryOf(field.value);
    if (query === null || dismissed || askModel(state).mode !== 'ready') {
      if (list.isOpen()) closeList();
      return;
    }
    commands = commandsFor(state, query);
    active = Math.min(active, Math.max(0, commands.length - 1));
    const id = list.render(commands, active);
    list.show();
    field.setAttribute('aria-expanded', 'true');
    if (id === null) field.removeAttribute('aria-activedescendant');
    else field.setAttribute('aria-activedescendant', id);
  }

  /** Picks a command: one that is on runs; one that is off keeps its reason on the screen. */
  async function pick(command: Command): Promise<void> {
    if (!command.enabled) return;
    field.value = '';
    dismissed = false;
    closeList();
    say('');
    if (command.id === 'improve') {
      const control = aiControl();
      if (control === null) return say(text('ask.unavailable'));
      let done = false;
      try {
        done = await control.improve();
      } catch {
        done = false;
      }
      if (!done) say(text('ask.notSent'));
      return;
    }
    await runAction(ctx, command.id);
  }

  async function submit(): Promise<void> {
    if (sending || askModel(store.get()).mode !== 'ready') return;
    const raw = field.value;
    // A `/` is a command, never a request: with no match, Enter sends nothing.
    if (queryOf(raw) !== null) {
      const command = commands[active];
      if (command) await pick(command);
      return;
    }
    const prepared = wordsToSend(raw);
    if (prepared === null) return;
    const control = aiControl();
    if (control === null) {
      say(text('ask.unavailable'));
      return;
    }
    sending = true;
    send.disabled = true;
    let sent = false;
    try {
      sent = await control.send(prepared.words);
    } catch {
      sent = false;
    }
    sending = false;
    render(store.get());
    if (!sent) {
      say(text('ask.notSent'));
      return;
    }
    // The field clears only when it was sent, and only if the person typed nothing meanwhile.
    if (field.value === raw) field.value = '';
    closeList();
    say(prepared.cut ? text('ask.cut', { n: prepared.words.length }) : '');
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submit();
  });

  stop.addEventListener('click', () => {
    const working = messageAtWork(store.get());
    if (working !== null) void aiControl()?.stop(working.id);
  });

  field.addEventListener('input', () => {
    dismissed = false;
    active = 0;
    say('');
    drawList(store.get());
  });

  field.addEventListener('keydown', (event) => {
    // Our keys never reach the page's key handler: it skips prevented events.
    const take = (): void => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (list.isOpen() && isListKey(event.key) && !event.isComposing) {
      const step = listKey(commands, active, event.key);
      take();
      if (step.kind === 'move') {
        active = step.active;
        drawList(store.get());
      } else if (step.kind === 'run') {
        void pick(step.command);
      } else if (step.kind === 'close') {
        dismissed = true;
        closeList();
      }
      return;
    }
    if (isSendKey(event)) {
      take();
      void submit();
    } else if (event.key === 'Escape' && field.value === '') {
      take();
      field.blur();
    }
  });

  /** The listening state the static words were last set for: the AI's name comes with it. */
  let named: EditorState['listening'] | null = null;
  function nameParts(state: EditorState): void {
    if (state.listening === named) return;
    named = state.listening;
    form.setAttribute('aria-label', text('ask.label'));
    field.setAttribute('aria-label', text('ask.field'));
  }

  function render(state: EditorState): void {
    nameParts(state);
    const model = askModel(state, text, (aiControl()?.following() ?? null) !== null);
    form.hidden = model.mode === 'off' || model.mode === 'viewing';
    form.dataset.mode = model.mode;
    const ready = model.mode === 'ready';
    const working = model.mode === 'working';
    // At work the field keeps its focus and its words, so the person writes on when the work ends.
    field.disabled = !ready && !working;
    field.readOnly = working;
    field.placeholder = model.placeholder;
    // A focused Send that goes would drop the focus on the page.
    if (working && document.activeElement === send) field.focus();
    send.hidden = working;
    stop.hidden = !working;
    send.disabled = !ready || sending;
    const shut = model.mode === 'closed' ? text('ai.status.connect') : '';
    field.title = shut;
    send.title = shut === '' ? text('ask.send') : shut;
    chip.hidden = model.chip === null;
    chip.textContent = model.chip ?? '';
    const bar = barStateOf(state.listening);
    if (bar === null) dot.removeAttribute('data-state');
    else dot.dataset.state = bar;
    // The words stay while the field is off (nothing selected for a moment); only the list closes.
    drawList(state);
    if (form.hidden) say('');
  }

  setAskFocus(() => {
    if (form.hidden || field.disabled) return false;
    field.focus();
    return true;
  });
  say('');
  render(store.get());
  store.subscribe((state) => render(state));
}
