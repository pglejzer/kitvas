// The threads of a list, for the panel and the cloud on the page: each made once, kept in place
// while the list changes, with the forms open in them.

import type { CommentAct, CommentView, ElementRef } from '../../../src/shared/values/share.ts';
import { putRows } from '../share/discs.ts';
import { make } from '../ui/make.ts';
import { type Card, createCard, type Deck } from './card.ts';
import type { Menu } from './menu.ts';
import { isFull, type Numbered } from './model.ts';

export type CardsIo = {
  /** The host's page: Done, and Delete on anybody's. */
  host: boolean;
  /** Sends an act; `false`: it did not leave this page. */
  act(act: CommentAct): Promise<boolean>;
  /** Selects the element and brings it into view. The cloud gives none, and its cards show no place. */
  go?(element: ElementRef): void;
  /** The menu that "More" opens. */
  menu: Menu;
  /** Takes the focus when what had it is gone. */
  rest: HTMLElement;
};

export type Cards = {
  root: HTMLUListElement;
  /** Draws `shown` in this order, out of the whole list `all`. A card that stays keeps its open form and the focus. */
  show(shown: readonly Numbered[], all: readonly CommentView[]): void;
  card(id: string): HTMLElement | undefined;
  /** Whether a form open in a card holds words that closing it would lose. */
  dirty(): boolean;
  /** Opens the form that changes your own comment. */
  edit(id: string): void;
};

export function createCards(io: CardsIo): Cards {
  const root = make('ul', 'comments-list');
  const cards = new Map<string, Card>();
  let comments: readonly CommentView[] = [];
  let opener: HTMLElement | null = null;
  const { go } = io;

  const deck: Deck = {
    host: io.host,
    ...(go ? { go: (element: ElementRef) => go(element) } : {}),
    act: (act) => io.act(act),
    comments: () => comments,
    full: () => isFull(comments),
    forms: new Map(),
    toList: () => io.rest.focus(),
    menu(by, choices) {
      opener = by;
      io.menu.open(by, choices);
    },
  };

  return {
    root,
    show(shown, all) {
      comments = all;
      // The gone ones leave first: moving the ones that stay would take the focus from them.
      const ids = new Set(shown.map(({ comment }) => comment.id));
      for (const [id, card] of cards) {
        if (ids.has(id)) continue;
        card.remove();
        cards.delete(id);
      }
      const rows = shown.map(({ n, comment }) => {
        const card = cards.get(comment.id) ?? createCard(deck, comment.id);
        cards.set(comment.id, card);
        card.show(comment, n);
        return card.root;
      });
      putRows(root, rows);
      const full = isFull(all);
      for (const open of [...deck.forms.values()]) {
        open.form.heard(all);
        if (open.reply) open.form.full(full);
      }
      if (opener && !opener.isConnected) {
        opener = null;
        io.menu.close();
      }
    },
    card: (id) => cards.get(id)?.root,
    dirty: () => [...deck.forms.values()].some((open) => open.form.dirty()),
    edit: (id) => cards.get(id)?.edit(),
  };
}
