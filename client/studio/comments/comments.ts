// The comments panel of the host's draft page and of a guest's page: a head with the count of open
// comments, the list, newest first, and the composer at its foot. It draws the list it is given and
// sends acts; the next list says what they did. Nothing moves by itself when the list changes.

import type { CommentAct, CommentView } from '../../../src/shared/values/share.ts';
import { text } from '../edit/texts.ts';
import { putRows } from '../share/discs.ts';
import { make } from '../ui/make.ts';
import { type Card, createCard, type Deck, placeWords } from './card.ts';
import { createForm } from './form.ts';
import { isFull, openCount, written } from './model.ts';

export type CommentsIo = {
  /** The host's page: Done, and Delete on anybody's. */
  host: boolean;
  /** Sends an act; `false`: it did not leave this page. What it did is told by the next list. */
  act(act: CommentAct): Promise<boolean>;
  /** Selects the element and brings it into view. */
  go(element: string): void;
};

export type CommentsPanel = {
  show(comments: readonly CommentView[]): void;
  /** What is selected on the canvas: the composer writes about it, and its cards are ringed. */
  on(element: string | null): void;
  /** `write`: everything. `answer`: no composer (the host while nothing is shared). `read`: nothing works (after the end). */
  may(what: 'write' | 'answer' | 'read'): void;
};

/** How often the times are drawn again. */
const TICK_MS = 60_000;

/** The space between the menu and its button. */
const MENU_GAP = 4;

/** Fills `slot` (an empty section the page's markup gives) with the head, the list and the composer. */
export function mountComments(slot: HTMLElement, io: CommentsIo): CommentsPanel {
  const root = make('fieldset', 'comments');
  const head = make('header', 'comments-head');
  const heading = make('h2', '', text('comments.title'));
  heading.id = 'comments-heading';
  slot.setAttribute('aria-labelledby', heading.id);
  const count = make('span', 'k-count comments-count');
  count.setAttribute('role', 'img');
  count.hidden = true;
  head.append(heading, count);

  const scroll = make('div', 'k-scroll comments-scroll');
  scroll.tabIndex = -1;
  const none = make('p', 'k-empty comments-none', text('comments.none'));
  const list = make('ul', 'k-stack comments-list');
  scroll.append(none, list);

  const composer = make('div', 'comments-composer');
  const target = make('p', 'comments-target');
  const targetName = make('strong', 'comments-target-name');
  const whole = make('button', 'k-btn k-btn-sm comments-target-whole', text('comments.whole'));
  whole.type = 'button';
  target.append(make('span', '', text('comments.on')), targetName, whole);

  const menu = make('div', 'k-pop k-menu comments-menu');
  menu.popover = 'auto';
  let opener: HTMLElement | null = null;

  let comments: readonly CommentView[] = [];
  let drawn = false;
  let selected: string | null = null;
  /** The person chose the whole draft for the comment they write. */
  let dropped = false;
  const cards = new Map<string, Card>();

  const deck: Deck = {
    host: io.host,
    go: (element) => io.go(element),
    act: (act) => io.act(act),
    comments: () => comments,
    full: () => isFull(comments),
    forms: new Map(),
    toList: () => scroll.focus(),
    menu(by, items) {
      opener = by;
      menu.replaceChildren(
        ...items.map(([label, run]) => {
          const item = make('button', 'k-menu-item', label);
          item.type = 'button';
          item.addEventListener('click', () => {
            menu.hidePopover();
            run();
          });
          return item;
        }),
      );
      menu.showPopover();
      const at = by.getBoundingClientRect();
      const below = at.bottom + MENU_GAP;
      const above = below + menu.offsetHeight > window.innerHeight;
      const top = above ? at.top - menu.offsetHeight - MENU_GAP : below;
      menu.style.setProperty('--comments-menu-top', `${top}px`);
      menu.style.setProperty('--comments-menu-right', `${window.innerWidth - at.right}px`);
      (menu.children[0] as HTMLElement | undefined)?.focus();
    },
  };

  /** The element the comment being written is about. */
  const about = (): string | null => (dropped ? null : selected);
  const paintTarget = (): void => {
    const element = about();
    targetName.textContent = element === null ? text('comments.whole') : placeWords(element);
    whole.hidden = element === null;
  };
  const form = createForm({
    label: text('comments.write'),
    button: text('comments.send'),
    send: (words) => ({
      left: io.act({ act: 'add', text: words, element: about() }),
      arrived: written(comments, words),
    }),
    done() {
      dropped = false;
      paintTarget();
    },
  });
  composer.append(target, form.element);
  whole.addEventListener('click', () => {
    dropped = true;
    paintTarget();
    form.field.focus();
  });
  paintTarget();
  root.append(head, scroll, composer, menu);
  slot.replaceChildren(root);

  /** Scrolls the list, and nothing around it, until `card` is in view. */
  const reveal = (card: Element): void => {
    const box = scroll.getBoundingClientRect();
    const at = card.getBoundingClientRect();
    if (at.top < box.top) scroll.scrollTop += at.top - box.top;
    else if (at.bottom > box.bottom) {
      scroll.scrollTop += Math.min(at.bottom - box.bottom, at.top - box.top);
    }
  };

  let pointed = false;
  scroll.addEventListener('pointerenter', () => {
    pointed = true;
  });
  scroll.addEventListener('pointerleave', () => {
    pointed = false;
  });
  /**
   * Takes where the focused control, else the first card in view, is; the returned call puts it
   * back there. At the very top, with neither focus nor pointer in the list, a new one comes in.
   */
  const hold = (): (() => void) => {
    const focused = document.activeElement;
    const inside = focused !== null && list.contains(focused);
    if (scroll.scrollTop === 0 && !inside && !pointed) return () => {};
    const { top } = scroll.getBoundingClientRect();
    const marks = [
      ...(inside ? [focused] : []),
      ...Array.from(list.children).filter((card) => card.getBoundingClientRect().bottom > top),
    ].map((node) => ({ node, was: node.getBoundingClientRect().top }));
    return () => {
      const mark = marks.find(({ node }) => node.isConnected);
      if (mark) scroll.scrollTop += mark.node.getBoundingClientRect().top - mark.was;
    };
  };

  const ring = (): void => {
    for (const comment of comments) {
      const card = cards.get(comment.id);
      if (!card) continue;
      if (selected !== null && comment.element === selected) card.root.dataset.on = '';
      else delete card.root.dataset.on;
    }
  };

  const draw = (next: readonly CommentView[]): void => {
    const known = new Set(comments.map((comment) => comment.id));
    const restore = hold();
    comments = next;
    // The gone ones leave first: moving the ones that stay would take the focus from them.
    const ids = new Set(next.map((comment) => comment.id));
    for (const [id, card] of cards) {
      if (ids.has(id)) continue;
      card.remove();
      cards.delete(id);
    }
    const rows = next.map((comment) => {
      const card = cards.get(comment.id) ?? createCard(deck, comment.id);
      cards.set(comment.id, card);
      card.show(comment);
      return card.root;
    });
    putRows(list, rows);
    const full = isFull(next);
    for (const open of [...deck.forms.values()]) {
      open.form.heard(next);
      if (open.reply) open.form.full(full);
    }
    form.heard(next);
    form.full(full);
    none.hidden = next.length > 0;
    const open = openCount(next);
    count.hidden = open === 0;
    count.textContent = String(open);
    count.setAttribute('aria-label', text('comments.count', { count: open }));
    ring();
    if (opener && !opener.isConnected) menu.hidePopover();
    restore();
    const own = drawn && next.find((comment) => comment.mine && !known.has(comment.id));
    if (own) reveal(cards.get(own.id)?.root ?? list);
  };

  setInterval(() => {
    for (const comment of comments) cards.get(comment.id)?.show(comment);
  }, TICK_MS);

  return {
    show(next) {
      draw(next);
      drawn = true;
    },
    on(element) {
      const another = element !== selected;
      selected = element;
      if (another) dropped = false;
      ring();
      paintTarget();
      if (!another || element === null) return;
      const first = comments.find((comment) => comment.element === element);
      const card = first && cards.get(first.id);
      if (card) reveal(card.root);
    },
    may(what) {
      root.disabled = what === 'read';
      composer.hidden = what === 'answer';
      if (what === 'read') menu.hidePopover();
    },
  };
}
