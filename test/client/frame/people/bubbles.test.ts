// The comment counts drawn on a prototype: hung from the element's bottom right corner, inside the
// page, gone while a drag runs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBubbles, placeBubble } from '../../../../client/frame/people/bubbles.ts';
import { createPeople } from '../../../../client/frame/people/people.ts';
import { Marked, onStage } from './stand.ts';

const row = (box = { left: 20, top: 100, width: 300, height: 50 }): Marked =>
  new Marked('index:li', box);
const page = { width: 1000, height: 2000 };
const size = { width: 40, height: 18 };

test('a bubble hangs from the bottom right corner and stays inside the page', () => {
  assert.deepEqual(placeBubble({ left: 20, top: 100, width: 300, height: 50 }, size, page), {
    left: 320,
    top: 150,
  });
  assert.deepEqual(placeBubble({ left: 900, top: 1980, width: 100, height: 20 }, size, page), {
    left: 960,
    top: 1982,
  });
  assert.deepEqual(placeBubble({ left: -30, top: -20, width: 5, height: 5 }, size, page), {
    left: 0,
    top: 0,
  });
});

test('a bubble shows the count at its element and follows it at every zoom', () => {
  const marked = row();
  onStage([marked], (stage) => {
    const bubbles = createBubbles();
    bubbles.draw([{ id: 'index:li', count: 3 }]);
    const [bubble] = stage.all('bubble');
    assert.equal(bubble?.textContent, '3');
    // The stand-in node is 40 wide; a bubble is 18 high.
    assert.equal(bubble?.style.left, '320px');
    assert.equal(bubble?.style.top, '150px');
    marked.box = { left: 20, top: 400, width: 300, height: 50 };
    stage.scrolled();
    assert.equal(bubble?.style.top, '450px');
    bubbles.scale(2);
    assert.equal(bubble?.style.scale, '2');
    assert.equal(bubble?.style.left, '320px');
    // At the page's edge it is the size on the screen that has to stay inside.
    marked.box = { left: 700, top: 400, width: 300, height: 50 };
    stage.scrolled();
    assert.equal(bubble?.style.left, '920px');
  });
});

test('an unknown id draws nothing, and an empty list takes the bubbles away', () => {
  onStage([row()], (stage) => {
    const bubbles = createBubbles();
    bubbles.draw([{ id: 'index:gone', count: 1 }]);
    assert.equal(stage.all('bubble')[0]?.classes.has('off'), true);
    bubbles.draw([]);
    assert.equal(stage.all('bubble').length, 0);
    assert.equal(stage.listening(), 0);
  });
});

test('a drag hides the bubbles until it ends', () => {
  onStage([row()], (stage) => {
    const people = createPeople({ channel: 'c1', post: () => undefined });
    people.handle({ type: 'comments', marks: [{ id: 'index:li', count: 1 }] });
    people.hush(true);
    assert.equal(stage.all('bubble').length, 0);
    people.hush(false);
    assert.equal(stage.all('bubble').length, 1);
  });
});
