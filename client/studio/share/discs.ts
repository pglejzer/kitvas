// The discs of the people in a bar: each a letter on their tone, the name beside it for the eyes
// that have room and for screen readers. A name is a stranger's text: it reaches the page as
// `textContent` and `title` alone.

import type { Person } from '../../../src/shared/values/share.ts';

/** The coloured disc with a name's letter; without a tone it is grey (who is not in yet). */
export function disc(name: string, tone?: number): HTMLElement {
  const node = document.createElement('span');
  node.className = tone === undefined ? 'share-disc share-disc-off' : 'share-disc';
  if (tone !== undefined) node.dataset.tone = String(tone);
  node.textContent = [...name][0]?.toUpperCase() ?? '';
  node.setAttribute('aria-hidden', 'true');
  return node;
}

/** The host first, then the others, and `you` (your own id) last. */
export function inOrder(people: readonly Person[], you?: string): Person[] {
  const rank = (person: Person): number => (person.tone === 0 ? 0 : person.id === you ? 2 : 1);
  return [...people].sort((a, b) => rank(a) - rank(b));
}

/** The number of the people a bar has no room for. */
export function moreCount(more: number): HTMLElement {
  const node = document.createElement('span');
  node.className = 'k-count';
  node.textContent = `+${more}`;
  return node;
}

/**
 * A list row's disc with the whole name and, under it, what is said of the person. `label` is what
 * reads in place of the name, beside the name's own letter.
 */
export function whoOf(
  name: string,
  tone: number | undefined,
  state: string,
  look = 'k-meta',
  label = name,
): HTMLElement {
  const word = document.createElement('span');
  word.className = 'share-guest-word';
  word.textContent = label;
  const meta = document.createElement('span');
  meta.className = look;
  meta.textContent = state;
  const words = document.createElement('span');
  words.className = 'share-guest-name';
  words.append(word, meta);
  const who = document.createElement('span');
  who.className = 'share-who';
  who.append(disc(name, tone), words);
  return who;
}

/** Puts `rows` into `list`; a row that is in its place is not touched, so it keeps its focus. */
export function putRows(list: Element, rows: readonly Element[]): void {
  for (const [index, row] of rows.entries()) {
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  }
  while (list.children.length > rows.length) list.lastElementChild?.remove();
}

/** Puts `people` into `slot`, the host first; `you` reads as `label` beside your own letter. */
export function paintDiscs(
  slot: HTMLElement,
  people: readonly Person[],
  you?: { id: string; label: string },
): void {
  slot.replaceChildren(
    ...inOrder(people, you?.id).map((person) => {
      const name = you && person.id === you.id ? you.label : person.name;
      const item = document.createElement('span');
      item.className = 'share-person';
      item.dataset.state = person.state;
      item.title = name;
      const words = document.createElement('span');
      words.className = 'share-name';
      words.textContent = name;
      item.append(disc(person.name, person.tone), words);
      return item;
    }),
  );
}
