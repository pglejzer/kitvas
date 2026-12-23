// Under the screens: the addresses that have no screen, and "Add a screen".

import type { FlowDetail } from '../../../../src/studio/api/flows/flow-schemas.ts';
import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import { setRoute } from './api.ts';
import { addedAddress, type Target, toAdd } from './model.ts';
import { button, choice, editButton, field, type Pane } from './parts.ts';

const items = (targets: readonly Target[]): { value: string; name: string }[] =>
  targets.map((one) => ({ value: one.slug, name: one.title ?? one.slug }));

export function missingList(pane: Pane, detail: FlowDetail, targets: Target[]): HTMLElement[] {
  const { missing, screens } = detail.map;
  if (missing.length === 0) return [];
  const list = el('ul', 'screens-missing');
  for (const { path, from } of missing) {
    const titles = from.map((slug) => screens.find((one) => one.draft === slug)?.title ?? slug);
    const key = `missing:${path}`;
    const words = el('span', 'screens-text');
    words.append(
      el('code', 'k-mono', path),
      el('span', 'k-meta', text('screens.linkedFrom', { titles: titles.join(', ') })),
    );
    const line = el('div', 'screens-item');
    line.append(words, editButton(pane, path, path, key));
    const row = el('li');
    row.append(line);
    if (pane.open === path) {
      const pick = (draft: string): void => {
        const send = async () => {
          const answer = await setRoute(detail.flow.id, addedAddress(draft, path));
          // The address moves to its screen, whose form opens with it.
          if (answer.ok) {
            pane.open = draft;
            pane.adding = null;
          }
          return answer;
        };
        void pane.save(key, send, { [key]: `path:${draft}:${path}` });
      };
      row.append(
        ...choice(pane, key, {
          label: text('screens.pickFor', { path }),
          items: items(targets),
          value: null,
          placeholder: text('screens.pick'),
          onPick: pick,
        }),
      );
    }
    list.append(row);
  }
  return [el('h3', 'screens-title', text('screens.missing')), list];
}

export function addScreen(pane: Pane, detail: FlowDetail, targets: Target[]): HTMLElement[] {
  const { choices, selected } = toAdd(detail, targets, pane.slug, pane.addPick);
  if (selected === null) return [];
  const prefilled = `/${selected}`;
  const add = (): void => {
    const path = pane.typed.get('add') ?? prefilled;
    // With no screen left to add, the box goes: the focus moves to the added screen's row.
    const moves = { add: `edit:${selected}`, 'add-button': `edit:${selected}` };
    void pane
      .save('add', () => setRoute(detail.flow.id, addedAddress(selected, path)), moves)
      .then((saved) => {
        if (saved) pane.addPick = null;
      });
  };
  const box = el('div', 'screens-add');
  box.append(
    ...choice(pane, 'add-screen', {
      label: text('screens.screen'),
      items: items(choices),
      value: selected,
      placeholder: text('screens.pick'),
      onPick: (draft) => {
        pane.addPick = draft;
        pane.redraw();
      },
    }),
    ...field(pane, 'add', text('screens.addressField'), prefilled, { enter: add }),
    button('add-button', 'k-btn k-btn-line', text('screens.add'), add),
  );
  return [el('h3', 'screens-title', text('screens.addScreen')), box];
}
