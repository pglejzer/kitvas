// Who is in, on a guest's page: the bar's discs, the count of the bottom bar, and the list both
// open, with "Show" for somebody else who is here and "Follow" for the host, and the guest's own
// name under the list. A name is a stranger's text: text alone.

import { cleanName } from '../../../src/shared/values/said.ts';
import type { Person } from '../../../src/shared/values/share.ts';
import { inOrder, moreCount, paintDiscs, putRows, whoOf } from '../share/discs.ts';
import { nameField } from '../share/name-field.ts';
import { barDiscs } from '../share/panel-model.ts';
import { words } from './words.ts';

export function mountGuestPeople(parts: {
  /** The button in the bar that holds the discs. */
  bar: HTMLElement;
  count: HTMLElement;
  /** The popover, its rows and its line for what is said. */
  list: HTMLElement;
  rows: HTMLElement;
  said: HTMLElement;
  show(who: string): Promise<boolean>;
  /** Asks the room to call the guest `name`. */
  rename(name: string): void;
}) {
  /** The rows drawn, so a row that did not change keeps its focus. */
  const drawn = new Map<string, { sign: string; node: HTMLElement }>();
  /** The guest's own name as the room has it. */
  let own = '';
  /** A name went out, and no list of people came since. */
  let asked = false;

  const field = nameField();
  const word = document.createElement('span');
  word.className = 'k-meta';
  word.textContent = words('guest.name');
  const label = document.createElement('label');
  label.className = 'share-host';
  label.append(word, field);
  parts.list.insertBefore(label, parts.said);
  field.addEventListener('change', () => {
    const name = cleanName(field.value);
    parts.said.textContent = '';
    const stays = name === '' || name === own;
    field.value = stays ? own : name;
    if (stays) return;
    asked = true;
    parts.rename(name);
  });

  /** The room's list says how a name that went out went: it has the new one, or it was taken. */
  function follow(name: string): void {
    const changed = name !== own;
    own = name;
    if (changed) parts.said.textContent = '';
    else if (asked) parts.said.textContent = words('guest.name.taken');
    if (changed || asked || document.activeElement !== field) field.value = own;
    asked = false;
  }

  function rowButton(text: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'k-btn k-btn-sm';
    button.textContent = text;
    return button;
  }

  // One Follow for the page: each new row of the host's takes it, with its listener and its state.
  const followHost = rowButton(words('guest.follow'));
  followHost.title = words('guest.follow.title');
  followHost.setAttribute('aria-pressed', 'false');

  async function show(who: string, name: string): Promise<void> {
    parts.said.textContent = '';
    if (await parts.show(who)) parts.list.hidePopover();
    else parts.said.textContent = words('guest.nowhere', { name });
  }

  function row(person: Person, mine: boolean): HTMLElement {
    const { name } = person;
    const here = person.state === 'here';
    const item = document.createElement('li');
    item.className = 'share-guest';
    // A name can look like the host's, so the host is marked by their tone, theirs alone.
    const state =
      person.tone === 0 && name !== words('comments.host')
        ? words(here ? 'comments.hostHere' : 'comments.hostAway')
        : words(here ? 'guest.here' : 'guest.away');
    const called = mine ? words('guest.you') : name;
    item.append(whoOf(name, person.tone, state, 'k-meta', called));
    if (mine || !here) return item;
    const button = rowButton(words('guest.show'));
    button.setAttribute('aria-label', words('guest.where', { name }));
    button.addEventListener('click', () => void show(person.id, name));
    const doing = document.createElement('span');
    doing.className = 'share-do';
    if (person.tone === 0) doing.append(followHost);
    doing.append(button);
    item.append(doing);
    return item;
  }

  return {
    follow: followHost,
    paint(people: readonly Person[], you: string | undefined): void {
      const ordered = inOrder(people, you);
      const { shown, more } = barDiscs(ordered);
      paintDiscs(
        parts.bar,
        shown,
        you === undefined ? undefined : { id: you, label: words('guest.you') },
      );
      if (more > 0) parts.bar.append(moreCount(more));
      parts.count.textContent = String(people.length);
      follow(people.find((person) => person.id === you)?.name ?? '');
      const rows = ordered.map((person) => {
        const mine = person.id === you;
        const sign = JSON.stringify([person, mine]);
        let known = drawn.get(person.id);
        if (known?.sign !== sign) {
          known = { sign, node: row(person, mine) };
          drawn.set(person.id, known);
        }
        return known.node;
      });
      putRows(parts.rows, rows);
    },
  };
}
