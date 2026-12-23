// The top of the Screens pane: the title with the number of screens, the flow and Play, and the
// name field of a new flow.

import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import { type Flow, playHref } from './model.ts';
import { button, choice, field, type Pane } from './parts.ts';

/** The footer item of the flow list; no id has this shape. */
export const NEW_FLOW = '__new';

/** `count`: the screens of the flow shown, `null` until its map is read. */
export function headView(
  pane: Pane,
  flows: readonly Flow[],
  flow: Flow | undefined,
  count: number | null,
  onPick: (id: string) => void,
): HTMLElement[] {
  const title = el('div', 'k-head');
  title.append(el('h2', undefined, text('screens.title')));
  if (flow === undefined) return [title];
  if (count !== null) title.append(el('span', 'k-chip', String(count)));
  const row = el('div', 'screens-flow');
  row.append(
    ...choice(pane, 'flow', {
      label: text('screens.flow'),
      items: flows.map((one) => ({ value: one.id, name: one.name })),
      value: flow.id,
      placeholder: text('screens.flow'),
      footer: { value: NEW_FLOW, name: text('screens.newFlow') },
      onPick,
    }),
  );
  const play = el('a', 'k-btn k-btn-line', text('screens.play'));
  play.href = playHref(flow);
  play.dataset.key = 'play';
  row.append(play);
  return [title, row];
}

export function newFlowForm(pane: Pane, create: () => void, cancel: () => void): HTMLElement {
  const form = el('div', 'screens-new');
  form.append(
    ...field(pane, 'new-flow', text('screens.name'), '', { enter: create }),
    button('create', 'k-btn k-btn-primary', text('screens.create'), create),
  );
  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    // Escape closes this form only, not what is around it.
    event.stopPropagation();
    cancel();
  });
  return form;
}
