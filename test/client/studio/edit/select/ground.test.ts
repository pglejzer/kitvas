import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swallowClick } from '../../../../../client/studio/canvas/pan.ts';
import type { Chosen } from '../../../../../client/studio/edit/select/copies.ts';
import { groundSelection } from '../../../../../client/studio/edit/select/ground.ts';

const CARD = 'sections/Pricing:section/Stack/Card';
const ONE: Chosen = { selection: [CARD], copies: [{ id: CARD, item: 2, path: [2] }] };
const PLAIN = { shiftKey: false, ctrlKey: false, metaKey: false };

/** An element of the canvas as a click's target: its own `data-canvas`. */
const part = (canvas?: string): unknown => ({ dataset: canvas === undefined ? {} : { canvas } });
/** A click that began and ended on the same element. */
const on = (target: unknown): { press: unknown; target: unknown } => ({ press: target, target });

test('a click on the ground of the canvas clears the selection, as a click on empty page does', () => {
  for (const ground of ['scroll', 'sizer', 'world']) {
    assert.deepEqual(groundSelection(ONE, on(part(ground)), PLAIN), { selection: [], copies: [] });
  }
  // Pressed in a gap between two cards, let go beside them: both are the ground.
  const across = { press: part('world'), target: part('sizer') };
  assert.deepEqual(groundSelection(ONE, across, PLAIN), { selection: [], copies: [] });
  // The board's host is the empty board too (plan 31).
  const host = { dataset: { board: '[]' } };
  assert.deepEqual(groundSelection(ONE, on(host), PLAIN), { selection: [], copies: [] });
});

test('a pan never clears the selection; a press on the ground that did not move still does', () => {
  // The scroller as the page has it: the pan's listener (capture, so the browser runs it first;
  // Node calls listeners in the order they came) and the ground's, which `mountGround` adds.
  const scroll = new EventTarget();
  const heard: (Chosen | null)[] = [];
  const click = (): void => {
    scroll.dispatchEvent(new Event('click'));
  };
  // A pan ended: the click it ends with is its own.
  swallowClick(scroll);
  scroll.addEventListener('click', () => {
    heard.push(groundSelection(ONE, on(part('scroll')), PLAIN));
  });
  click();
  assert.deepEqual(heard, []);
  // Swallowed once: the next press and click, which did not move, clears.
  scroll.dispatchEvent(new Event('pointerdown'));
  click();
  assert.deepEqual(heard, [{ selection: [], copies: [] }]);
  // A pan let go outside the window brings no click: the next press finds none waiting.
  swallowClick(scroll);
  scroll.dispatchEvent(new Event('pointerdown'));
  click();
  assert.equal(heard.length, 2);
});

test('with the add key held the selection stays, as it does inside a frame', () => {
  for (const key of ['shiftKey', 'ctrlKey', 'metaKey']) {
    assert.equal(groundSelection(ONE, on(part('world')), { ...PLAIN, [key]: true }), ONE);
  }
});

test('a click on a card, a handle or anything else of the canvas is no click on the ground', () => {
  for (const target of [part('handle'), part('shield'), part(), null, 'text', {}]) {
    assert.equal(groundSelection(ONE, on(target), PLAIN), null);
  }
});

test('a drag that began on a width handle and ended on the ground keeps the selection', () => {
  // The browser names the common parent of the press and the release as the click's target.
  assert.equal(groundSelection(ONE, { press: part('handle'), target: part('world') }, PLAIN), null);
  assert.equal(groundSelection(ONE, { press: null, target: part('scroll') }, PLAIN), null);
});
