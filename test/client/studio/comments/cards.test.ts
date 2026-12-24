// The threads of a list: their numbers and marks, the line down to the replies, the place in plain
// words, and what a list without a way there leaves out.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { placeWords } from '../../../../client/studio/comments/card.ts';
import { createCards } from '../../../../client/studio/comments/cards.ts';
import { createMenu } from '../../../../client/studio/comments/menu.ts';
import { numbered } from '../../../../client/studio/comments/model.ts';
import type { CommentAct, CommentView, ElementRef } from '../../../../src/shared/values/share.ts';
import {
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
});
afterEach(() => page.restore());

function setup(go?: (element: ElementRef) => void) {
  const acts: CommentAct[] = [];
  const cards = createCards({
    host: false,
    act: async (act) => {
      acts.push(act);
      return true;
    },
    ...(go ? { go } : {}),
    menu: createMenu(),
    rest: new Fake('div', page.document) as unknown as HTMLElement,
  });
  const root = cards.root as unknown as Fake;
  root.top = true;
  const show = (list: CommentView[], shown = numbered(list)) => cards.show(shown, list);
  const thread = (id: string) => cards.card(id) as unknown as Fake;
  return { cards, root, acts, show, thread };
}

test('each comment bears its number in its colour and each reply its disc', () => {
  const { show, thread } = setup();
  show([comment('b', { tone: 3 }), comment('a', { tone: 1, replies: [reply('r')] })]);
  const [second] = byClass(thread('b'), 'comment-number');
  const [first] = byClass(thread('a'), 'comment-number');
  assert.deepEqual([second?.textContent, second?.dataset.tone], ['2', '3']);
  assert.deepEqual([first?.textContent, first?.dataset.tone], ['1', '1']);
  assert.equal(byClass(thread('a'), 'share-disc').length, 1);
});

test('a shown part of the list keeps the numbers of the whole one', () => {
  const { show, root, thread } = setup();
  const list = [comment('c'), comment('b'), comment('a')];
  show(list, numbered(list).slice(2));
  assert.equal(root.children.length, 1);
  assert.equal(byClass(thread('a'), 'comment-number')[0]?.textContent, '1');
});

test('the line stands only with replies and ends at the last one', () => {
  const { show, thread } = setup();
  show([comment('a'), comment('b', { replies: [reply('r'), reply('s')] })]);
  const lines = (id: string) =>
    byClass(thread(id), 'comments-entry').map((entry) => entry.dataset.more !== undefined);
  assert.deepEqual(lines('a'), [false]);
  assert.deepEqual(lines('b'), [true, true, false]);
  assert.equal(thread('b').dataset.tone, '2');
});

test('a done comment is marked so', () => {
  const { show, thread } = setup();
  show([comment('a', { done: true })]);
  assert.equal(thread('a').dataset.done, '');
});

test('a raw tag is named by a plain word, a component by its name, a bare id alone', () => {
  assert.equal(placeWords('sections/Kpis:section/h2'), 'comments.tag.heading in Kpis');
  assert.equal(placeWords('sections/Kpis:section/div.2'), 'comments.tag.box in Kpis');
  assert.equal(placeWords('sections/Kpis:section/Stack/Card'), 'Card in Kpis');
  assert.equal(placeWords('Card'), 'Card');
});

test('without a way to go there a thread shows no place', () => {
  const { show, root } = setup();
  show([comment('a', { element: { id: 'Card' } }), comment('b')]);
  assert.equal(byClass(root, 'comments-place').length, 0);
  assert.equal(byClass(root, 'comments-where').length, 0);
});

test('the place goes to the element, its copy and all', () => {
  const gone: ElementRef[] = [];
  const { show, root } = setup((element) => void gone.push(element));
  show([comment('a', { element: { id: 'Card', item: 2 } })]);
  byClass(root, 'comments-place')[0]?.fire('click');
  assert.deepEqual(gone, [{ id: 'Card', item: 2 }]);
});

test('editing from outside opens the form, and words in it make the list dirty', () => {
  const { cards, show, thread, acts } = setup();
  show([comment('a', { mine: true })]);
  assert.equal(cards.dirty(), false);
  cards.edit('a');
  const [field] = byClass(thread('a'), 'comments-field');
  assert.equal(field?.value, 'words of a');
  assert.equal(cards.dirty(), false);
  if (field) field.value = 'new words';
  assert.equal(cards.dirty(), true);
  byClass(thread('a'), 'comments-form')[0]?.requestSubmit();
  assert.deepEqual(acts, [{ act: 'edit', id: 'a', text: 'new words' }]);
});
