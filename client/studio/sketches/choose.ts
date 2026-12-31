// The choice of a sketch (`/sketches/<slug>`): a press asks, and a yes leaves a note in the inbox,
// which the AI tool takes. The page markup (`src/studio/pages/sketches/sketches-page.ts`) is the
// contract: every text stands ready in a `data-text-*`, on the button or once on `<main>`.

import { call } from '../api/request.ts';
import { confirmDialog } from '../trash/confirm.ts';

export type ChooseButton = Pick<
  HTMLButtonElement,
  'dataset' | 'disabled' | 'textContent' | 'setAttribute' | 'removeAttribute'
>;

/** Sends the pressed button's choice and moves the mark to it; a refusal leaves the mark. */
export async function choose(
  slug: string,
  pressed: ChooseButton,
  buttons: Iterable<ChooseButton>,
  note: Pick<HTMLElement, 'textContent'>,
  keep: boolean,
): Promise<void> {
  const { textChosen = '', textSent = '', textFailed = '' } = pressed.dataset;
  const text = (keep ? pressed.dataset.textNoteKeep : pressed.dataset.textNote) ?? '';
  pressed.disabled = true;
  const answer = await call('POST', '/api/v1/inbox', {
    kind: 'note',
    slug,
    element: null,
    text,
  });
  pressed.disabled = false;
  note.textContent = answer.ok ? textSent : textFailed;
  if (!answer.ok) return;
  for (const button of buttons) {
    button.removeAttribute('aria-pressed');
    button.textContent = button.dataset.textChoose ?? '';
  }
  pressed.setAttribute('aria-pressed', 'true');
  pressed.textContent = textChosen;
}

export function mountChoose(main: HTMLElement, slug: string): void {
  const buttons = main.querySelectorAll<HTMLButtonElement>('[data-sketch-choose]');
  const note = main.querySelector<HTMLElement>('[data-sketch-note]');
  if (!note) return;
  const { textConfirmBody = '', textKeep = '', textCancel = '' } = main.dataset;
  const ask = async (button: HTMLButtonElement): Promise<void> => {
    const keep = document.createElement('input');
    keep.type = 'checkbox';
    const label = document.createElement('label');
    label.className = 'sketches-keep';
    label.append(keep, textKeep);
    const sure = await confirmDialog({
      title: button.dataset.textConfirm ?? '',
      body: textConfirmBody,
      confirm: button.dataset.textChoose ?? '',
      cancel: textCancel,
      extra: label,
      primary: true,
    });
    if (sure) await choose(slug, button, buttons, note, keep.checked);
  };
  for (const button of buttons) {
    button.addEventListener('click', () => void ask(button));
  }
}
