// The screens of the flow shown, one row each, and under the open one its form: the addresses, the
// start, and what the screen leads to.

import type { FlowDetail } from '../../../../src/studio/api/flows/flow-schemas.ts';
import { icon } from '../../ui/icon.ts';
import { el } from '../props/controls/controls.ts';
import { stateChoices } from '../props/panel/leads-to.ts';
import { text } from '../texts.ts';
import { setRoute, setStart } from './api.ts';
import {
  type Address,
  addedAddress,
  changedAddress,
  draftHref,
  forget,
  leadsFrom,
  removedAddress,
  type ScreenRow,
  screenRows,
  type Target,
} from './model.ts';
import { button, choice, editButton, field, type Pane } from './parts.ts';

/** One address: its path, the state it opens in when the screen has several, and its removal. */
function addressLine(
  pane: Pane,
  flow: string,
  row: ScreenRow,
  address: Address,
  target: Target | undefined,
): HTMLElement {
  const key = `path:${row.draft}:${address.path}`;
  const change = (path: string, state: string | null): void => {
    const made = changedAddress(row.draft, address, path, state);
    if (made === null) {
      // Back to what is saved: the old refusal goes, in a later task, as a field that is being
      // left cannot be redrawn.
      if (forget(pane, key)) setTimeout(() => pane.redraw(), 0);
      return;
    }
    // The address is part of the keys of its controls.
    const moves = ['path', 'state', 'remove'].map((kind): [string, string] => [
      `${kind}:${row.draft}:${address.path}`,
      `${kind}:${row.draft}:${made.path}`,
    ]);
    void pane.save(key, () => setRoute(flow, made), Object.fromEntries(moves));
  };
  const line = el('div', 'screens-address');
  const rename = (path: string): void => change(path, address.state);
  const label = text('screens.address', { title: row.title });
  line.append(...field(pane, key, label, address.path, { enter: rename, leave: rename }));
  if (target !== undefined && target.states.length > 1) {
    const states = stateChoices(target).map((one) => ({ value: one.value, name: one.label }));
    line.append(
      ...choice(pane, `state:${row.draft}:${address.path}`, {
        label: text('screens.state', { path: address.path }),
        items: [{ value: '', name: text('screens.anyState') }, ...states],
        value: address.state ?? '',
        placeholder: text('screens.anyState'),
        onPick: (state) => change(pane.typed.get(key) ?? address.path, state === '' ? null : state),
      }),
    );
  }
  const remove = button(`remove:${row.draft}:${address.path}`, 'k-icon-btn', '', () => {
    void pane.save(null, () => setRoute(flow, removedAddress(address.path)), {
      [`remove:${row.draft}:${address.path}`]: `add:${row.draft}`,
    });
  });
  remove.append(icon('trash'));
  remove.title = text('screens.removeAddress', { path: address.path });
  remove.setAttribute('aria-label', remove.title);
  line.append(remove);
  return line;
}

/** The empty line "Add address" opens. */
function newLine(pane: Pane, flow: string, row: ScreenRow): HTMLElement {
  const key = `new:${row.draft}`;
  const add = (path: string): void => {
    if (path.trim() === '') return;
    const made = addedAddress(row.draft, path);
    const send = async () => {
      const answer = await setRoute(flow, made);
      // The line goes with the draw that shows the address.
      if (answer.ok) pane.adding = null;
      return answer;
    };
    void pane.save(key, send, { [key]: `path:${row.draft}:${made.path}` });
  };
  const line = el('div', 'screens-address');
  const label = text('screens.newAddress', { title: row.title });
  line.append(...field(pane, key, label, '', { enter: add, leave: add }));
  return line;
}

function leadsList(detail: FlowDetail, row: ScreenRow): HTMLElement[] {
  const head = el('h4', 'k-label', text('leadsTo.label'));
  const leads = leadsFrom(detail, row.draft);
  if (leads.length === 0) return [head, el('p', 'k-quiet', text('screens.leadsNowhere'))];
  const list = el('ul', 'screens-leads');
  for (const lead of leads) {
    const item = el('li');
    const link = el('a', undefined, lead.title);
    link.href = draftHref(lead.draft);
    link.dataset.key = `lead:${row.draft}:${lead.draft}:${lead.address ?? ''}`;
    item.append(link);
    if (lead.address !== null) item.append(el('code', 'k-mono k-quiet', lead.address));
    list.append(item);
  }
  return [head, list];
}

function formView(pane: Pane, detail: FlowDetail, row: ScreenRow, targets: Target[]): HTMLElement {
  const flow = detail.flow.id;
  const target = targets.find((one) => one.slug === row.draft);
  const form = el('div', 'screens-form');
  form.id = `screens-form-${row.draft}`;
  for (const address of row.paths) form.append(addressLine(pane, flow, row, address, target));
  if (pane.adding === row.draft) form.append(newLine(pane, flow, row));
  const acts = el('div', 'screens-acts');
  acts.append(
    button(`add:${row.draft}`, 'k-btn k-btn-sm k-btn-line', text('screens.addAddress'), () => {
      pane.adding = row.draft;
      pane.redraw(`new:${row.draft}`);
    }),
  );
  if (!row.start) {
    const make = (): void => {
      void pane.save(null, () => setStart(flow, { draft: row.draft }), {
        [`start:${row.draft}`]: `edit:${row.draft}`,
      });
    };
    const label = text('screens.makeStart');
    acts.append(button(`start:${row.draft}`, 'k-btn k-btn-sm k-btn-line', label, make));
  }
  form.append(acts, ...leadsList(detail, row));
  return form;
}

function rowLink(row: ScreenRow): HTMLAnchorElement {
  const link = el('a', 'screens-row');
  link.href = row.href;
  link.dataset.key = `row:${row.draft}`;
  if (row.current) link.setAttribute('aria-current', 'page');
  const picture = el('span', 'screens-pic');
  if (row.picture !== null) {
    const image = el('img');
    image.src = row.picture;
    image.alt = '';
    picture.append(image);
  }
  const words = el('span', 'screens-text');
  words.append(el('span', 'screens-name', row.title));
  const paths = row.paths.map((one) => one.path).join(', ');
  words.append(
    paths === ''
      ? el('span', 'screens-line-note', text('screens.noAddress'))
      : el('span', 'screens-line-note k-mono', paths),
  );
  const chips = el('span', 'screens-chips');
  if (row.start) chips.append(el('span', 'k-chip', text('screens.start')));
  if (row.unreached) chips.append(el('span', 'k-chip', text('screens.unreached')));
  if (row.problem !== null) {
    const chip = el('span', 'k-chip', text(`leadsTo.problem.${row.problem}`));
    chip.dataset.tone = 'fix';
    chips.append(chip);
  }
  words.append(chips);
  link.append(picture, words);
  return link;
}

export function screenList(pane: Pane, detail: FlowDetail, targets: Target[]): HTMLElement {
  const list = el('ul', 'screens-list');
  for (const row of screenRows(detail, pane.slug)) {
    const item = el('li');
    const line = el('div', 'screens-item');
    const open = pane.open === row.draft;
    const edit = editButton(pane, row.draft, row.title);
    if (open) edit.setAttribute('aria-controls', `screens-form-${row.draft}`);
    line.append(rowLink(row), edit);
    item.append(line);
    if (open) item.append(formView(pane, detail, row, targets));
    list.append(item);
  }
  return list;
}
