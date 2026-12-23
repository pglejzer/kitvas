// One comment as a card: its words, its replies and what can be done with them. A card is made once
// and updated in place, so a form inside it and the focus live on. A person's words are written as
// text alone.

import { elementIn } from '../../../src/shared/values/names.ts';
import type { CommentAct, CommentView, ReplyView } from '../../../src/shared/values/share.ts';
import { text } from '../edit/texts.ts';
import { disc, putRows } from '../share/discs.ts';
import { agoWords } from '../ui/ago.ts';
import { icon, iconButton } from '../ui/icon.ts';
import { make } from '../ui/make.ts';
import { createForm, type Form, type FormOptions } from './form.ts';
import { changed, written } from './model.ts';

/** A form open in a card; `reply`: it adds a comment's worth, so a full draft turns it off. */
export type OpenForm = { form: Form; reply: boolean; close(): void };

/** What the cards of one panel share. */
export type Deck = {
  host: boolean;
  go(element: string): void;
  act(act: CommentAct): Promise<boolean>;
  comments(): readonly CommentView[];
  full(): boolean;
  /** The forms open in cards, by the node each is in. */
  forms: Map<Element, OpenForm>;
  /** Opens the panel's one menu by `opener`. */
  menu(opener: HTMLElement, items: readonly (readonly [string, () => void])[]): void;
  /** Puts the focus on the list, after what had it is gone. */
  toList(): void;
};

/** "Card in Kpis"; a bare id reads as its element alone. */
export function placeWords(id: string): string {
  const { element, section } = elementIn(id);
  return section === '' ? element : text('comments.place', { element, section });
}

/** Writes `words` only where they changed, so what a person selected there stays selected. */
function write(node: Element, words: string): void {
  if (node.textContent !== words) node.textContent = words;
}

/** Opens a form in `slot`, or goes to the one that is open there. */
function openForm(
  deck: Deck,
  slot: HTMLElement,
  opener: HTMLElement,
  reply: boolean,
  options: Omit<FormOptions, 'done' | 'cancel'>,
  closed: () => void,
): void {
  const had = deck.forms.get(slot);
  if (had) {
    had.form.field.focus();
    return;
  }
  for (const open of [...deck.forms.values()]) if (!open.form.dirty()) open.close();
  const close = (): void => {
    const held = form.element.contains(document.activeElement);
    deck.forms.delete(slot);
    form.element.remove();
    closed();
    if (held) opener.focus({ preventScroll: true });
  };
  const form = createForm({ ...options, done: close, cancel: close });
  form.full(reply && deck.full());
  deck.forms.set(slot, { form, reply, close });
  slot.append(form.element);
  form.field.focus();
}

/** A comment's or a reply's head and words, in `root`; `ids` name it in an act. */
function createEntry(deck: Deck, root: HTMLElement, ids: { id: string; reply?: string }) {
  const head = make('div', 'comments-line');
  const facts = make('div', 'comments-facts');
  const who = make('span', 'comments-who');
  const name = make('span', 'comments-name');
  const time = make('span', 'k-meta comments-time');
  const edited = make('span', 'k-meta comments-edited', text('comments.edited'));
  facts.append(who, time, edited);
  const tools = make('div', 'comments-tools');
  const more = iconButton('more', text('comments.more'));
  more.className = 'k-icon-btn comments-more';
  tools.append(more);
  head.append(facts, tools);
  const words = make('p', 'comments-text');
  root.append(head, words);

  let shown: ReplyView;
  let drawn = '';

  const edit = (): void => {
    words.hidden = true;
    openForm(
      deck,
      root,
      more,
      false,
      {
        label: text('comments.edit.write'),
        button: text('comments.save'),
        value: shown.text,
        send: (value) => ({
          left: deck.act({ act: 'edit', ...ids, text: value }),
          arrived: changed(ids.id, value, ids.reply),
        }),
      },
      () => {
        words.hidden = false;
      },
    );
  };
  const remove = (): void => {
    void deck.act({ act: 'remove', ...ids });
    deck.toList();
  };
  more.addEventListener('click', () => {
    const items: (readonly [string, () => void])[] = [];
    if (shown.mine) items.push([text('comments.edit'), edit]);
    if (shown.mine || deck.host) items.push([text('comments.delete'), remove]);
    deck.menu(more, items);
  });

  return {
    tools,
    show(view: ReplyView): void {
      shown = view;
      if (drawn !== `${view.tone} ${view.by}`) {
        drawn = `${view.tone} ${view.by}`;
        name.textContent = view.by;
        who.replaceChildren(disc(view.by, view.tone), name);
        // A name can look like the host's, so the host is marked by their tone, theirs alone.
        const host = text('comments.host');
        if (view.tone === 0 && view.by !== host) who.append(make('span', 'k-meta', host));
      }
      const at = new Date(view.at);
      write(time, agoWords(at.getTime(), Date.now()));
      time.title = at.toLocaleString();
      edited.hidden = !view.edited;
      more.hidden = !view.mine && !deck.host;
      write(words, view.text);
    },
  };
}

export type Card = {
  root: HTMLLIElement;
  show(view: CommentView): void;
  /** Takes the card, and the forms in it, away. */
  remove(): void;
};

export function createCard(deck: Deck, id: string): Card {
  const root = make('li', 'k-card comments-card');
  const top = make('div', 'comments-entry');
  const entry = createEntry(deck, top, { id });
  const replies = make('ul', 'comments-replies');
  const foot = make('div', 'comments-foot');
  root.append(top, replies, foot);

  let shown: CommentView;

  // The host marks a comment; a guest only sees that it is marked.
  const done = deck.host ? iconButton('check', '') : make('span', 'comments-sign');
  if (deck.host) {
    done.className = 'k-icon-btn comments-done';
    done.addEventListener('click', () => {
      void deck.act({ act: 'done', id, done: !shown.done });
    });
  } else {
    done.setAttribute('role', 'img');
    done.setAttribute('aria-label', text('comments.isDone'));
    done.title = text('comments.isDone');
    done.append(icon('check'));
  }
  entry.tools.prepend(done);

  const thumb = make('button', 'k-btn k-btn-sm comments-thumb');
  thumb.type = 'button';
  thumb.title = text('comments.thumb');
  const count = make('span', 'comments-thumbs');
  thumb.append(icon('thumbs-up'), make('span', 'k-sr', text('comments.thumb')), count);
  thumb.addEventListener('click', () => {
    void deck.act({ act: 'thumb', id, on: !shown.thumbs.mine });
  });
  const answer = make('button', 'k-btn k-btn-sm comments-reply-button', text('comments.reply'));
  answer.type = 'button';
  answer.addEventListener('click', () =>
    openForm(
      deck,
      root,
      answer,
      true,
      {
        label: text('comments.reply.write'),
        button: text('comments.send'),
        send: (value) => ({
          left: deck.act({ act: 'reply', id, text: value }),
          arrived: written(deck.comments(), value, id),
        }),
      },
      () => {},
    ),
  );
  const place = make('button', 'k-btn k-btn-sm comments-place');
  place.type = 'button';
  place.dataset.showOnCanvas = '';
  const placed = make('span', 'k-clip');
  place.append(placed);
  place.addEventListener('click', () => {
    if (shown.element !== null) deck.go(shown.element);
  });
  const where = make('span', 'k-meta comments-where');
  foot.append(thumb, answer, place, where);

  const answers = new Map<string, { root: HTMLLIElement; entry: ReturnType<typeof createEntry> }>();

  return {
    root,
    show(view) {
      shown = view;
      if (view.done) root.dataset.done = '';
      else delete root.dataset.done;
      entry.show(view);
      if (deck.host) {
        const label = text(view.done ? 'comments.again' : 'comments.done');
        done.setAttribute('aria-label', label);
        done.setAttribute('aria-pressed', String(view.done));
        done.title = label;
      } else done.hidden = !view.done;

      // The gone ones leave first: moving the ones that stay would take the focus from them.
      for (const [key, one] of answers) {
        if (view.replies.some((reply) => reply.id === key)) continue;
        deck.forms.delete(one.root);
        one.root.remove();
        answers.delete(key);
      }
      const rows = view.replies.map((reply) => {
        let one = answers.get(reply.id);
        if (!one) {
          const node = make('li', 'comments-entry comments-reply');
          one = { root: node, entry: createEntry(deck, node, { id, reply: reply.id }) };
          answers.set(reply.id, one);
        }
        one.entry.show(reply);
        return one.root;
      });
      putRows(replies, rows);
      replies.hidden = rows.length === 0;

      thumb.setAttribute('aria-pressed', String(view.thumbs.mine));
      write(count, view.thumbs.count === 0 ? '' : String(view.thumbs.count));
      place.hidden = view.element === null;
      where.hidden = view.element !== null;
      if (view.element === null) {
        write(where, text(view.gone ? 'comments.gone' : 'comments.whole'));
      } else {
        const words = placeWords(view.element);
        write(placed, words);
        place.title = words;
        place.setAttribute('aria-label', text('comments.go', { place: words }));
      }
    },
    remove() {
      deck.forms.delete(root);
      deck.forms.delete(top);
      for (const one of answers.values()) deck.forms.delete(one.root);
      root.remove();
    },
  };
}
