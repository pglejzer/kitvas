// The comments panel of the host's draft page and of a guest's page: a head with the count of open
// comments and the eye, the composer, and the list, newest first. It draws the list it is given and
// sends acts; the next list says what they did. Nothing moves by itself when the list changes.

import type { CommentAct, CommentView, ElementRef } from '../../../src/shared/values/share.ts';
import { text } from '../edit/texts.ts';
import { icon, iconButton } from '../ui/icon.ts';
import { make } from '../ui/make.ts';
import { placeWords } from './card.ts';
import { createCards } from './cards.ts';
import { createForm } from './form.ts';
import { createMenu } from './menu.ts';
import { isFull, numbered, openCount, sameElement, written } from './model.ts';
import { commentsShown, onCommentsShown, showComments } from './shown.ts';

/** `write`: everything. `answer`: no new comment (the host while nothing is shared). `read`: nothing works (after the end). */
export type May = 'write' | 'answer' | 'read';

export type CommentsIo = {
  /** The host's page: Done, and Delete on anybody's. */
  host: boolean;
  /** Sends an act; `false`: it did not leave this page. What it did is told by the next list. */
  act(act: CommentAct): Promise<boolean>;
  /** Selects the element and brings it into view. */
  go(element: ElementRef): void;
};

export type CommentsPanel = {
  show(comments: readonly CommentView[]): void;
  /** What is selected on the canvas: the composer writes about it, and its threads stand out. */
  on(element: ElementRef | null): void;
  may(what: May): void;
  /**
   * Writes about this element and marks its threads as `on` does, and brings them into view; with
   * none there the field takes the focus.
   */
  reveal(element: ElementRef): void;
};

/** How often the times are drawn again. */
const TICK_MS = 60_000;

/** Fills `slot` (an empty section the page's markup gives) with the head, the composer and the list. */
export function mountComments(slot: HTMLElement, io: CommentsIo): CommentsPanel {
  const root = make('fieldset', 'comments');
  const head = make('header', 'comments-head');
  const heading = make('h2', '', text('comments.title'));
  heading.id = 'comments-heading';
  slot.setAttribute('aria-labelledby', heading.id);
  const count = make('span', 'k-count comments-count');
  count.setAttribute('role', 'img');
  count.hidden = true;
  const eye = iconButton('eye', text('comments.hide'));
  eye.className = 'k-icon-btn comments-eye';
  const paintEye = (on: boolean): void => {
    const name = text(on ? 'comments.hide' : 'comments.show');
    eye.setAttribute('aria-label', name);
    eye.title = name;
    eye.replaceChildren(icon(on ? 'eye' : 'eye-off'));
  };
  eye.addEventListener('click', () => showComments(!commentsShown()));
  onCommentsShown(paintEye);
  paintEye(commentsShown());
  head.append(heading, count, eye);

  const scroll = make('div', 'k-scroll comments-scroll');
  scroll.tabIndex = -1;
  const none = make('p', 'k-empty comments-none', text('comments.none'));
  const menu = createMenu();
  const cards = createCards({
    host: io.host,
    act: (act) => io.act(act),
    go: (element) => io.go(element),
    menu,
    rest: scroll,
  });
  const list = cards.root;
  scroll.append(none, list);

  const composer = make('div', 'comments-composer');
  const target = make('p', 'comments-about');
  const targetName = make('b', 'comments-about-name');
  const whole = iconButton('close', text('comments.whole'));
  whole.className = 'k-icon-btn comments-target-whole';
  target.append(targetName, whole);

  let comments: readonly CommentView[] = [];
  let drawn = false;
  let selected: ElementRef | null = null;
  /** The person chose the whole draft for the comment they write. */
  let dropped = false;

  /** The element the comment being written is about. */
  const about = (): ElementRef | null => (dropped ? null : selected);
  const paintTarget = (): void => {
    const element = about();
    target.hidden = element === null;
    targetName.textContent = element === null ? '' : placeWords(element.id);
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
  // What the comment is about is the first row of the field's box.
  form.field.parentElement?.prepend(target);
  composer.append(form.element);
  whole.addEventListener('click', () => {
    dropped = true;
    paintTarget();
    form.field.focus();
  });
  paintTarget();
  root.append(head, composer, scroll, menu.root);
  slot.replaceChildren(root);

  /** Scrolls the list, and nothing around it, until `card` is in view. */
  const intoView = (card: Element): void => {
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

  const mark = (): void => {
    for (const comment of comments) {
      const card = cards.card(comment.id);
      if (!card) continue;
      if (sameElement(comment.element, selected)) card.dataset.on = '';
      else delete card.dataset.on;
    }
  };

  /** The composer is about `element` and its threads stand out; `true`: it was about another. */
  const aim = (element: ElementRef | null): boolean => {
    const another = element === null ? selected !== null : !sameElement(element, selected);
    selected = element;
    if (another) dropped = false;
    mark();
    paintTarget();
    return another;
  };

  /** Brings the first thread about `element` into view; `false`: there is none. */
  const bring = (element: ElementRef): boolean => {
    const first = comments.find((comment) => sameElement(comment.element, element));
    const card = first && cards.card(first.id);
    if (card) intoView(card);
    return card !== undefined;
  };

  const draw = (next: readonly CommentView[]): void => {
    const known = new Set(comments.map((comment) => comment.id));
    const restore = hold();
    comments = next;
    cards.show(numbered(next), next);
    form.heard(next);
    form.full(isFull(next));
    none.hidden = next.length > 0;
    const open = openCount(next);
    count.hidden = open === 0;
    count.textContent = String(open);
    count.setAttribute('aria-label', text('comments.count', { count: open }));
    mark();
    restore();
    const own = drawn && next.find((comment) => comment.mine && !known.has(comment.id));
    if (own) intoView(cards.card(own.id) ?? list);
  };

  setInterval(() => cards.show(numbered(comments), comments), TICK_MS);

  return {
    show(next) {
      draw(next);
      drawn = true;
    },
    on(element) {
      if (aim(element) && element !== null) bring(element);
    },
    may(what) {
      root.disabled = what === 'read';
      composer.hidden = what === 'answer';
      eye.hidden = what === 'read';
      if (what === 'read') menu.close();
    },
    reveal(element) {
      aim(element);
      if (!bring(element)) form.field.focus();
    },
  };
}
