// The comments panel: every word of a person shown as text, cards that stay while the list changes,
// and who may do what.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { placeWords } from '../../../../client/studio/comments/card.ts';
import { mountComments } from '../../../../client/studio/comments/comments.ts';
import { commentsShown, showComments } from '../../../../client/studio/comments/shown.ts';
import type { CommentAct, ElementRef } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import {
  all,
  byClass,
  comment,
  Fake,
  fakePage,
  reply,
} from '../../../helpers/studio/fake-comments-page.ts';

let page = fakePage();
page.restore();
beforeEach(() => {
  page = fakePage();
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
});
afterEach(() => {
  mock.timers.reset();
  page.restore();
});

function setup(host = false) {
  const slot = new Fake('section', page.document);
  slot.top = true;
  const acts: CommentAct[] = [];
  const gone: ElementRef[] = [];
  const panel = mountComments(slot as unknown as HTMLElement, {
    host,
    act: async (act) => {
      acts.push(act);
      return true;
    },
    go: (element) => void gone.push(element),
  });
  const one = (name: string, under: Fake = slot) => byClass(under, name)[0] as Fake;
  const cards = () => byClass(slot, 'comments-card');
  /** The words of the menu that the button `more` of `under` opens. */
  const menu = (under: Fake): Fake[] => {
    one('comments-more', under).fire('click');
    return one('comments-menu').children;
  };
  const words = (nodes: Fake[]) => nodes.map((node) => all(node).at(-1)?.textContent);
  return { panel, slot, acts, gone, one, cards, menu, words };
}

const texts = (node: Fake): string[] => all(node).map((one) => one.textContent);

test('every hostile text is shown as text, as a name, as words and as an element', () => {
  for (const [kind, hostile] of Object.entries(HOSTILE)) {
    const { panel, slot } = setup();
    panel.show([
      comment('a', {
        by: hostile,
        text: hostile,
        element: { id: hostile },
        replies: [reply('r', { by: hostile, text: hostile })],
      }),
    ]);
    assert.equal(texts(slot).filter((text) => text === hostile).length >= 4, true, kind);
    assert.ok(texts(slot).includes(placeWords(hostile)), kind);
  }
});

test("the word Host stands by the host's name, by nobody else's, and once", () => {
  const { panel, cards } = setup();
  panel.show([
    comment('a', { by: 'Nina', tone: 0, replies: [reply('r', { by: 'Nina', tone: 0 })] }),
    comment('b', { by: 'Tom', tone: 2 }),
    comment('c', { by: 'Host', tone: 0 }),
  ]);
  const said = (card: Fake): number => texts(card).filter((text) => text === 'Host').length;
  assert.deepEqual(cards().map(said), [2, 0, 1]);
});

test('a list that changes keeps each card, the words in its open form and the focus', () => {
  const { panel, one, cards } = setup();
  panel.show([comment('a')]);
  const card = cards()[0] as Fake;
  one('comments-reply-button', card).fire('click');
  const field = one('comments-field', card);
  field.value = 'half a thought';
  assert.equal(page.document.activeElement, field);
  panel.show([comment('b'), comment('a', { text: 'changed', replies: [reply('r')] })]);
  assert.equal(cards()[1], card);
  assert.equal(one('comments-field', card), field);
  assert.equal(field.value, 'half a thought');
  assert.equal(page.document.activeElement, field);
});

test('a form with words in it stays when another is opened, and an empty one gives way', () => {
  const { panel, one, cards } = setup();
  panel.show([comment('a'), comment('b'), comment('c')]);
  const [first, second, third] = cards() as [Fake, Fake, Fake];
  one('comments-reply-button', first).fire('click');
  one('comments-reply-button', second).fire('click');
  assert.equal(byClass(first, 'comments-form').length, 0);
  one('comments-field', second).value = 'words';
  one('comments-reply-button', third).fire('click');
  assert.equal(byClass(second, 'comments-form').length, 1);
  assert.equal(byClass(third, 'comments-form').length, 1);
});

test('the list that holds the reply closes its form', () => {
  const { panel, acts, one, cards } = setup();
  panel.show([comment('a')]);
  const card = cards()[0] as Fake;
  one('comments-reply-button', card).fire('click');
  one('comments-field', card).value = 'yes';
  one('comments-form', card).requestSubmit();
  assert.deepEqual(acts, [{ act: 'reply', id: 'a', text: 'yes' }]);
  panel.show([comment('a', { replies: [reply('r', { mine: true, text: 'yes' })] })]);
  assert.equal(byClass(card, 'comments-form').length, 0);
  assert.equal(page.document.activeElement, one('comments-reply-button', card));
});

test("a guest may edit and delete their own, and has no menu on another's", () => {
  const { panel, cards, one, menu, words } = setup();
  panel.show([comment('a', { mine: true }), comment('b')]);
  const [mine, other] = cards() as [Fake, Fake];
  assert.deepEqual(words(menu(mine)), ['comments.edit', 'comments.delete']);
  assert.equal(one('comments-more', other).hidden, true);
});

test("the host may delete another's and not edit it", () => {
  const { panel, acts, cards, menu, words, one } = setup(true);
  panel.show([comment('a', { replies: [reply('r')] })]);
  const answer = one('comments-reply', cards()[0]);
  const items = menu(answer);
  assert.deepEqual(words(items), ['comments.delete']);
  items[0]?.fire('click');
  assert.deepEqual(acts, [{ act: 'remove', id: 'a', reply: 'r' }]);
  assert.equal(one('comments-menu').open, false);
  assert.equal(page.document.activeElement, one('comments-scroll'));
});

test('the host marks as done, a guest only sees the sign, and a done one stays in its place', () => {
  const host = setup(true);
  host.panel.show([comment('a'), comment('b', { done: true })]);
  const [open, done] = host.cards() as [Fake, Fake];
  host.one('comments-done', open).fire('click');
  assert.deepEqual(host.acts, [{ act: 'done', id: 'a', done: true }]);
  assert.equal(host.one('comments-done', done).getAttribute('aria-label'), 'comments.again');
  assert.equal(done.dataset.done, '');

  const guest = setup();
  guest.panel.show([comment('a'), comment('b', { done: true })]);
  assert.equal(byClass(guest.slot, 'comments-done').length, 0);
  const signs = byClass(guest.slot, 'comments-sign');
  assert.deepEqual(
    signs.map((sign) => sign.hidden),
    [true, false],
  );
});

test('a thumb is sent and the next list draws it', () => {
  const { panel, acts, one } = setup();
  panel.show([comment('a')]);
  one('comments-thumb').fire('click');
  assert.deepEqual(acts, [{ act: 'thumb', id: 'a', on: true }]);
  assert.equal(one('comments-thumb').getAttribute('aria-pressed'), 'false');
  panel.show([comment('a', { thumbs: { count: 1, mine: true } })]);
  assert.equal(one('comments-thumb').getAttribute('aria-pressed'), 'true');
  assert.equal(one('comments-thumbs').textContent, '1');
});

test('the selection marks its threads, and the composer writes about it unless the draft is picked', () => {
  const { panel, acts, gone, cards, one } = setup();
  const element = { id: 'sections/Kpis:section/Stack/Card' };
  panel.show([comment('a', { element }), comment('b'), comment('c', { gone: true })]);
  panel.on(element);
  assert.deepEqual(
    cards().map((card) => card.dataset.on),
    ['', undefined, undefined],
  );
  assert.equal(one('comments-about-name').textContent, 'Card in Kpis');
  assert.equal(one('comments-about').hidden, false);
  // The studio's panels close over the canvas at a click on a button so marked.
  assert.equal(one('comments-place', cards()[0]).dataset.showOnCanvas, '');
  one('comments-place', cards()[0]).fire('click');
  assert.deepEqual(gone, [element]);
  assert.equal(one('comments-where', cards()[1]).textContent, 'comments.whole');
  assert.equal(one('comments-where', cards()[2]).textContent, 'comments.gone');

  const composer = one('comments-composer');
  const send = (words: string) => {
    one('comments-field', composer).value = words;
    one('comments-form', composer).requestSubmit();
    panel.show([comment(words, { mine: true, text: words })]);
  };
  send('about it');
  one('comments-target-whole').fire('click');
  assert.equal(one('comments-about').hidden, true);
  send('about all');
  assert.deepEqual(acts, [
    { act: 'add', text: 'about it', element },
    { act: 'add', text: 'about all', element: null },
  ]);
  assert.equal(one('comments-about-name').textContent, 'Card in Kpis');
});

test('reveal brings the thread of an element into view, and with none the field takes the focus', () => {
  const { panel, one, cards } = setup();
  panel.show([comment('b'), comment('a', { element: { id: 'Card' } })]);
  const scroll = one('comments-scroll');
  scroll.at = { top: 0, bottom: 100, right: 0 };
  (cards()[1] as Fake).at = { top: 150, bottom: 190, right: 0 };
  panel.reveal({ id: 'Card' });
  assert.equal(scroll.scrollTop, 90);
  assert.equal(page.document.activeElement, null);
  assert.equal(one('comments-about').hidden, false);
  assert.equal((cards()[1] as Fake).dataset.on, '');
  panel.reveal({ id: 'Card', item: 1 });
  assert.equal(page.document.activeElement, one('comments-field', one('comments-composer')));
});

test('the eye turns the numbers off and on, follows the choice and is gone after the end', () => {
  showComments(true);
  const { panel, one } = setup();
  const eye = one('comments-eye');
  assert.equal(eye.getAttribute('aria-label'), 'comments.hide');
  eye.fire('click');
  assert.equal(commentsShown(), false);
  assert.equal(eye.getAttribute('aria-label'), 'comments.show');
  showComments(true);
  assert.equal(eye.getAttribute('aria-label'), 'comments.hide');
  panel.may('read');
  assert.equal(eye.hidden, true);
});

test('a comment keeps the number of its place counted from the oldest', () => {
  const { panel, cards, one } = setup();
  panel.show([comment('b'), comment('a', { done: true })]);
  assert.deepEqual(
    cards().map((card) => one('comment-number', card).textContent),
    ['2', '1'],
  );
});

test('after the end everything is off, and while nothing is shared there is no composer', () => {
  const { panel, slot, one } = setup(true);
  const root = slot.children[0] as Fake;
  panel.may('answer');
  assert.equal(one('comments-composer').hidden, true);
  assert.equal(root.disabled, false);
  panel.may('read');
  assert.equal(root.disabled, true);
  panel.may('write');
  assert.equal(one('comments-composer').hidden, false);
  assert.equal(root.disabled, false);
});

test('a card with the focus stays where it is when a new one comes in above it', () => {
  const { panel, one, cards } = setup();
  panel.show([comment('a')]);
  const card = cards()[0] as Fake;
  const button = one('comments-reply-button', card);
  button.focus();
  const scroll = one('comments-scroll');
  let tops = 0;
  // Before the change the button is at 100, after it at 160.
  button.getBoundingClientRect = () => ({ top: tops++ === 0 ? 100 : 160, bottom: 180, right: 0 });
  panel.show([comment('b'), comment('a')]);
  assert.equal(scroll.scrollTop, 60);
});

test('the times are drawn again once a minute', () => {
  mock.timers.setTime(Date.parse('2026-12-23T10:00:00.000Z'));
  const { panel, one } = setup();
  panel.show([comment('a')]);
  assert.equal(one('comments-time').textContent, 'changes.ago.now');
  mock.timers.tick(120_000);
  assert.equal(one('comments-time').textContent, 'changes.ago.min');
});
