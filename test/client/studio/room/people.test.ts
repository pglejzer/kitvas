// Who is where: what a frame draws, what lies over the empty board, and when somebody is gone.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPeople, TAP_MS } from '../../../../client/studio/room/people.ts';
import type { Person } from '../../../../src/shared/values/share.ts';

const person = (id: string, tone: number): Person => ({ id, name: id, tone, state: 'here' });
const CARD = { on: 'card', width: 1280 } as const;
const AT = { on: 'card', width: 1280, x: 10, y: 20 } as const;
const ELEMENT = { id: 'Card:div' };

function setup(you?: string) {
  const timers: { ms: number; run: () => void }[] = [];
  const people = createPeople({
    you,
    after: (ms, run) => timers.push({ ms, run }),
    changed: () => undefined,
  });
  people.hear({ type: 'hello', you: 'anna' });
  people.hear({ type: 'people', people: [person('host', 0), person('anna', 1), person('tom', 2)] });
  return { people, timers };
}

test('an element goes to every frame and a pointer only to the frame it is in', () => {
  const { people } = setup();
  people.hear({ type: 'select', who: 'tom', element: ELEMENT });
  people.hear({ type: 'pointer', who: 'host', at: AT });
  assert.deepEqual(people.frame(CARD), [
    { tone: 0, name: 'host', at: { x: 10, y: 20 }, tap: false, element: null },
    { tone: 2, name: 'tom', at: null, tap: false, element: ELEMENT },
  ]);
  assert.deepEqual(
    people.frame({ on: 'card', width: 390 }).map((one) => one.tone),
    [2],
  );
  assert.deepEqual(people.of('tom'), { element: ELEMENT, at: null });
});

const OVER = { id: 'Card:div', x: 0.5, y: 0.25 };

test('the card of the width draws the pointer at its pixels, and no other card does', () => {
  const { people } = setup();
  people.hear({ type: 'pointer', who: 'tom', at: { ...AT, over: OVER } });
  assert.deepEqual(people.frame(CARD, [1280, 390])[0]?.at, { x: 10, y: 20 });
  assert.deepEqual(people.frame({ on: 'card', width: 390 }, [390, 1280]), []);
});

test('with no card of the width, the first card alone draws it at its place in the element', () => {
  const { people } = setup();
  people.hear({ type: 'pointer', who: 'tom', at: { ...AT, over: OVER } });
  assert.deepEqual(people.frame({ on: 'card', width: 390 }, [390, 768])[0]?.at, OVER);
  assert.deepEqual(people.frame({ on: 'card', width: 768 }), []);
  assert.deepEqual(people.frame({ on: 'thing', name: 'Card2' }), []);
});

test('a place with no element draws nothing on a page without its width', () => {
  const { people } = setup();
  people.hear({ type: 'pointer', who: 'tom', at: AT });
  assert.deepEqual(people.frame({ on: 'card', width: 390 }, [390]), []);
});

test('somebody away leaves nothing, a lost line takes everybody, your second tab draws nothing', () => {
  const { people } = setup('You');
  people.hear({ type: 'pointer', who: 'anna', at: AT });
  people.hear({ type: 'select', who: 'anna', element: ELEMENT });
  assert.deepEqual(people.frame(CARD), []);
  people.hear({ type: 'pointer', who: 'tom', at: AT });
  people.hear({ type: 'select', who: 'tom', element: ELEMENT });
  people.hear({ type: 'pointer', who: 'tom', at: null });
  people.hear({ type: 'select', who: 'tom', element: null });
  assert.deepEqual(people.frame(CARD), []);
  people.hear({ type: 'pointer', who: 'host', at: { on: 'board', x: -5, y: 6 } });
  people.select(ELEMENT);
  people.lost();
  assert.deepEqual(people.frame(CARD), []);
  assert.deepEqual(people.board(), []);
});

test('your own selection is drawn as You on a guest page and not at all on the host page', () => {
  const guest = setup('You').people;
  guest.select(ELEMENT);
  assert.deepEqual(guest.frame(CARD), [
    { tone: 1, name: 'You', at: null, tap: false, element: ELEMENT },
  ]);
  const host = setup().people;
  host.select(ELEMENT);
  assert.deepEqual(host.frame(CARD), []);
});

test('a tap goes after its time and a pointer that came meanwhile stays', () => {
  const { people, timers } = setup();
  people.hear({ type: 'pointer', who: 'tom', at: AT, tap: true });
  assert.equal(people.frame(CARD)[0]?.tap, true);
  assert.equal(timers[0]?.ms, TAP_MS);
  timers[0]?.run();
  assert.deepEqual(people.frame(CARD), []);
  people.hear({ type: 'pointer', who: 'tom', at: AT, tap: true });
  people.hear({ type: 'pointer', who: 'tom', at: AT });
  timers[1]?.run();
  assert.equal(people.frame(CARD).length, 1);
});
