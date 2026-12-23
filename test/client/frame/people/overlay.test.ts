// The other people drawn on a prototype: outlines on the picked copy, pointers that keep their
// node, names that are only ever text.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FramePerson } from '../../../../client/channel/people-protocol.ts';
import { createOverlay } from '../../../../client/frame/people/overlay.ts';
import { PEOPLE_TONES } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import { Marked, onStage } from './stand.ts';

const rows = (): Marked[] =>
  [100, 200, 300].map((top) => new Marked('index:li', { left: 20, top, width: 300, height: 50 }));

const person = (tone: number, over: Partial<FramePerson> = {}): FramePerson => ({
  tone,
  name: `Guest ${tone}`,
  at: null,
  tap: false,
  element: null,
  ...over,
});
const third = { id: 'index:li', item: 2 };

test('an outline goes on the third copy, follows it, and leaves with it', () => {
  const marked = rows();
  onStage(marked, (stage) => {
    const overlay = createOverlay();
    overlay.draw([person(1, { element: third })]);
    const [ring] = stage.all('ring');
    assert.equal(ring?.style.top, '300px');
    assert.equal(ring?.style.width, '300px');
    const moved = marked[2];
    if (moved) moved.box = { left: 20, top: 400, width: 300, height: 50 };
    stage.scrolled();
    assert.equal(ring?.style.top, '400px');
    marked.pop();
    overlay.update();
    assert.equal(ring?.classes.has('off'), true);
    assert.equal(stage.all('tabs')[0]?.classes.has('off'), true);
  });
});

test('two people on one element share one outline and have two names', () => {
  onStage(rows(), (stage) => {
    createOverlay().draw([person(3, { element: third }), person(1, { element: third })]);
    const rings = stage.all('ring');
    assert.equal(rings.length, 1);
    assert.equal(rings[0]?.style['--who'], PEOPLE_TONES[3]);
    assert.deepEqual(
      stage.all('tab').map((tab) => [tab.textContent, tab.style['--who']]),
      [
        ['Guest 3', PEOPLE_TONES[3]],
        ['Guest 1', PEOPLE_TONES[1]],
      ],
    );
  });
});

test('a pointer keeps its node from place to place, and an empty list takes the overlay away', () => {
  onStage([], (stage) => {
    const overlay = createOverlay();
    overlay.draw([person(2, { at: { x: 100, y: 100 } })]);
    const [first] = stage.all('who');
    assert.equal(first?.style.translate, '100px 100px');
    overlay.draw([person(2, { at: { x: 990, y: 100 } })]);
    assert.deepEqual(stage.all('who'), [first]);
    assert.equal(first?.style.translate, '983px 100px');
    assert.equal(first?.classes.has('who-left'), true);
    overlay.scale(2);
    assert.equal(first?.style.scale, '2');
    overlay.draw([]);
    assert.equal(stage.all('who').length, 0);
    assert.equal(stage.all('page').length, 0);
    assert.equal(stage.listening(), 0);
  });
});

test('a pointer at a place in an element follows it, and is off while it is not there', () => {
  const marked = rows();
  onStage(marked, (stage) => {
    const overlay = createOverlay();
    overlay.draw([person(1, { at: { ...third, x: 0.5, y: 0.5 } })]);
    const [pointer] = stage.all('who');
    assert.equal(pointer?.style.translate, '170px 325px');
    const moved = marked[2];
    if (moved) moved.box = { left: 20, top: 400, width: 100, height: 50 };
    stage.scrolled();
    assert.equal(pointer?.style.translate, '70px 425px');
    const [gone] = marked.splice(2, 1);
    overlay.update();
    assert.equal(pointer?.classes.has('off'), true);
    if (gone) marked.push(gone);
    overlay.update();
    assert.equal(pointer?.classes.has('off'), false);
    if (gone) gone.box = { left: 0, top: 0, width: 0, height: 0 };
    overlay.update();
    assert.equal(pointer?.classes.has('off'), true);
  });
});

test('a name is written as text, whatever it holds', () => {
  onStage(rows(), (stage) => {
    const overlay = createOverlay();
    for (const text of Object.values(HOSTILE)) {
      overlay.draw([person(1, { name: text, at: { x: 1, y: 1 }, element: third })]);
      assert.equal(stage.all('who-name')[0]?.textContent, text);
      assert.equal(stage.all('tab')[0]?.textContent, text);
    }
  });
});
