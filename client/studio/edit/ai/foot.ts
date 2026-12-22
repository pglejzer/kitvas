// The row under a message's variants (plan 18, task D; spec goal 6): Discard and Apply for the
// variant the person chose (a click on its card, or Enter or Space on it; its card is ringed).
// Apply is one gesture and one undo step. Discard lets the choice go. Previews stay as they are:
// pointing at a card or focusing it shows it on the canvas.

import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import type { CardModel } from './tab.ts';

/** The chosen variant as the row shows it. */
export type Chosen = {
  key: string;
  /** Its place in its request's answer, from 1. */
  number: number;
  label: string;
  /** It can be applied now: built, and nothing blocks it. */
  ready: boolean;
};

/** The chosen card, if it is still drawn and can still be applied; else `null`. */
export function chosenOf(
  chosen: string | null,
  cards: ReadonlyMap<string, { model: CardModel; index: number }>,
): Chosen | null {
  if (chosen === null) return null;
  const drawn = cards.get(chosen);
  if (drawn === undefined || drawn.model.applied || drawn.model.outdated) return null;
  const { model } = drawn;
  const ready = model.built.kind === 'ready' && model.blocked === null;
  return { key: chosen, number: drawn.index + 1, label: model.label, ready };
}

export type Foot = {
  element: HTMLElement;
  /** `busy`: an edit is on its way, or a variant is being applied. */
  render(chosen: Chosen | null, busy: boolean): void;
};

/** The row of the message `id`. */
export function createFoot(
  id: string,
  handlers: { apply(key: string): void; discard(): void },
): Foot {
  const element = el('div', 'claude-foot');
  const note = el('span', 'k-meta claude-foot-note');
  const discard = el('button', 'k-btn k-btn-sm', text('ai.foot.discard'));
  discard.type = 'button';
  discard.dataset.aiFocus = `discard:${id}`;
  const apply = el('button', 'k-btn k-btn-sm k-btn-primary');
  apply.type = 'button';
  apply.dataset.aiFocus = `apply:${id}`;
  element.append(note, discard, apply);
  let shown: Chosen | null = null;

  discard.addEventListener('click', () => handlers.discard());
  apply.addEventListener('click', () => {
    if (shown !== null) handlers.apply(shown.key);
  });

  return {
    element,
    render(chosen, busy) {
      shown = chosen;
      note.textContent = text(chosen === null ? 'ai.foot.none' : 'ai.foot.note');
      discard.disabled = chosen === null;
      apply.disabled = chosen === null || !chosen.ready || busy;
      apply.title = chosen?.label ?? '';
      apply.textContent =
        chosen === null ? text('ai.variant.apply') : text('ai.foot.apply', { n: chosen.number });
    },
  };
}
