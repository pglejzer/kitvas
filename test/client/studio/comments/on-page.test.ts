// The comments on the page over fake frames: which numbers a frame is told and when, what its
// messages open, the menu of a right click, the eye and the phone.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { mountCommentsOnPage } from '../../../../client/studio/comments/on-page.ts';
import { showComments } from '../../../../client/studio/comments/shown.ts';
import type { CommentAct, ElementRef } from '../../../../src/shared/values/share.ts';
import { all, byClass, comment, type Fake } from '../../../helpers/studio/fake-comments-page.ts';
import { card, cloudPage, reads } from './on-page-fake.ts';

const li: ElementRef = { id: 'index:li' };
const third: ElementRef = { id: 'index:li', item: 2 };
const h1: ElementRef = { id: 'index:h1' };

const box = { x: 10, y: 20, width: 30, height: 20 };
const press = (element: ElementRef) => ({ type: 'marked', element, box, press: true });
const rightClick = (element: ElementRef) => ({ type: 'asked', element, at: { x: 5, y: 5 } });

function setup(run: (given: ReturnType<typeof start>) => void): void {
  const page = cloudPage();
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    run(start(page));
  } finally {
    mock.timers.reset();
    page.restore();
  }
}

function start(page: ReturnType<typeof cloudPage>) {
  showComments(true);
  const one = card(page, 'a1');
  const cards = [one];
  let changed = (): void => undefined;
  let zoomed = (): void => undefined;
  const acts: CommentAct[] = [];
  const opened: ElementRef[] = [];
  const onPage = mountCommentsOnPage({
    host: false,
    act(act) {
      acts.push(act);
      return Promise.resolve(true);
    },
    list: {
      frames: () => cards.map((each) => each.frame),
      onChange(listener) {
        changed = listener;
        return () => undefined;
      },
    },
    canvas: {
      zoom: () => 1,
      onZoom(listener) {
        zoomed = () => listener(2);
        return () => undefined;
      },
    },
    open: (element) => opened.push(element),
  });
  const cloud = page.body.children.find((node) => node.className.includes('comments-cloud'));
  const menu = page.body.children.find((node) => node !== cloud);
  assert.ok(cloud && menu);
  return {
    page,
    one,
    cards,
    changed: () => changed(),
    zoomed: () => zoomed(),
    acts,
    opened,
    onPage,
    cloud,
    menu,
  };
}

/** The labels of the menu, in order. */
const labels = (menu: Fake): string[] =>
  all(menu)
    .map((node) => node.textContent)
    .filter((words) => words.startsWith('comments.'));

function choose(menu: Fake, label: string): void {
  let node: Fake | null | undefined = all(menu).find((each) => each.textContent === label);
  while (node && node.tag !== 'button') node = node.parent;
  assert.ok(node, label);
  node.fire('click');
}

test('each frame is told the numbers of the open comments, grouped by copy', () => {
  setup(({ one, onPage }) => {
    onPage.show([
      comment('c6', { element: li, done: true }),
      comment('c5', { element: third, tone: 3 }),
      comment('c4'),
      comment('c3', { element: { ...li, item: 0 }, tone: 1 }),
      comment('c2', { element: h1, tone: 2 }),
      comment('c1', { element: li, tone: 0 }),
    ]);
    assert.deepEqual(one.told, [
      [
        { element: h1, numbers: [{ n: 2, tone: 2 }] },
        {
          element: li,
          numbers: [
            { n: 1, tone: 0 },
            { n: 3, tone: 1 },
          ],
        },
        { element: third, numbers: [{ n: 5, tone: 3 }] },
      ],
    ]);
  });
});

test('a frame hears only of numbers that changed, and again after it loaded', () => {
  setup(({ page, one, cards, changed, onPage }) => {
    onPage.show([comment('c1', { element: li })]);
    onPage.show([comment('c1', { element: li, text: 'Smaller?' })]);
    changed();
    assert.equal(one.told.length, 1);
    one.say({ type: 'ready', state: 'filled', choice: {} });
    assert.equal(one.told.length, 2);
    const later = card(page, 'b2', false);
    cards.push(later);
    changed();
    assert.equal(later.told.length, 0);
    later.say({ type: 'ready', state: 'filled', choice: {} });
    assert.equal(later.told.length, 1);
    onPage.may('read');
    assert.deepEqual(one.told.at(-1), []);
  });
});

test("the third copy's comments open for the third copy alone", () => {
  setup(({ one, onPage, cloud }) => {
    onPage.show([comment('c2', { element: third }), comment('c1', { element: li })]);
    one.say(press(third));
    assert.equal(cloud.open, true);
    assert.ok(reads(cloud, 'words of c2'));
    assert.ok(!reads(cloud, 'words of c1'));
  });
});

test('a zoom, a scroll of the frame or of the canvas and a frame that left close the cloud', () => {
  setup(({ page, one, cards, changed, zoomed, onPage, cloud }) => {
    /** A scroller that holds these nodes. */
    const holding = (...nodes: unknown[]) => ({
      target: { contains: (node: unknown) => nodes.includes(node) },
    });
    onPage.show([comment('c1', { element: li })]);
    one.say(press(li));
    page.document.fire('scroll', holding());
    assert.equal(cloud.open, true, 'a list that scrolls by itself');
    page.document.fire('scroll', holding(one.frame.element));
    assert.equal(cloud.open, false);
    one.say(press(li));
    zoomed();
    assert.equal(cloud.open, false);
    one.say(press(li));
    one.say({ type: 'scrolled', ratio: 0.5 });
    assert.equal(cloud.open, false);
    one.say(press(li));
    cards.length = 0;
    changed();
    assert.equal(cloud.open, false);
  });
});

test('the eye takes numbers and cloud away, and Add comment brings them back', () => {
  setup(({ one, onPage, cloud, menu }) => {
    onPage.show([comment('c1', { element: li })]);
    one.say(press(li));
    showComments(false);
    assert.equal(cloud.open, false);
    assert.deepEqual(one.told.at(-1), []);
    one.say(rightClick(li));
    choose(menu, 'comments.add');
    assert.equal(cloud.open, true);
    assert.notDeepEqual(one.told.at(-1), []);
  });
});

test('a guest is offered a new comment and what to do with each of their own, rising', () => {
  setup(({ one, onPage, cloud, menu, acts }) => {
    onPage.show([
      comment('c3', { element: li, mine: true }),
      comment('c2', { element: li }),
      comment('c1', { element: li, mine: true }),
    ]);
    one.say(rightClick(li));
    assert.deepEqual(labels(menu), [
      'comments.add',
      'comments.editOne',
      'comments.deleteOne',
      'comments.editOne',
      'comments.deleteOne',
    ]);
    choose(menu, 'comments.deleteOne');
    assert.deepEqual(acts, [{ act: 'remove', id: 'c1' }]);
    one.say(rightClick(li));
    choose(menu, 'comments.editOne');
    assert.equal(cloud.open, true);
    assert.ok(byClass(cloud, 'comments-field').some((field) => field.value === 'words of c1'));
  });
});

test('while nothing is shared the host is offered no new comment', () => {
  setup(({ one, onPage, cloud, menu }) => {
    onPage.may('answer');
    onPage.show([comment('c1', { element: li, mine: true })]);
    one.say(rightClick(li));
    assert.deepEqual(labels(menu), ['comments.editOne', 'comments.deleteOne']);
    onPage.add(li, { x: 1, y: 1 });
    assert.equal(cloud.open, false);
  });
});

test('on a phone a press and a right click open the list, and hovering does nothing', () => {
  setup(({ page, one, onPage, cloud, menu, opened }) => {
    page.screen.phone = true;
    onPage.show([comment('c1', { element: li })]);
    one.say({ ...press(li), press: false });
    mock.timers.tick(1000);
    one.say(press(li));
    one.say(rightClick(h1));
    assert.deepEqual(opened, [li, h1]);
    assert.equal(cloud.open, false);
    assert.equal(menu.open, false);
  });
});
