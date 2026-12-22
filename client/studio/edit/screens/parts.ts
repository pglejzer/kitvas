// What the Screens pane's parts draw with: the pane's own state, and its fields, choices and
// buttons. Every control has a `data-key`, which is how the focus finds it again after a redraw.

import type { Answer } from '../../api/request.ts';
import { icon } from '../../ui/icon.ts';
import { type StudioSelect, studioSelect } from '../../ui/select/select.ts';
import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';

export type Pane = {
  slug: string;
  /** What is typed in a field and not saved yet, by the field's key. */
  typed: Map<string, string>;
  /** Why the server refused a change, by the key of the control it was made with. */
  errors: Map<string, string>;
  /** The selects drawn now; an open list is closed before they are drawn again. */
  selects: StudioSelect[];
  /** A redraw takes fields away: leaving one then saves nothing. */
  drawing: boolean;
  /**
   * What is open, one at a time: a screen's form (its draft) or an address with no screen (its
   * path); and the screen with a new address line.
   */
  open: string | null;
  adding: string | null;
  /** The draft picked in "Add a screen". */
  addPick: string | null;
  /** `focus`: the key of the control that takes the focus, else the one that has it keeps it. */
  redraw(focus?: string): void;
  /**
   * Sends a change and reads the flows again. A refusal stays at `key`, or goes to a toast with
   * none. `moves`: the controls the change takes away, each with the one that gets its focus.
   */
  save(
    key: string | null,
    send: () => Promise<Answer<unknown>>,
    moves?: Record<string, string>,
  ): Promise<boolean>;
};

/** The control, and under it why its last change was refused. */
function withError(pane: Pane, key: string, control: HTMLElement): HTMLElement[] {
  const reason = pane.errors.get(key);
  if (reason === undefined) return [control];
  const note = el('p', 'screens-error k-fix', reason);
  note.setAttribute('role', 'alert');
  return [control, note];
}

/**
 * A text field that keeps what is typed across redraws. `enter` hears Enter; `leave`, the field
 * losing the focus.
 */
export function field(
  pane: Pane,
  key: string,
  label: string,
  value: string,
  on: { enter(value: string): void; leave?(value: string): void },
): HTMLElement[] {
  const input = el('input', 'k-field k-mono screens-field');
  input.type = 'text';
  input.dataset.key = key;
  input.setAttribute('aria-label', label);
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.value = pane.typed.get(key) ?? value;
  input.addEventListener('input', () => pane.typed.set(key, input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') on.enter(input.value);
  });
  input.addEventListener('focusout', () => {
    if (!pane.drawing) on.leave?.(input.value);
  });
  return withError(pane, key, input);
}

export function choice(
  pane: Pane,
  key: string,
  options: {
    label: string;
    items: readonly { value: string; name: string }[];
    value: string | null;
    placeholder: string;
    footer?: { value: string; name: string };
    onPick(value: string): void;
  },
): HTMLElement[] {
  const made = studioSelect({
    ...options,
    items: options.items.map((one) => ({
      ...one,
      group: null,
      detail: null,
      swatch: null,
      warn: null,
    })),
    search: { label: text('props.select.search'), none: text('props.select.none') },
    // A pick writes a file: an arrow key on the closed select must not make one.
    stepKeys: false,
  });
  made.trigger.dataset.key = key;
  pane.selects.push(made);
  return withError(pane, key, made.root);
}

export function button(
  key: string,
  className: string,
  label: string,
  onClick: () => void,
): HTMLButtonElement {
  const made = el('button', className, label);
  made.type = 'button';
  made.dataset.key = key;
  made.addEventListener('click', onClick);
  return made;
}

/**
 * The button of a row that opens what is under it. `id`: the row's in `pane.open`; `focus`: the
 * key of the control that takes the focus once open.
 */
export function editButton(
  pane: Pane,
  id: string,
  title: string,
  focus?: string,
): HTMLButtonElement {
  const open = pane.open === id;
  const edit = button(`edit:${id}`, 'k-icon-btn', '', () => {
    pane.open = open ? null : id;
    pane.adding = null;
    pane.redraw(open ? undefined : focus);
  });
  edit.append(icon('sliders'));
  edit.title = text('screens.edit', { title });
  edit.setAttribute('aria-label', edit.title);
  edit.setAttribute('aria-expanded', String(open));
  return edit;
}
