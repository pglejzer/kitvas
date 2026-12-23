// The field and its button: what is sent, when it empties and when it says that nothing left.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { createForm, SEND_WAIT_MS } from '../../../../client/studio/comments/form.ts';
import { changed, written } from '../../../../client/studio/comments/model.ts';
import { MAX_COMMENT_TEXT } from '../../../../src/shared/values/share.ts';
import {
  byClass,
  comment,
  type Fake,
  fakePage,
} from '../../../helpers/studio/fake-comments-page.ts';

let restore = (): void => {};
beforeEach(() => {
  restore = fakePage().restore;
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => {
  mock.timers.reset();
  restore();
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

function setup({ leaves = true, value }: { leaves?: boolean; value?: string } = {}) {
  const sent: string[] = [];
  let done = 0;
  const form = createForm({
    label: 'Write',
    button: 'Send',
    ...(value === undefined ? {} : { value }),
    send: (words) => {
      sent.push(words);
      return {
        left: Promise.resolve(leaves),
        arrived: value === undefined ? written([], words) : changed('a', words),
      };
    },
    done: () => void done++,
  });
  const element = form.element as unknown as Fake;
  const field = form.field as unknown as Fake;
  const button = byClass(element, 'comments-send')[0] as Fake;
  const write = (words: string) => {
    field.value = words;
    field.fire('input');
  };
  const note = (name: string) => byClass(element, name)[0] as Fake;
  return { form, element, field, button, write, note, sent, done: () => done };
}

test('the field empties only when the list holds the sent text, cleaned the way the server does', () => {
  const { form, element, field, button, write, sent, done } = setup();
  write('  two\r\nlines\u202E  ');
  element.requestSubmit();
  assert.deepEqual(sent, ['two\nlines']);
  assert.equal(field.readOnly, true);
  assert.equal(button.disabled, true);
  form.heard([comment('a', { mine: true, text: 'other words' })]);
  assert.equal(field.value, '  two\r\nlines\u202E  ');
  form.heard([comment('b', { mine: true, text: 'two\nlines' })]);
  assert.equal(field.value, '');
  assert.equal(field.readOnly, false);
  // The field is empty again, so the arrow has nothing to send.
  assert.equal(button.disabled, true);
  assert.equal(done(), 1);
});

test('the arrow is dimmed while there are no words', () => {
  const { button, write } = setup();
  assert.equal(button.disabled, true);
  write('  \n ');
  assert.equal(button.disabled, true);
  write('words');
  assert.equal(button.disabled, false);
});

test('an empty text is not sent, and a text on its way is not sent twice', () => {
  const { element, write, sent } = setup();
  write('  \n ');
  element.requestSubmit();
  assert.deepEqual(sent, []);
  write('once');
  element.requestSubmit();
  element.requestSubmit();
  assert.deepEqual(sent, ['once']);
});

test('Ctrl or Cmd with Enter sends, and Enter alone is a new line', () => {
  const { field, write, sent } = setup();
  write('words');
  field.fire('keydown', { key: 'Enter' });
  assert.deepEqual(sent, []);
  field.fire('keydown', { key: 'Enter', metaKey: true });
  assert.deepEqual(sent, ['words']);
});

test('a text that did not leave the page stays, and the form says so until it is changed', async () => {
  const { field, write, note, element } = setup({ leaves: false });
  write('keep me');
  element.requestSubmit();
  await settle();
  assert.equal(note('comments-failed').textContent, 'comments.failed');
  assert.equal(field.value, 'keep me');
  assert.equal(field.readOnly, false);
  write('keep me!');
  assert.equal(note('comments-failed').textContent, '');
});

test('a text the list has not shown in 8 seconds is said not to be sent', () => {
  const { field, write, note, element, done } = setup();
  write('keep me');
  element.requestSubmit();
  mock.timers.tick(SEND_WAIT_MS - 1);
  assert.equal(note('comments-failed').textContent, '');
  mock.timers.tick(1);
  assert.equal(note('comments-failed').textContent, 'comments.failed');
  assert.equal(field.value, 'keep me');
  assert.equal(done(), 0);
});

test('an edit closes when the entry has the new text', () => {
  const { form, element, write, sent, done } = setup({ value: 'old words' });
  write('new words');
  element.requestSubmit();
  assert.deepEqual(sent, ['new words']);
  form.heard([comment('a', { text: 'old words' })]);
  assert.equal(done(), 0);
  form.heard([comment('a', { text: 'new words' })]);
  assert.equal(done(), 1);
});

test('an edit saved unchanged closes and sends nothing', () => {
  const { form, element, sent, done } = setup({ value: 'old words' });
  assert.equal(form.dirty(), false);
  element.requestSubmit();
  assert.deepEqual(sent, []);
  assert.equal(done(), 1);
});

test('a full draft turns the field and the button off and says why', () => {
  const { form, field, button, note, element, write, sent } = setup();
  write('words');
  form.full(true);
  assert.equal(field.readOnly, true);
  assert.equal(button.disabled, true);
  assert.equal(note('comments-full').hidden, false);
  element.requestSubmit();
  assert.deepEqual(sent, []);
  form.full(false);
  assert.equal(button.disabled, false);
  assert.equal(note('comments-full').hidden, true);
});

test('the field says what is left once fewer than 50 are', () => {
  const { field, write, note } = setup();
  assert.equal(field.maxLength, MAX_COMMENT_TEXT);
  write('x'.repeat(MAX_COMMENT_TEXT - 50));
  assert.equal(note('comments-left').hidden, true);
  write('x'.repeat(MAX_COMMENT_TEXT - 49));
  assert.equal(note('comments-left').hidden, false);
});
