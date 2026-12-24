// The comment numbers drawn on a prototype: at the element's top right corner, inside the page, on
// their own copy, taking the pointer for themselves, gone while a drag runs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CommentMark, PeopleFrameBody } from '../../../../client/channel/people-protocol.ts';
import { createNumbers, placeNumbers } from '../../../../client/frame/people/numbers.ts';
import { createPeople } from '../../../../client/frame/people/people.ts';
import { PEOPLE_TONES } from '../../../../src/shared/values/share.ts';
import { Marked, type Node, onStage, type Stage } from './stand.ts';

const row = (box = { left: 20, top: 100, width: 300, height: 50 }): Marked =>
  new Marked('index:li', box);
const page = { width: 1000, height: 2000 };
const size = { width: 40, height: 22 };
const mark = (item?: number, ...ns: number[]): CommentMark => ({
  element: item === undefined ? { id: 'index:li' } : { id: 'index:li', item },
  numbers: (ns.length > 0 ? ns : [1]).map((n) => ({ n, tone: n % 3 })),
});

function drawn(stage: Stage, marks: CommentMark[]) {
  const told: PeopleFrameBody[] = [];
  const numbers = createNumbers((body) => told.push(body));
  numbers.draw(marks);
  return { numbers, told, groups: stage.all('group') };
}

const at = (node: Node | undefined): (string | undefined)[] => [node?.style.left, node?.style.top];

test("the numbers lie just inside the element's top right corner and inside the page", () => {
  const element = { left: 20, top: 100, width: 300, height: 50 };
  assert.deepEqual(placeNumbers(element, size, page, []), { left: 317, top: 81 });
  assert.deepEqual(placeNumbers({ ...element, left: 900, width: 100 }, size, page, []), {
    left: 960,
    top: 81,
  });
  assert.deepEqual(placeNumbers({ ...element, top: 5 }, size, page, []), { left: 317, top: 0 });
  const first = { left: 317, top: 81, ...size };
  assert.deepEqual(placeNumbers(element, size, page, [first]), { left: 317, top: 105 });
});

test('the numbers follow their element, and keep their size on the screen at every zoom', () => {
  const marked = row();
  onStage([marked], (stage) => {
    const { numbers, groups } = drawn(stage, [mark()]);
    assert.deepEqual(at(groups[0]), ['317px', '81px']);
    marked.box = { left: 20, top: 400, width: 300, height: 50 };
    stage.scrolled();
    assert.deepEqual(at(groups[0]), ['317px', '381px']);
    numbers.scale(2);
    assert.equal(groups[0]?.style.scale, '2');
    assert.deepEqual(at(groups[0]), ['317px', '359px']);
    // At the page's edge it is the size on the screen that has to stay inside.
    marked.box = { left: 700, top: 400, width: 300, height: 50 };
    stage.scrolled();
    assert.equal(groups[0]?.style.left, '920px');
  });
});

test('two groups on one corner stand one under the other', () => {
  const box = new Marked('index:ul', { left: 20, top: 100, width: 300, height: 50 });
  onStage([box, row()], (stage) => {
    const card = { element: { id: 'index:ul' }, numbers: [{ n: 2, tone: 1 }] };
    const { groups } = drawn(stage, [mark(), card]);
    assert.deepEqual(at(groups[0]), ['317px', '81px']);
    assert.deepEqual(at(groups[1]), ['317px', '105px']);
  });
});

test("a copy's numbers are on that copy, and a copy that is not there draws nothing", () => {
  const copies = [100, 200, 300].map((top) => row({ left: 20, top, width: 300, height: 50 }));
  onStage(copies, (stage) => {
    const { groups } = drawn(stage, [mark(2, 4), mark(7, 5)]);
    assert.deepEqual(at(groups[0]), ['317px', '281px']);
    assert.equal(groups[0]?.children[0]?.textContent, '4');
    assert.equal(groups[1]?.classes.has('off'), true);
  });
});

test('more than four numbers are three and how many more, in the next one colour', () => {
  onStage([row()], (stage) => {
    const { groups } = drawn(stage, [mark(undefined, 1, 2, 3, 4, 5, 6)]);
    const shown = groups[0]?.children ?? [];
    assert.deepEqual(
      shown.map((node) => node.textContent),
      ['1', '2', '3', '+3'],
    );
    assert.equal(shown[3]?.style['--who'], PEOPLE_TONES[1]);
  });
  onStage([row()], (stage) => {
    const { groups } = drawn(stage, [mark(undefined, 1, 2, 3, 4)]);
    assert.equal(groups[0]?.children.length, 4);
  });
});

test('a press on the numbers is told and nobody else hears it, while a move passes', () => {
  onStage([row()], (stage) => {
    const { told, groups } = drawn(stage, [mark()]);
    const others: string[] = [];
    for (const type of ['click', 'pointerdown', 'pointermove']) {
      window.addEventListener(type, () => others.push(type), { capture: true });
    }
    const group = groups[0];
    if (group) group.box = { left: 317, top: 81, width: 40, height: 22 };
    const target = stage.tag('kitvas-comment-numbers');
    const event = { target, button: 0, detail: 1, clientX: 320, clientY: 90 };
    stage.fire('pointerdown', event);
    stage.fire('click', event);
    stage.fire('click', { ...event, detail: 2 });
    stage.fire('pointermove', event);
    assert.deepEqual(others, ['pointermove']);
    const box = { x: 317, y: 81, width: 40, height: 22 };
    assert.deepEqual(told, [{ type: 'marked', element: { id: 'index:li' }, box, press: true }]);

    const menu = stage.fire('contextmenu', { ...event, button: 2, clientX: 320.4, clientY: 89.6 });
    assert.equal(menu.prevented, true);
    assert.deepEqual(told[1], {
      type: 'asked',
      element: { id: 'index:li' },
      at: { x: 320, y: 90 },
    });
  });
});

test('a mouse over the numbers is told and a finger is not', () => {
  onStage([row()], (stage) => {
    const { told, groups } = drawn(stage, [mark()]);
    groups[0]?.emit('pointerenter', { pointerType: 'touch' });
    groups[0]?.emit('pointerleave', { pointerType: 'touch' });
    assert.equal(told.length, 0);
    groups[0]?.emit('pointerenter', { pointerType: 'mouse' });
    groups[0]?.emit('pointerleave', { pointerType: 'mouse' });
    assert.deepEqual(
      told.map((body) => [body.type, body.type === 'marked' && body.press]),
      [
        ['marked', false],
        ['unmarked', false],
      ],
    );
  });
});

test('an empty list takes the numbers away, and nothing keeps listening to the scroll', () => {
  onStage([row()], (stage) => {
    const { numbers } = drawn(stage, [mark()]);
    numbers.draw([]);
    assert.equal(stage.all('group').length, 0);
    assert.equal(stage.listening(), 0);
  });
});

test('a drag hides the numbers until it ends', () => {
  onStage([row()], (stage) => {
    const people = createPeople({ channel: 'c1', post: () => undefined });
    people.handle({ type: 'comments', marks: [mark()] });
    people.hush(true);
    assert.equal(stage.all('group').length, 0);
    people.hush(false);
    assert.equal(stage.all('group').length, 1);
  });
});
