import { edgePull, type Spot, spotAt } from './board.ts';

// What a drag reads from the page and scrolls on it. A column carries `data-column`, a card
// `data-card`.

/** The spot under the pointer for the card `id`. */
export function spotUnder(board: HTMLElement, id: string, x: number, y: number): Spot | undefined {
  const columns = Array.from(board.querySelectorAll<HTMLElement>('[data-column]'), (column) => {
    const { left, right } = column.getBoundingClientRect();
    const cards = Array.from(column.querySelectorAll<HTMLElement>('[data-card]'), (card) => {
      const { top, height } = card.getBoundingClientRect();
      return { id: card.dataset.card ?? '', middle: top + height / 2 };
    });
    return {
      id: column.dataset.column ?? '',
      left,
      right,
      cards: cards.filter((card) => card.id !== id),
    };
  });
  return spotAt(columns, x, y);
}

/**
 * Scrolls by one frame what the pointer is at the edge of: the board sideways, and the column under
 * the pointer, or the page when that column shows whole.
 */
export function scrollAtEdges(board: HTMLElement, x: number, y: number): void {
  const box = board.getBoundingClientRect();
  board.scrollLeft += edgePull(x, box.left, box.right);
  const list = Array.from(board.querySelectorAll('.kit-kanban__list')).find((one) => {
    const { left, right } = one.getBoundingClientRect();
    return x >= left && x <= right;
  });
  if (list && list.scrollHeight > list.clientHeight) {
    const { top, bottom } = list.getBoundingClientRect();
    list.scrollTop += edgePull(y, top, bottom);
  } else {
    window.scrollBy(0, edgePull(y, 0, window.innerHeight));
  }
}
