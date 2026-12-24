// The composer, the reply form and the edit form are one thing: a box with a field and its arrow,
// what is left and what failed. A text stays in the field until a list of comments shows that it
// arrived.

import { cleanText } from '../../../src/shared/values/said.ts';
import {
  type CommentView,
  MAX_COMMENT_TEXT,
  MAX_COMMENTS,
} from '../../../src/shared/values/share.ts';
import { text } from '../edit/texts.ts';
import { iconButton } from '../ui/icon.ts';
import { make } from '../ui/make.ts';
import type { Arrived } from './model.ts';

/** How long a list may take to show what was sent. */
export const SEND_WAIT_MS = 8_000;

/** The field says what is left once fewer characters than this are. */
const NEARLY = 50;

export type FormOptions = {
  /** The field's placeholder and name. */
  label: string;
  button: string;
  /** The text an edit starts from. */
  value?: string;
  /** Sends the words. `left`: whether they left this page; `arrived`: whether a list holds them. */
  send(words: string): { left: Promise<boolean>; arrived: Arrived };
  /** The words are in the list, or there was nothing to change. */
  done(): void;
  /** A form in a card has Cancel, and Esc does the same. */
  cancel?(): void;
};

export type Form = {
  element: HTMLFormElement;
  field: HTMLTextAreaElement;
  /** Holds words that closing it would lose. */
  dirty(): boolean;
  /** The draft takes no more comments. */
  full(full: boolean): void;
  /** A list of comments came. */
  heard(comments: readonly CommentView[]): void;
};

export function createForm(options: FormOptions): Form {
  const element = make('form', 'comments-form');
  const field = make('textarea', 'comments-field');
  field.rows = 1;
  field.maxLength = MAX_COMMENT_TEXT;
  field.value = options.value ?? '';
  field.placeholder = options.label;
  field.setAttribute('aria-label', options.label);
  const box = make('div', 'comments-box');
  box.append(field);
  const { cancel } = options;
  if (cancel) {
    const back = iconButton('close', text('comments.cancel'));
    back.className = 'k-icon-btn comments-cancel';
    back.addEventListener('click', () => cancel());
    box.append(back);
  }
  const submit = iconButton('arrow-up', options.button);
  submit.className = 'k-icon-btn ask-send comments-send';
  submit.type = 'submit';
  box.append(submit);
  const left = make('p', 'k-meta comments-left');
  left.hidden = true;
  const noMore = make('p', 'k-meta comments-full', text('comments.full', { max: MAX_COMMENTS }));
  noMore.hidden = true;
  const failed = make('p', 'comments-failed');
  failed.setAttribute('role', 'alert');
  element.append(box, left, noMore, failed);

  let waiting: { arrived: Arrived; timer: ReturnType<typeof setTimeout> } | null = null;
  let full = false;
  const paint = (): void => {
    const off = full || waiting !== null;
    field.readOnly = off;
    submit.disabled = off || cleanText(field.value) === '';
    noMore.hidden = !full;
    const rest = MAX_COMMENT_TEXT - field.value.length;
    left.hidden = rest >= NEARLY;
    left.textContent = text('comments.left', { n: rest });
  };
  const fail = (): void => {
    if (waiting) clearTimeout(waiting.timer);
    waiting = null;
    failed.textContent = text('comments.failed');
    paint();
  };

  field.addEventListener('input', () => {
    failed.textContent = '';
    paint();
  });
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      element.requestSubmit();
    }
  });
  element.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && cancel) {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  });
  element.addEventListener('submit', (event) => {
    event.preventDefault();
    const words = cleanText(field.value);
    if (full || waiting !== null || words === '') return;
    // The server answers nothing to a text that did not change, so no list would ever tell.
    if (words === options.value) return options.done();
    failed.textContent = '';
    const sending = options.send(words);
    const mine = { arrived: sending.arrived, timer: setTimeout(fail, SEND_WAIT_MS) };
    waiting = mine;
    paint();
    void sending.left.then((gone) => {
      if (!gone && waiting === mine) fail();
    });
  });
  paint();

  return {
    element,
    field,
    dirty: () =>
      waiting !== null || (field.value !== (options.value ?? '') && field.value.trim() !== ''),
    full(next) {
      full = next;
      paint();
    },
    heard(comments) {
      if (!waiting?.arrived(comments)) return;
      clearTimeout(waiting.timer);
      waiting = null;
      field.value = '';
      paint();
      options.done();
    },
  };
}
