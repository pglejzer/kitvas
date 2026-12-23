// The cloud over the numbers of one element: its open comments, oldest first, and a field for one
// more. It keeps its own place, its two timers and the rules of when it closes.

import type { CommentAct, CommentView, ElementRef } from '../../../src/shared/values/share.ts';
import { clampToView } from '../canvas/page-place.ts';
import { text } from '../edit/texts.ts';
import type { Frame } from '../frames.ts';
import { make } from '../ui/make.ts';
import { type Cards, createCards } from './cards.ts';
import type { May } from './comments.ts';
import { createForm, type Form } from './form.ts';
import type { Menu } from './menu.ts';
import { isFull, type Numbered, numbered, sameElement, written } from './model.ts';

/** How long the pointer rests on the numbers before the cloud opens. */
export const OPEN_MS = 100;
/** How long it takes to cross from the numbers into the cloud. */
export const CLOSE_MS = 250;
/** Between the cloud and the numbers. */
const GAP = 6;
/** How far left of the numbers the cloud starts. */
const INSET = 10;
/** Left free between the cloud and the window's right and bottom edges. */
const EDGE = 8;

type Point = { x: number; y: number };
/** The numbers' box on the page, or a place of the page. */
export type Near = Point | (Point & { width: number; height: number });

/** The comments that have a number on the page, the oldest first. */
export function openOnes(comments: readonly CommentView[]): Numbered[] {
  return numbered(comments)
    .reverse()
    .filter(({ comment }) => comment.element !== null && !comment.done && !comment.gone);
}

/** Those of them on this copy of this element. */
export function openOn(comments: readonly CommentView[], element: ElementRef): Numbered[] {
  return openOnes(comments).filter(({ comment }) => sameElement(comment.element, element));
}

export type Cloud = {
  /** The owner puts it on the page once. */
  root: HTMLElement;
  show(comments: readonly CommentView[]): void;
  may(what: May): void;
  /** The pointer is on the numbers of an element, or pressed them. */
  over(element: ElementRef, box: Near, press: boolean, frame: Frame): void;
  /** The pointer left the numbers. */
  off(): void;
  /** Opens at a place of the page with the field ready. */
  write(element: ElementRef, at: Point, frame?: Frame): void;
  /** Opens at a place of the page on the form that changes your own comment. */
  edit(element: ElementRef, at: Point, id: string, frame: Frame): void;
  /** Closes it unless it holds words or its menu is open. */
  dismiss(): void;
  /** Closes it whatever it holds. */
  close(): void;
  /** The frame whose numbers or right click opened it. */
  frame(): Frame | undefined;
};

type How = 'hover' | 'press' | 'write';

type Open = {
  element: ElementRef;
  frame: Frame | undefined;
  cards: Cards;
  form: Form;
  /** Leaving does not close it. */
  pinned: boolean;
  /** It stays with no comment to show. */
  writing: boolean;
  /** Where its nearer edge belongs, as `put` set it: with `up` that is its bottom. */
  anchor: Point & { up: boolean };
};

export function createCloud(io: {
  host: boolean;
  act(act: CommentAct): Promise<boolean>;
  menu: Menu;
}): Cloud {
  const { menu } = io;
  const root = make('div', 'k-pop comments-cloud');
  root.popover = 'manual';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', text('comments.title'));
  // A popover is centred by the browser; this one stands where `place` says.
  for (const [name, value] of [
    ['margin', '0'],
    ['right', 'auto'],
    ['bottom', 'auto'],
  ] as const) {
    root.style.setProperty(name, value);
  }

  let comments: readonly CommentView[] = [];
  let may: May = 'write';
  let current: Open | undefined;
  let opening: ReturnType<typeof setTimeout> | undefined;
  let closing: ReturnType<typeof setTimeout> | undefined;

  const words = (): boolean => !!current && (current.cards.dirty() || current.form.dirty());
  const held = (): boolean => menu.opened() || words();

  function close(): void {
    clearTimeout(opening);
    clearTimeout(closing);
    if (!current) return;
    current = undefined;
    menu.close();
    root.hidePopover();
  }

  function dismiss(): void {
    clearTimeout(opening);
    if (!held()) close();
  }

  function place(): void {
    if (!current) return;
    const { anchor } = current;
    const size = { width: root.offsetWidth, height: root.offsetHeight };
    const at = clampToView(
      { x: anchor.x, y: anchor.up ? anchor.y - size.height : anchor.y },
      size,
      { width: window.innerWidth - EDGE, height: window.innerHeight - EDGE },
    );
    root.style.setProperty('left', `${at.x}px`);
    root.style.setProperty('top', `${at.y}px`);
  }

  /** Above the numbers, under them when there is no room; at a place, from its top left corner. */
  function put(one: Open, near: Near): void {
    if ('height' in near) {
      const up = near.y - GAP - root.offsetHeight >= 0;
      const y = up ? near.y - GAP : near.y + near.height + GAP;
      one.anchor = { x: near.x - INSET, y, up };
    } else {
      one.anchor = { x: near.x, y: near.y, up: false };
    }
    place();
  }

  function draw(one: Open): void {
    one.cards.show(openOn(comments, one.element), comments);
    one.form.heard(comments);
    one.form.full(isFull(comments));
    if (may !== 'write') one.form.element.remove();
    else if (!root.contains(one.form.element)) root.append(one.form.element);
  }

  function create(element: ElementRef, frame: Frame | undefined): Open {
    const cards = createCards({ host: io.host, act: (act) => io.act(act), menu, rest: root });
    return {
      element,
      frame,
      cards,
      form: createForm({
        label: text('comments.write'),
        button: text('comments.send'),
        send: (said) => ({
          left: io.act({ act: 'add', text: said, element }),
          arrived: written(comments, said),
        }),
        // What was just written is the newest, so it stands at the end of the list.
        done() {
          cards.root.scrollTop = cards.root.scrollHeight;
        },
      }),
      pinned: false,
      writing: false,
      anchor: { x: 0, y: 0, up: false },
    };
  }

  /** Opens it on an element, or keeps it there; `false`: it stays as it is. */
  function open(element: ElementRef, near: Near, how: How, frame: Frame | undefined): boolean {
    clearTimeout(opening);
    clearTimeout(closing);
    if (how !== 'write' && openOn(comments, element).length === 0) return false;
    let one = current;
    const same = !!one && sameElement(one.element, element);
    if (one && !same) {
      if (how === 'hover' && held()) return false;
      if (how !== 'hover' && words()) {
        one.form.field.focus();
        return false;
      }
    }
    if (!one || !same) {
      if (!one) root.showPopover();
      one = create(element, frame);
      current = one;
      root.replaceChildren(one.cards.root);
      draw(one);
      put(one, near);
    } else if (how === 'write') {
      put(one, near);
    }
    if (how === 'hover') return true;
    one.pinned = true;
    if (how === 'write') {
      one.writing = true;
      one.form.field.focus();
    } else {
      root.focus();
    }
    return true;
  }

  function off(): void {
    clearTimeout(opening);
    clearTimeout(closing);
    closing = setTimeout(() => {
      if (current && !current.pinned) dismiss();
    }, CLOSE_MS);
  }

  function show(next: readonly CommentView[]): void {
    comments = next;
    if (!current) return;
    draw(current);
    const empty = openOn(comments, current.element).length === 0;
    if (empty && !(may === 'write' && (current.writing || current.form.dirty()))) close();
  }

  const inside = (target: EventTarget | null): boolean =>
    root.contains(target as Node | null) || menu.root.contains(target as Node | null);
  const leave = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  // It grows with a form in a card and with the lines of a field, not only with a new list.
  new ResizeObserver(place).observe(root);
  root.addEventListener('pointerenter', () => clearTimeout(closing));
  root.addEventListener('pointerleave', off);
  // From inside it the key comes this far only past the forms of the cards, which take their own.
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') leave(event);
  });
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && current && !inside(event.target)) leave(event);
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!inside(event.target)) dismiss();
    },
    true,
  );
  // A press inside a frame never reaches this page; the focus going there does.
  window.addEventListener('blur', dismiss);
  window.addEventListener('resize', dismiss);

  return {
    root,
    show,
    may(what) {
      may = what;
      if (what === 'read') close();
      else show(comments);
    },
    over(element, box, press, frame) {
      clearTimeout(opening);
      clearTimeout(closing);
      if (press) open(element, box, 'press', frame);
      else if (current) open(element, box, 'hover', frame);
      else opening = setTimeout(() => open(element, box, 'hover', frame), OPEN_MS);
    },
    off,
    write(element, at, frame) {
      open(element, at, 'write', frame);
    },
    edit(element, at, id, frame) {
      if (open(element, at, 'press', frame)) current?.cards.edit(id);
    },
    dismiss,
    close,
    frame: () => current?.frame,
  };
}
