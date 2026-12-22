// The picker of the talk's model and effort: one small button that says both ("Sonnet, medium") and
// opens a menu with a group for each. The menu lives in the body so no panel clips it, and stays
// open after a pick, so both can be set in one visit. Escape, Tab and a press elsewhere close it.

import { AI_EFFORTS, AI_MODELS } from '../../../../../src/studio/api/requests/request-limits.ts';
import { stepFocus } from '../../../canvas/pill-menus.ts';
import { icon } from '../../../ui/icon.ts';
import { floatAt } from '../../../ui/select/float.ts';
import { el } from '../../props/controls/controls.ts';
import type { Store } from '../../store.ts';
import { text } from '../../texts.ts';
import { type Ai, onAiPick, pickAi, pickedAi } from './model-pick.ts';

type Row = { button: HTMLButtonElement; pick: Partial<Ai> };

function rowOf(words: string, pick: Partial<Ai>): Row {
  const button = el('button', 'k-menu-item', words);
  button.type = 'button';
  button.tabIndex = -1;
  button.setAttribute('role', 'menuitemradio');
  button.append(icon('check'));
  button.addEventListener('click', () => pickAi({ ...pickedAi(), ...pick }));
  return { button, pick };
}

function groupOf(title: string, rows: readonly Row[]): HTMLElement {
  const group = el('div');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', title);
  const head = el('div', 'k-select-group', title);
  head.setAttribute('aria-hidden', 'true');
  group.append(head, ...rows.map((row) => row.button));
  return group;
}

/** Hidden while the tool sets its own model. Two on one page show the same pick. */
export function createModelPicker(store: Store): HTMLElement {
  const root = el('span', 'claude-pick');
  const trigger = el('button', 'k-btn k-btn-sm claude-pick-button');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  const words = el('span', 'k-clip');
  trigger.append(words, icon('chevron-down'));
  root.append(trigger);

  const models = AI_MODELS.map((model) => rowOf(text(`ai.model.${model}`), { model }));
  const efforts = AI_EFFORTS.map((effort) => rowOf(text(`ai.effort.${effort}`), { effort }));
  const rows = [...models, ...efforts];
  const menu = el('div', 'k-pop k-select-list claude-pick-list');
  menu.tabIndex = -1;
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', text('ai.model.menu'));
  menu.append(groupOf(text('ai.model.title'), models), groupOf(text('ai.effort.title'), efforts));
  let isOpen = false;

  function draw(): void {
    const { model, effort } = pickedAi();
    words.textContent = text('ai.model.picked', {
      model: text(`ai.model.${model}`),
      effort: text(`ai.effort.${effort}`),
    });
    const label = text('ai.model.label', { picked: words.textContent });
    trigger.setAttribute('aria-label', label);
    trigger.title = label;
    for (const { button, pick } of rows) {
      const on = pick.model === model || pick.effort === effort;
      button.setAttribute('aria-checked', String(on));
    }
  }

  function shut(): void {
    // Taking the menu away moves the focus out of it, which calls this once more.
    if (!isOpen) return;
    isOpen = false;
    window.removeEventListener('resize', shut);
    trigger.setAttribute('aria-expanded', 'false');
    menu.remove();
  }

  function open(): void {
    isOpen = true;
    document.body.append(menu);
    floatAt(trigger, menu);
    trigger.setAttribute('aria-expanded', 'true');
    window.addEventListener('resize', shut);
    models.find((row) => row.pick.model === pickedAi().model)?.button.focus();
  }

  trigger.addEventListener('click', () => (isOpen ? shut() : open()));
  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      // The page's own Escape is not for a menu; Tab goes on from the button.
      event.stopPropagation();
      if (event.key === 'Escape') event.preventDefault();
      trigger.focus();
      shut();
      return;
    }
    const at = rows.findIndex((row) => row.button === document.activeElement);
    const next = stepFocus(rows.length, at, event.key);
    if (next === null) return;
    event.preventDefault();
    rows[next]?.button.focus();
  });
  menu.addEventListener('focusout', (event) => {
    const to = event.relatedTarget;
    if (!(to instanceof Node) || !(menu.contains(to) || trigger.contains(to))) shut();
  });

  function show(): void {
    root.hidden = store.get().listening.tool?.picksModel === false;
  }
  onAiPick(draw);
  store.subscribe(show);
  draw();
  show();
  return root;
}
