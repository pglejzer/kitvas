// The variants of an answer in the talk (spec 4d, goal 2; plan 17, task B; plan 18, task D): a card
// per variant with its changes as chips, its signs and its check. A card is chosen by a click (or
// Enter or Space) and applied from the row under its message's cards (`foot.ts`). Built with
// `createElement` and `textContent` only: the words are the tool's, never markup. The message
// around the cards is `talk/message.ts`; `ai.ts` does what the handlers say.

import { icon } from '../../ui/icon.ts';
import { chipRow } from '../history/chip-view.ts';
import type { ChangeChip } from '../history/chips.ts';
import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import type { CheckResult } from './preview.ts';
import { type BuiltVariant, reasonKey } from './variants.ts';

export type CardModel = {
  key: string;
  label: string;
  /** Its place in its request's answer, from 1: the number badge. */
  number: number;
  changes: number;
  /** What it changes: the built ops' values when it is ready, else what its changes set. */
  chips: readonly ChangeChip[];
  built: BuiltVariant;
  /** The request is out of date, or another of its variants was applied here. */
  outdated: boolean;
  applied: boolean;
  /** Why it cannot be tried now though it is ready (a text key); `null` when it can. */
  blocked: string | null;
  /** Some of its ops show only after the build. */
  later: boolean;
  /** The element's name for a problem's words. */
  nameOf(id: string): string;
};

export type CardHandlers = {
  /** The card was clicked, or Enter or Space was pressed on it: the foot applies it. */
  choose(key: string): void;
  point(key: string | null): void;
  focus(key: string | null): void;
};

/** A drawn card's parts that change without drawing the list again. */
export type CardParts = { card: HTMLElement; check: HTMLElement; state: HTMLElement };

/**
 * The line under a variant's label: "On the canvas now" while the canvas shows it, "Hover to see it
 * on the canvas" while it can be tried; `null` (a text key under `studio.edit.`) when it cannot.
 */
export function stateKeyOf(model: CardModel, onCanvas: boolean): string | null {
  const { built } = model;
  if (built.kind !== 'ready' || model.outdated || model.applied || model.blocked !== null) {
    return null;
  }
  return onCanvas ? 'ai.variant.onCanvas' : 'ai.variant.hover';
}

/** Hears each card as it is drawn. */
export type CardDrawn = (key: string, parts: CardParts) => void;

/**
 * Why a card cannot be applied now, in the words its card shows (the variant pill's Apply says
 * it as its title); `null` while it can.
 */
export function reasonWords(model: CardModel): string | null {
  if (model.applied) return text('ai.variant.applied');
  if (model.outdated) return text('ai.stale');
  if (model.blocked !== null) return text(model.blocked);
  const { built } = model;
  if (built.kind === 'loading') return text('ai.variant.loading');
  if (built.kind === 'same') return text('ai.variant.same');
  if (built.kind === 'invalid') {
    const { id, reason } = built.problem;
    const words = text('ai.variant.problem', {
      name: model.nameOf(id),
      reason: text(reasonKey(reason)),
    });
    return `${text('ai.variant.invalid')} ${words}`;
  }
  return null;
}

/** A line of the check: a tone mark and its words. */
function checkLine(mark: HTMLElement | SVGSVGElement, words: string): HTMLElement {
  const line = el('p', 'claude-check-line');
  line.append(mark, el('span', undefined, words));
  return line;
}

function dot(state: 'working' | 'fix' | 'review' | null): HTMLElement {
  const mark = el('span', 'k-dot');
  if (state !== null) mark.dataset.state = state;
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

/** The words of a card's check: none while it cannot be tried. */
export function drawCheck(
  target: HTMLElement,
  model: CardModel,
  check: CheckResult | undefined,
): void {
  target.replaceChildren();
  target.removeAttribute('data-state');
  if (model.built.kind !== 'ready' || model.outdated || model.applied) return;
  if (model.blocked !== null) {
    target.append(el('p', 'k-meta', text(model.blocked)));
    return;
  }
  if (check === undefined) {
    target.append(el('p', 'k-meta', text('ai.check.hint')));
    return;
  }
  target.dataset.state = check.state;
  if (check.state === 'running') {
    target.append(checkLine(dot('working'), text('ai.check.running')));
  } else if (check.state === 'after') {
    target.append(el('p', 'k-meta', text('ai.check.after')));
  } else if (check.problems.length === 0) {
    const ok = icon('check-circle');
    ok.classList.add('k-good');
    target.append(checkLine(ok, text('ai.check.ok')));
  } else {
    const problems = el('ul', 'claude-problems');
    for (const problem of check.problems) {
      const row = el('li', 'claude-check-line');
      row.dataset.tone = problem.severity;
      row.append(dot(problem.severity), el('span', undefined, problem.message));
      problems.append(row);
    }
    target.append(problems);
  }
}

function sign(words: string, tone: 'review' | 'good', title?: string): HTMLElement {
  const node = el('span', 'k-chip claude-sign', words);
  node.dataset.tone = tone;
  if (title !== undefined) node.title = title;
  return node;
}

/** The line under a card's head: why it cannot be applied, or what there is to know. */
function cardNote(model: CardModel): HTMLElement | null {
  const { built } = model;
  // An applied or out-of-date variant is not built again (its elements are not read): its sign
  // says all there is, never "reading" or "already like this" (live check, plan 17).
  if (model.applied || model.outdated) return null;
  if (built.kind === 'loading') return el('p', 'k-meta', text('ai.variant.loading'));
  if (built.kind === 'same') return el('p', 'k-meta', text('ai.variant.same'));
  if (built.kind === 'invalid') {
    const note = el('p', 'claude-variant-problem');
    const { id, reason } = built.problem;
    const words = text('ai.variant.problem', {
      name: model.nameOf(id),
      reason: text(reasonKey(reason)),
    });
    note.append(el('strong', 'k-review', text('ai.variant.invalid')), ' ', words);
    return note;
  }
  return model.later && !model.outdated ? el('p', 'k-meta', text('ai.variant.later')) : null;
}

export function variantCard(
  model: CardModel,
  handlers: CardHandlers,
  drawn: CardDrawn,
): HTMLElement {
  const { key } = model;
  const card = el('li', 'k-card claude-variant');
  card.dataset.variant = model.key;
  card.dataset.kind = model.built.kind;
  if (model.outdated) card.dataset.outdated = '';
  // Focusable, so a keyboard previews and checks it as a pointer does.
  card.tabIndex = 0;
  card.dataset.aiFocus = `card:${model.key}`;
  const head = el('div', 'claude-variant-head');
  const count =
    model.changes === 1 ? text('ai.variant.one') : text('ai.variant.count', { n: model.changes });
  const badge = el('span', 'claude-num', String(model.number));
  badge.setAttribute('aria-hidden', 'true');
  const title = el('span', 'claude-variant-title');
  // The state line is worded by the tab as the canvas shows this card or not (`stateKeyOf`).
  const state = el('small', 'claude-variant-state');
  title.append(el('span', 'claude-variant-label', model.label), state);
  head.append(badge, title, el('span', 'k-meta', count));
  card.append(head);
  const chips = chipRow(model.chips);
  if (chips) card.append(chips);
  const signs = el('div', 'claude-signs');
  if (model.applied) signs.append(sign(text('ai.variant.applied'), 'good'));
  else if (model.outdated) signs.append(sign(text('ai.stale'), 'review'));
  if (model.built.kind === 'ready') {
    const { dropsText, offKit } = model.built;
    const flag = (name: string): HTMLElement =>
      sign(text(`ai.variant.${name}`), 'review', text(`ai.variant.${name}Title`));
    if (dropsText) signs.append(flag('textDrops'));
    if (offKit) signs.append(flag('offKit'));
  }
  if (signs.childElementCount > 0) card.append(signs);
  const note = cardNote(model);
  if (note) card.append(note);
  const check = el('div', 'claude-check');
  check.setAttribute('aria-live', 'polite');
  card.append(check);
  card.addEventListener('pointerenter', (event) => {
    // A button held down is a drag passing over the panel: it previews nothing.
    if (event.buttons === 0) handlers.point(key);
  });
  card.addEventListener('pointerleave', () => handlers.point(null));
  card.addEventListener('focusin', () => handlers.focus(key));
  card.addEventListener('focusout', (event) => {
    const to = event.relatedTarget;
    if (!(to instanceof Node) || !card.contains(to)) handlers.focus(null);
  });
  card.addEventListener('click', () => handlers.choose(key));
  card.addEventListener('keydown', (event) => {
    if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    handlers.choose(key);
  });
  drawn(key, { card, check, state });
  return card;
}
